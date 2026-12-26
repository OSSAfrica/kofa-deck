import {
  duplicateDocument,
  renameDocument,
  type PresentationDocument,
} from '@kofa/engine'
import { collectAssetIds, type AssetStore, type DocumentStore } from '@kofa/persistence'
import { CloudError, type Remote } from './remote.ts'

/** What this device last had in common with the account, per deck. */
export type CloudLink = { userId: string; revision: number; localRevision: number }

export type SyncContext = {
  store: DocumentStore<PresentationDocument>
  assets: Pick<AssetStore, 'get' | 'has' | 'put'>
  remote: Remote
  links: {
    get(deckId: string): CloudLink | undefined
    set(deckId: string, link: CloudLink | undefined): void
  }
  /** Upgrades and checks a document; undefined when this version can't open it. */
  prepare: (value: unknown) => PresentationDocument | undefined
  newId: () => string
  signal?: AbortSignal
}

export type SyncResult =
  /** Both sides match now. `copyId` is this device's version, kept separately. */
  | { state: 'synced'; copyId?: string }
  /** No longer saved to the account; the deck on this device is untouched. */
  | { state: 'unlinked' }

const linkFor = (context: SyncContext, deckId: string) => {
  const link = context.links.get(deckId)
  return link?.userId === context.remote.userId ? link : undefined
}

/** Runs a few at a time, so a deck full of pictures doesn't flood the network. */
async function inBatches<T>(items: readonly T[], work: (item: T) => Promise<void>) {
  for (let index = 0; index < items.length; index += 4)
    await Promise.all(items.slice(index, index + 4).map(work))
}

/** Sends this device's version. Throws `conflict` if the account has moved on. */
export async function pushDeck(
  context: SyncContext,
  deckId: string,
  expected: number,
): Promise<void> {
  const { store, assets, remote, links } = context
  const local = await store.load(deckId)
  if (!local) throw new CloudError('not-on-device')
  const save = () => remote.saveDeck(deckId, local.document, expected)
  const revision = await save().catch(async (error: unknown) => {
    if (!(error instanceof CloudError) || error.code !== 'missing-assets') throw error
    await inBatches(error.details.missing ?? [], async (assetId) => {
      const asset = await assets.get(assetId)
      if (!asset) throw new CloudError('missing-picture')
      await remote.saveAsset(assetId, asset)
    })
    return save()
  })
  links.set(deckId, { userId: remote.userId, revision, localRevision: local.revision })
}

/** Brings the account's version here. `localRevision` is what it replaces, 0 for none. */
async function pullDeck(
  context: SyncContext,
  deckId: string,
  localRevision: number,
  keepLocal?: PresentationDocument,
): Promise<SyncResult> {
  const { store, assets, remote, links, signal } = context
  const { revision, document: raw } = await remote.readDeck(deckId)
  const document = context.prepare(raw)
  if (!document || document.id !== deckId) throw new CloudError('newer-version')
  const relink = (saved: number) =>
    links.set(deckId, { userId: remote.userId, revision, localRevision: saved })
  if (keepLocal && JSON.stringify(keepLocal) === JSON.stringify(document)) {
    relink(localRevision)
    return { state: 'synced' }
  }
  // Pictures first, so the deck never appears here with holes in it.
  await inBatches([...collectAssetIds(document)], async (assetId) => {
    if (await assets.has(assetId)) return
    const { bytes, ...info } = await remote.readAsset(assetId)
    if ((await assets.put(bytes, info)).assetId !== assetId)
      throw new CloudError('damaged-picture')
  })
  signal?.throwIfAborted()
  let copyId: string | undefined
  if (keepLocal) {
    copyId = context.newId()
    const copy = renameDocument(
      duplicateDocument(keepLocal, copyId),
      `${keepLocal.title} (from this device)`,
    )
    await store.save(copy, { expectedRevision: 0 })
  }
  relink((await store.save(document, { expectedRevision: localRevision })).revision)
  return copyId ? { state: 'synced', copyId } : { state: 'synced' }
}

/**
 * Makes a deck the same here and in the account. If both changed since they
 * last matched, the account's version keeps the deck and this device's version
 * becomes a separate copy, so nothing is lost.
 */
export async function syncDeck(
  context: SyncContext,
  deckId: string,
  options: {
    remoteRevision: number | undefined
    /** Save to the account if it isn't there: someone chose it. */
    create?: boolean
    /** Bring it here if it isn't on this device: someone opened it. */
    download?: boolean
  },
): Promise<SyncResult> {
  const { store, links } = context
  const link = linkFor(context, deckId)
  const local = await store.load(deckId)
  const { remoteRevision } = options
  if (remoteRevision === undefined) {
    if (options.create && local) {
      await pushDeck(context, deckId, 0)
      return { state: 'synced' }
    }
    if (link) links.set(deckId, undefined)
    return { state: 'unlinked' }
  }
  if (!local) {
    if (options.download) return pullDeck(context, deckId, 0)
    if (link) links.set(deckId, undefined)
    return { state: 'unlinked' }
  }
  if (link && link.revision === remoteRevision) {
    if (link.localRevision !== local.revision)
      await pushDeck(context, deckId, remoteRevision)
    return { state: 'synced' }
  }
  const changedHere = !link || link.localRevision !== local.revision
  return pullDeck(
    context,
    deckId,
    local.revision,
    changedHere ? local.document : undefined,
  )
}

/** Problems that every other presentation would run into as well. */
const STOPS = ['offline', 'signed-out', 'other-account', 'site-full', 'too-many-decks']

/**
 * Saves every deck on this device that isn't in an account yet. A deck that
 * fails doesn't stop the rest, unless they would all fail.
 */
export async function saveEveryDeck(
  context: SyncContext,
  options: {
    revisionOf: (deckId: string) => number | undefined
    /** Left out by choice, or not worth saving. */
    skip: (
      deckId: string,
      local: { document: PresentationDocument; revision: number },
    ) => boolean
    /** Runs one save; the browser locks the deck and shows its progress here. */
    run?: (deckId: string, work: () => Promise<void>) => Promise<void>
  },
): Promise<void> {
  const { store, links } = context
  const { run = (_, work) => work() } = options
  for (const deckId of await store.list()) {
    if (links.get(deckId)) continue
    const local = await store.load(deckId).catch(() => undefined)
    if (!local || options.skip(deckId, local)) continue
    try {
      await run(deckId, async () => {
        // Another tab may have saved it while this one waited.
        if (links.get(deckId)) return
        await syncDeck(context, deckId, {
          remoteRevision: options.revisionOf(deckId),
          create: true,
        })
      })
    } catch (error) {
      if (error instanceof CloudError && STOPS.includes(error.code)) return
    }
  }
}
