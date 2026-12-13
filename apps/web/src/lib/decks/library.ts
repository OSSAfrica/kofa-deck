import {
  createBlankDocument,
  duplicateDocument,
  rendererFixture,
  renameDocument,
  type PresentationDocument,
} from '@kofa/engine'
import type { DocumentStore } from '@kofa/persistence'
import { clearUnloadBackup } from '../persistence/unload-backup.ts'
import { clearDeviceTransition } from '../presentation/transition-setting.ts'

/**
 * The deck library (ADR 0013): every deck saved on this device. Functions
 * take the store, so tests can use the memory adapter.
 */
type Store = DocumentStore<PresentationDocument>

/** The sample deck keeps the id it had when it was the only deck, so earlier edits survive. */
export const SAMPLE_DECK_ID = rendererFixture.id

/** Set once the library has been seeded, so deleting every deck doesn't bring the sample back. */
const SEEDED_KEY = 'kofa/library/seeded'

/** First-run fallback for the legacy editor route; a seeded missing deck was deliberately removed. */
export function sampleDeckFor(
  deckId: string,
  storage: Pick<Storage, 'getItem' | 'setItem'> | undefined = globalThis.localStorage,
): (() => PresentationDocument) | undefined {
  return deckId === SAMPLE_DECK_ID && !readSeeded(storage)
    ? () => rendererFixture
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

function readSeeded(storage: Pick<Storage, 'getItem'> | undefined) {
  try {
    return storage?.getItem(SEEDED_KEY) === '1'
  } catch {
    return false
  }
}

function writeSeeded(storage: Pick<Storage, 'setItem'> | undefined) {
  try {
    storage?.setItem(SEEDED_KEY, '1')
  } catch {
    // Storage unavailable: the sample may be offered again next time.
  }
}

/**
 * Every deck, newest edit first. On first run, with nothing saved, it saves
 * the sample deck so the library isn't empty.
 */
export async function loadLibrary(
  store: Store,
  storage: Pick<Storage, 'getItem' | 'setItem'> | undefined = globalThis.localStorage,
): Promise<DeckSummary[]> {
  let ids = await store.list()
  if (ids.length === 0 && !readSeeded(storage)) {
    await store.save(rendererFixture, { expectedRevision: 0 }).catch(() => {})
    ids = await store.list()
  }
  if (ids.length > 0) writeSeeded(storage)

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
