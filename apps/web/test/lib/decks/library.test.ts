import assert from 'node:assert/strict'
import test from 'node:test'
import type { PresentationDocument } from '@kofa/engine'
import { createMemoryAdapter, createPresentationStore } from '@kofa/persistence'
import { showcaseDeck } from '../../../src/lib/decks/showcase.ts'
import {
  SAMPLE_DECK_ID,
  createDeck,
  deleteDeck,
  duplicateDeck,
  loadLibrary,
  renameDeck,
  sampleDeckFor,
  type DeckSummary,
} from '../../../src/lib/decks/library.ts'

function memoryStorage() {
  const values = new Map<string, string>()
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
  }
}

let clock = Date.parse('2026-12-13T10:00:00Z')
const tick = () => new Date((clock += 60_000))
const newStore = () => createPresentationStore(createMemoryAdapter(), { now: tick })
let counter = 0
const createId = () => `id-${(counter += 1)}`
type Ready = Extract<DeckSummary, { state: 'ready' }>

test('first run saves the sample deck once; an emptied library stays empty', async () => {
  const store = newStore()
  const storage = memoryStorage()
  assert.ok(sampleDeckFor(SAMPLE_DECK_ID, storage))
  const first = await loadLibrary(store, storage)
  assert.deepEqual(
    first.map((deck) => deck.id),
    [SAMPLE_DECK_ID],
  )
  await deleteDeck(store, SAMPLE_DECK_ID)
  assert.deepEqual(await loadLibrary(store, storage), [])
  assert.equal(sampleDeckFor(SAMPLE_DECK_ID, storage), undefined)
})

test('an existing library gets the showcase once without replacing its decks', async () => {
  const store = newStore()
  const id = await createDeck(store, createId)
  const decks = await loadLibrary(store, memoryStorage())
  assert.deepEqual(
    decks.map((deck) => deck.id),
    [SAMPLE_DECK_ID, id],
  )
  assert.equal((await store.load(id))?.document.title, 'Untitled presentation')
})

test('decks list newest edit first, with titles and save times', async () => {
  const store = newStore()
  const storage = memoryStorage()
  await loadLibrary(store, storage)
  const blank = await createDeck(store, createId)
  const decks = (await loadLibrary(store, storage)) as Ready[]
  assert.deepEqual(
    decks.map((deck) => [deck.id, deck.title]),
    [
      [blank, 'Untitled presentation'],
      [SAMPLE_DECK_ID, 'Good ideas, in motion'],
    ],
  )
  assert.ok(decks[0]!.savedAt! > decks[1]!.savedAt!)
})

test('rename, duplicate and delete', async () => {
  const store = newStore()
  const storage = memoryStorage()
  const [sample] = (await loadLibrary(store, storage)) as Ready[]
  await renameDeck(store, sample!, '  Q3   pitch ')
  const [renamed] = (await loadLibrary(store, storage)) as Ready[]
  assert.equal(renamed!.title, 'Q3 pitch')

  const copyId = await duplicateDeck(store, renamed!, createId)
  const copy = (await store.load(copyId))!.document
  assert.equal(copy.title, 'Q3 pitch copy')
  assert.deepEqual(copy.slides, showcaseDeck.slides)

  await deleteDeck(store, SAMPLE_DECK_ID)
  assert.deepEqual(await store.list(), [copyId])
  assert.equal(await store.load(SAMPLE_DECK_ID), undefined)
})

test('a rename made from a stale library is refused, not silently overwritten', async () => {
  const store = newStore()
  const [sample] = (await loadLibrary(store, memoryStorage())) as Ready[]
  const edited: PresentationDocument = {
    ...sample!.document,
    title: 'Edited in the editor',
  }
  await store.save(edited, { expectedRevision: sample!.revision })
  await assert.rejects(renameDeck(store, sample!, 'From the library'))
})

test('only the sample deck is created when missing', () => {
  assert.equal(sampleDeckFor(SAMPLE_DECK_ID)?.(), showcaseDeck)
  assert.equal(sampleDeckFor('someone-else'), undefined)
})
