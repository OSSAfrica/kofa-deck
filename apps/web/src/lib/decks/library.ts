import {
  createBlankDocument,
  duplicateDocument,
  renameDocument,
  type PresentationDocument,
} from '@kofa/engine'
import type { DocumentStore } from '@kofa/persistence'
import { christmasAssets, christmasDeck } from './christmas.ts'
import { showcaseDeck } from './showcase.ts'
import { clearUnloadBackup } from '../persistence/unload-backup.ts'
import { clearDeviceTransition } from '../presentation/transition-setting.ts'

/**
 * The deck library (ADR 0013): every deck saved on this device. Functions
 * take the store, so tests can use the memory adapter.
 */
type Store = DocumentStore<PresentationDocument>

/** The editable feature tour shown in the deck library. */
export const SAMPLE_DECK_ID = showcaseDeck.id

/** Marker for the original first-run sample behavior. */
const SEEDED_KEY = 'kofa/library/seeded'
/** Set once the showcase has been offered, so deleting it does not bring it back. */
const SHOWCASE_SEEDED_KEY = 'kofa/library/showcase-seeded-v1'

/** The Christmas sample needs its pictures on the device before it is saved. */
export const CHRISTMAS_DECK_ID = christmasDeck.id
const CHRISTMAS_SEEDED_KEY = 'kofa/library/christmas-seeded-v1'

/** A sample exactly as Kofa added it, so nobody's own work. */
export function isUntouchedSample(deck: {
  document: PresentationDocument
  revision: number
}) {
  const sample = [showcaseDeck, christmasDeck].find(({ id }) => id === deck.document.id)
  return Boolean(
    sample &&
    (deck.revision === 1 || JSON.stringify(deck.document) === JSON.stringify(sample)),
  )
}

/** First-run fallback for a new showcase deck; deleted samples stay deleted. */
export function sampleDeckFor(
  deckId: string,
  storage: Pick<Storage, 'getItem' | 'setItem'> | undefined = globalThis.localStorage,
): (() => PresentationDocument) | undefined {
  return deckId === SAMPLE_DECK_ID && !readFlag(SHOWCASE_SEEDED_KEY, storage)
    ? () => showcaseDeck
    : undefined
}

export type DeckSummary =
  | {
      id: string
      state: 'ready'
      title: string
      savedAt: Date | undefined
      revision: number
      document: PresentationDocument
    }
  /** Saved, but it can't be opened here (damaged, or from a newer app version). */
  | { id: string; state: 'unreadable'; title: string; reason: string }

function readFlag(key: string, storage: Pick<Storage, 'getItem'> | undefined) {
  try {
    return storage?.getItem(key) === '1'
  } catch {
    return false
  }
}

function writeFlag(key: string, storage: Pick<Storage, 'setItem'> | undefined) {
  try {
    storage?.setItem(key, '1')
  } catch {
    // Storage unavailable: the saved deck itself is authoritative.
  }
}

/**
 * Every deck, newest edit first. The showcase is added once to existing and
 * fresh libraries; later edits or deletion never get overwritten or restored.
 */
export async function loadLibrary(
  store: Store,
  storage: Pick<Storage, 'getItem' | 'setItem'> | undefined = globalThis.localStorage,
): Promise<DeckSummary[]> {
  let ids = await store.list()
  if (!readFlag(SHOWCASE_SEEDED_KEY, storage)) {
    if (ids.includes(SAMPLE_DECK_ID)) {
      writeFlag(SHOWCASE_SEEDED_KEY, storage)
    } else {
      await store.save(showcaseDeck, { expectedRevision: 0 }).then(
        () => writeFlag(SHOWCASE_SEEDED_KEY, storage),
        () => {},
      )
    }
    ids = await store.list()
  }
  if (ids.length > 0) writeFlag(SEEDED_KEY, storage)

  const decks = await Promise.all(
    ids.map(async (id): Promise<DeckSummary | null> => {
      try {
        const loaded = await store.load(id)
        if (!loaded) return null
        return {
          id,
          state: 'ready',
          title: loaded.document.title,
          savedAt: loaded.savedAt ? new Date(loaded.savedAt) : undefined,
          revision: loaded.revision,
          document: loaded.document,
        }
      } catch (error) {
        return {
          id,
          state: 'unreadable',
          title: id,
          reason: error instanceof Error ? error.message : String(error),
        }
      }
    }),
  )
  const time = (deck: DeckSummary) =>
    deck.state === 'ready' ? (deck.savedAt?.getTime() ?? 0) : 0
  return decks
    .filter((deck): deck is DeckSummary => deck !== null)
    .sort((a, b) => time(b) - time(a) || a.title.localeCompare(b.title))
}

