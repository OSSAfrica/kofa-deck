import { create } from 'zustand'
import type { DocumentStore } from '@kofa/persistence'
import type { PresentationDocument } from '@kofa/engine'
import { getAssetStore } from '@/lib/assets/asset-storage'
import { prepareBackup } from '@/lib/persistence/presentation-backup'
import { getPresentationStore } from '@/lib/persistence/presentation-storage'
import { isUntouchedSample } from '@/lib/decks/library'
import { CloudError, createRemote, type RemoteDeck } from './remote'
import {
  isKeptOut,
  readSaveAll,
  savesAllFor,
  withAccount,
  withKeptOut,
  withoutAccount,
  withThisDevice,
  writeSaveAll,
  type SaveAll,
} from './save-all'
import {
  pushDeck,
  saveEveryDeck,
  syncDeck,
  type CloudLink,
  type SyncContext,
} from './sync'

/**
 * Browser side of saving presentations to an account (ADR 0030). A deck takes
 * part only while it has a link, made by "Save to account" or by the setting
 * that saves every deck.
 * The deck on this device stays the one being edited; syncing follows its saves.
 */
export type CloudStatus = { state: 'syncing' } | { state: 'error'; code: string }

type CloudState = {
  links: Record<string, CloudLink>
  status: Record<string, CloudStatus | undefined>
  saveAll: SaveAll
}

const LINKS_KEY = 'kofa/cloud/links'

function readLinks(): Record<string, CloudLink> {
  try {
    const value: unknown = JSON.parse(
      globalThis.localStorage?.getItem(LINKS_KEY) ?? '{}',
    )
    return typeof value === 'object' && value !== null
      ? (value as Record<string, CloudLink>)
      : {}
  } catch {
    return {}
  }
}

/** `links` and `saveAll` mirror localStorage, which every tab shares and which is the truth. */
export const useCloudStore = create<CloudState>(() => ({
  links: {},
  status: {},
  saveAll: readSaveAll(undefined),
}))

export function loadCloudLinks() {
  useCloudStore.setState({
    links: readLinks(),
    saveAll: readSaveAll(globalThis.localStorage),
  })
}

function changeSaveAll(change: (state: SaveAll) => SaveAll) {
  const saveAll = change(readSaveAll(globalThis.localStorage))
  writeSaveAll(globalThis.localStorage, saveAll)
  useCloudStore.setState({ saveAll })
}

/** Call when it is known who is signed in, or that nobody is. */
export function noteAccount(user: Parameters<typeof withAccount>[1]) {
  changeSaveAll((state) => withAccount(state, user))
}

export function saveAllOnThisDevice(userId: string, on: boolean) {
  changeSaveAll((state) => withThisDevice(state, userId, on))
}

const keepOut = (userId: string, deckId: string, out: boolean) =>
  changeSaveAll((state) => withKeptOut(state, userId, deckId, out))

/** The account this deck should be added to by itself, if any. */
function addsTo(deckId: string) {
  const state = readSaveAll(globalThis.localStorage)
  const userId = savesAllFor(state)
  return userId && !isKeptOut(state, userId, deckId) ? userId : undefined
}

/** The decks here that saving everything covers: all but untouched samples. */
export async function decksToSave() {
  const store = await getPresentationStore()
  const decks = await Promise.all(
    (await store.list()).map((id) => store.load(id).catch(() => undefined)),
  )
  return decks.flatMap((deck) =>
    deck && !isUntouchedSample(deck)
      ? [{ id: deck.document.id, title: deck.document.title }]
      : [],
  )
}

function setLink(deckId: string, link: CloudLink | undefined) {
  const links = readLinks()
  if (link) links[deckId] = link
  else delete links[deckId]
  globalThis.localStorage?.setItem(LINKS_KEY, JSON.stringify(links))
  useCloudStore.setState({ links })
}

function setStatus(deckId: string, status: CloudStatus | undefined) {
  useCloudStore.setState((state) => ({
    status: { ...state.status, [deckId]: status },
  }))
}

