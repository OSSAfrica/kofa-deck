import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import {
  collectAssetIds,
  createMemoryAdapter,
  createPresentationStore,
} from '@kofa/persistence'
import { christmasAssets, christmasDeck } from '../../../src/lib/decks/christmas.ts'
import {
  CHRISTMAS_DECK_ID,
  SAMPLE_DECK_ID,
  addChristmasSample,
  addSampleDeck,
  deleteDeck,
  loadLibrary,
} from '../../../src/lib/decks/library.ts'
import { installSampleAssets } from '../../../src/lib/decks/sample-assets.ts'

function memoryStorage() {
  const values = new Map<string, string>()
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
  }
}

function memoryAssets() {
  const ids = new Set<string>()
  return {
    ids,
    has: async (id: string) => ids.has(id),
    put: async (bytes: Uint8Array) => {
      const digest = await crypto.subtle.digest('SHA-256', new Uint8Array(bytes))
      const assetId = Buffer.from(digest).toString('hex')
      ids.add(assetId)
      return { assetId, created: true }
    },
  }
}

const fromPublic = async (url: string) =>
  new Response(await readFile(new URL(`../../../public${url}`, import.meta.url)))
const newStore = () => createPresentationStore(createMemoryAdapter())

test('every picture in the deck ships with the app under the id it uses', async () => {
  const assets = memoryAssets()
  await installSampleAssets(assets, christmasAssets, fromPublic)
  assert.deepEqual([...collectAssetIds(christmasDeck)].sort(), [...assets.ids].sort())
})

test('pictures are installed before the deck is saved, once', async () => {
  const store = newStore()
  const storage = memoryStorage()
  let installs = 0
  const install = async () => {
    installs += 1
    assert.deepEqual(await store.list(), [])
  }
  assert.equal(await addChristmasSample(store, install, storage), true)
  assert.deepEqual((await store.load(CHRISTMAS_DECK_ID))?.document, christmasDeck)
  assert.equal(await addChristmasSample(store, install, storage), false)
  assert.equal(installs, 1)
})

test('a deleted Christmas deck stays deleted', async () => {
  const store = newStore()
  const storage = memoryStorage()
  await addChristmasSample(store, async () => {}, storage)
  await deleteDeck(store, CHRISTMAS_DECK_ID)
  assert.equal(await addChristmasSample(store, async () => {}, storage), false)
  const ids = (await loadLibrary(store, storage)).map((deck) => deck.id)
  assert.ok(!ids.includes(CHRISTMAS_DECK_ID))
})

test('a failed download saves nothing and is retried', async () => {
  const store = newStore()
  const storage = memoryStorage()
  const offline = () =>
    installSampleAssets(memoryAssets(), christmasAssets, async () =>
      Promise.reject(new Error('offline')),
    )
  assert.equal(await addChristmasSample(store, offline, storage), false)
  assert.deepEqual(await store.list(), [])
  assert.equal(await addChristmasSample(store, async () => {}, storage), true)
})

test('a file that is not the expected picture is refused', async () => {
  const assets = memoryAssets()
  await assert.rejects(
    installSampleAssets(assets, christmasAssets, async () => new Response('<html>')),
  )
  assert.equal(assets.ids.size, 0)
})

test('a direct link adds only the sample it names, and only once', async () => {
  for (const id of [CHRISTMAS_DECK_ID, SAMPLE_DECK_ID]) {
    const store = newStore()
    const storage = memoryStorage()
    assert.equal(await addSampleDeck(store, id, async () => {}, storage), true)
    assert.deepEqual(await store.list(), [id])
    await deleteDeck(store, id)
    assert.equal(await addSampleDeck(store, id, async () => {}, storage), false)
    assert.deepEqual(await store.list(), [])
  }
  assert.equal(
    await addSampleDeck(newStore(), 'someone-else', async () => {}, memoryStorage()),
    false,
  )
})