/**
 * Adds the Christmas sample once, after `installPictures` has put its pictures
 * on this device. Separate from `loadLibrary`, so the library never waits for
 * the download. Returns whether a deck was added; if the pictures can't be
 * fetched, nothing is saved and the next visit tries again.
 */
export async function addChristmasSample(
  store: Store,
  installPictures: (assets: typeof christmasAssets) => Promise<void>,
  storage: Pick<Storage, 'getItem' | 'setItem'> | undefined = globalThis.localStorage,
): Promise<boolean> {
  if (readFlag(CHRISTMAS_SEEDED_KEY, storage)) return false
  try {
    const exists = (await store.list()).includes(CHRISTMAS_DECK_ID)
    if (!exists) {
      await installPictures(christmasAssets)
      await store.save(christmasDeck, { expectedRevision: 0 })
    }
    writeFlag(CHRISTMAS_SEEDED_KEY, storage)
    return !exists
  } catch {
    return false
  }
}

/**
 * Adds the sample `deckId` names, if it is one this device has never had, so a
 * direct link works before Home has been opened. A deleted sample stays deleted.
 * Returns whether a deck was added.
 */
export async function addSampleDeck(
  store: Store,
  deckId: string,
  installPictures: (assets: typeof christmasAssets) => Promise<void>,
  storage: Pick<Storage, 'getItem' | 'setItem'> | undefined = globalThis.localStorage,
): Promise<boolean> {
  if (deckId === CHRISTMAS_DECK_ID)
    return addChristmasSample(store, installPictures, storage)
  const sample = sampleDeckFor(deckId, storage)?.()
  if (!sample) return false
  await store.save(sample, { expectedRevision: 0 })
  writeFlag(SHOWCASE_SEEDED_KEY, storage)
  return true
}

/** Saves a new, blank deck and returns its id. */
export async function createDeck(
  store: Store,
  createId: () => string,
): Promise<string> {
  const deck = createBlankDocument({ id: createId(), slideId: createId() })
  await store.save(deck, { expectedRevision: 0 })
  return deck.id
}

/** Renames a deck in place, refusing if it changed since the library loaded it. */
export async function renameDeck(
  store: Store,
  deck: Extract<DeckSummary, { state: 'ready' }>,
  title: string,
): Promise<void> {
  const next = renameDocument(deck.document, title)
  if (next === deck.document) return
  await store.save(next, { expectedRevision: deck.revision })
}

/** Saves a copy under a new id ("… copy") and returns its id. */
export async function duplicateDeck(
  store: Store,
  deck: Extract<DeckSummary, { state: 'ready' }>,
  createId: () => string,
): Promise<string> {
  const copy = duplicateDocument(deck.document, createId())
  await store.save(copy, { expectedRevision: 0 })
  return copy.id
}

/**
 * Deletes every saved revision of a deck, and its page-close backup and old
 * device settings, so nothing can bring it back.
 */
export async function deleteDeck(store: Store, deckId: string): Promise<void> {
  await store.remove(deckId)
  clearUnloadBackup(deckId)
  clearDeviceTransition(deckId)
}