async function contextFor(userId: string, signal?: AbortSignal): Promise<SyncContext> {
  const [store, assets] = await Promise.all([getPresentationStore(), getAssetStore()])
  return {
    store,
    assets,
    remote: createRemote(userId),
    links: {
      get: (deckId) => readLinks()[deckId],
      set: (deckId, link) => {
        // Its link goes when the account no longer has it: someone removed it.
        if (!link) keepOut(userId, deckId, true)
        setLink(deckId, link)
      },
    },
    prepare: prepareBackup,
    newId: () => crypto.randomUUID(),
    signal,
  }
}

/** One sync per deck at a time, across tabs where the browser supports it. */
async function exclusively<T>(deckId: string, work: () => Promise<T>): Promise<T> {
  const locks = globalThis.navigator?.locks
  return locks ? locks.request(`kofa-cloud/${deckId}`, work) : work()
}

async function tracked<T>(deckId: string, work: () => Promise<T>): Promise<T> {
  return exclusively(deckId, async () => {
    setStatus(deckId, { state: 'syncing' })
    try {
      const result = await work()
      setStatus(deckId, undefined)
      return result
    } catch (error) {
      const code = error instanceof CloudError ? error.code : 'unavailable'
      // Stopping early isn't a failure: the deck opened without waiting.
      const stopped = error instanceof DOMException && error.name === 'AbortError'
      setStatus(deckId, stopped ? undefined : { state: 'error', code })
      throw error
    }
  })
}

const revisionOf = (decks: RemoteDeck[], deckId: string) =>
  decks.find((deck) => deck.id === deckId)?.revision

/** Saves a deck to the account from now on. */
export async function saveToAccount(userId: string, deckId: string) {
  keepOut(userId, deckId, false)
  return tracked(deckId, async () => {
    const context = await contextFor(userId)
    const remoteRevision = revisionOf(await context.remote.list(), deckId)
    return syncDeck(context, deckId, { remoteRevision, create: true })
  })
}

/** Brings a deck that is only in the account to this device. */
export async function downloadFromAccount(userId: string, deckId: string) {
  return tracked(deckId, async () => {
    const context = await contextFor(userId)
    const remoteRevision = revisionOf(await context.remote.list(), deckId)
    return syncDeck(context, deckId, { remoteRevision, download: true })
  })
}

/** Deletes the account's copy. The deck on each device stays. */
export async function removeFromAccount(userId: string, deckId: string) {
  return tracked(deckId, async () => {
    await createRemote(userId).deleteDeck(deckId)
    keepOut(userId, deckId, true)
    setLink(deckId, undefined)
  })
}

/** Forgets the link when the deck is deleted here; the account keeps its copy. */
export function unlinkDeck(deckId: string) {
  setLink(deckId, undefined)
  setStatus(deckId, undefined)
}

/** After an account is deleted, nothing on this device belongs to it any more. */
export function forgetAccount(userId: string) {
  for (const [deckId, link] of Object.entries(readLinks()))
    if (link.userId === userId) unlinkDeck(deckId)
  changeSaveAll((state) => withoutAccount(state, userId))
}

/**
 * Brings every linked deck up to date, adds the others if this account saves
 * everything, and returns the account's decks. Call it where no deck is being edited. `changed` says this device's library changed.
 */
export async function syncAccount(userId: string) {
  const context = await contextFor(userId)
  // Read before asking: a deck linked in the meantime isn't in this answer, and
  // must not look as if it had been removed.
  const links = readLinks()
  const decks = await context.remote.list()
  let changed = false
  for (const [deckId, before] of Object.entries(links)) {
    if (before.userId !== userId) continue
    const head = await context.store.load(deckId).catch(() => undefined)
    await tracked(deckId, () =>
      syncDeck(context, deckId, { remoteRevision: revisionOf(decks, deckId) }),
    ).catch(() => {
      // Shown on the deck; the others still sync.
    })
    const after = await context.store.load(deckId).catch(() => undefined)
    if (after?.revision !== head?.revision) changed = true
  }
  await saveEveryDeck(context, {
    revisionOf: (deckId) => revisionOf(decks, deckId),
    skip: (deckId, local) => addsTo(deckId) !== userId || isUntouchedSample(local),
    run: async (deckId, work) => {
      const head = await context.store.load(deckId)
      await tracked(deckId, work)
      const after = await context.store.load(deckId)
      if (after?.revision !== head?.revision) changed = true
    },
  })
  return { decks: changed ? await context.remote.list() : decks, changed }
}

const PUSH_DELAY_MS = 5000
const timers = new Map<string, ReturnType<typeof setTimeout>>()

/**
 * Called after each save on this device. Sends the deck a few seconds after
 * the last one. It only ever sends: replacing a deck that is open would pull it
 * from under the person editing it.
 */
export function noteLocalSave(deckId: string) {
  if (!readLinks()[deckId] && !addsTo(deckId)) return
  clearTimeout(timers.get(deckId))
  timers.set(
    deckId,
    setTimeout(() => {
      timers.delete(deckId)
      void sendChanges(deckId).catch(() => {
        // The status shows it, and opening Home or the deck tries again.
      })
    }, PUSH_DELAY_MS),
  )
}

async function sendChanges(deckId: string) {
  await tracked(deckId, async () => {
    const link = readLinks()[deckId]
    if (!link) {
      const userId = addsTo(deckId)
      // If the account already has it, this fails as a conflict and Home settles it.
      if (userId) await pushDeck(await contextFor(userId), deckId, 0)
      return
    }
    const context = await contextFor(link.userId)
    const local = await context.store.load(deckId)
    if (local && local.revision !== link.localRevision)
      await pushDeck(context, deckId, link.revision)
  })
}

const OPEN_WAIT_MS = 3000

/**
 * Gets the account's newest version before a linked deck opens, if that is
 * quick. Offline or slow, the deck on this device opens as it is.
 */
export async function syncBeforeOpen(
  store: DocumentStore<PresentationDocument>,
  deckId: string,
) {
  const link = readLinks()[deckId]
  if (!link || globalThis.navigator?.onLine === false) return
  const stop = new AbortController()
  const timeout = setTimeout(() => stop.abort(), OPEN_WAIT_MS)
  const sync = tracked(deckId, async () => {
    const context = { ...(await contextFor(link.userId, stop.signal)), store }
    const remoteRevision = revisionOf(await context.remote.list(), deckId)
    stop.signal.throwIfAborted()
    await syncDeck(context, deckId, { remoteRevision })
  }).catch(() => {})
  const waited = new Promise<void>((resolve) =>
    stop.signal.addEventListener('abort', () => resolve(), { once: true }),
  )
  await Promise.race([sync, waited])
  clearTimeout(timeout)
}

const MESSAGES: Record<string, string> = {
  offline: 'Not in your account yet. It will be sent when you’re back online.',
  conflict:
    'This presentation also changed on another device. Go to your presentations to get both versions.',
  'signed-out': 'Sign in to keep saving this presentation to your account.',
  'other-account': 'This presentation is saved to a different account.',
  'too-large': 'This presentation is too large to save to your account.',
  full: 'Your account is full. Remove a presentation from it to make room.',
  'site-full':
    'Saving to accounts is paused because this site’s storage is full. Your presentation is still saved on this device.',
  'too-many-decks':
    'Your account has the most presentations it can hold. Remove one to add another.',
  'missing-picture':
    'A picture in this presentation is missing on this device, so it can’t be saved to your account.',
  'newer-version':
    'Your account has a version made with a newer Kofa Deck. Reload the page to update.',
}

export const cloudMessage = (code: string) =>
  MESSAGES[code] ?? 'Your account couldn’t be reached. This will be tried again.'
export const cloudErrorMessage = (error: unknown) =>
  cloudMessage(error instanceof CloudError ? error.code : 'unavailable')
