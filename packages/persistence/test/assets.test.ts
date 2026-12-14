import assert from 'node:assert/strict'
import test from 'node:test'
import { IDBFactory } from 'fake-indexeddb'
import { rendererFixture } from '@kofa/engine'
import {
  assetIdOf,
  collectAssetIds,
  createAssetStore,
  createMemoryAdapter,
  createMemoryAssetAdapter,
  createDocumentStore,
  createMigrator,
  isAssetId,
  sweepAssets,
  type VersionedDocument,
} from '../src/index.ts'
import { createIndexedDbAssetAdapter } from '../src/indexeddb-adapter.ts'

const bytes = (...values: number[]) => new Uint8Array(values)
const info = { mime: 'image/webp', width: 4, height: 3 }
const HOUR = 60 * 60 * 1000
const T0 = Date.parse('2026-12-13T12:00:00Z')

test('assets are stored once, under the SHA-256 of their bytes', async () => {
  const store = createAssetStore(createMemoryAssetAdapter())
  const first = await store.put(bytes(1, 2, 3), info)
  const again = await store.put(bytes(1, 2, 3), info)
  assert.equal(first.assetId, await assetIdOf(bytes(1, 2, 3)))
  assert.ok(isAssetId(first.assetId))
  assert.deepEqual([first.created, again.created], [true, false])
  assert.deepEqual(await store.list(), [first.assetId])
  const stored = await store.get(first.assetId)
  assert.deepEqual([...stored!.bytes], [1, 2, 3])
  assert.equal(stored!.mime, 'image/webp')
  // The well-known SHA-256 of "abc".
  assert.equal(
    await assetIdOf(new TextEncoder().encode('abc')),
    'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
  )
})

const imageNode = (id: string, assetId: string) => ({
  id,
  type: 'image',
  assetId,
  fit: 'cover',
  alt: '',
  natural: { width: 4, height: 3 },
  visible: true,
  locked: false,
  transform: { x: 0, y: 0, width: 4, height: 3, rotation: 0, opacity: 1, zIndex: 0 },
})

const deckWith = (id: string, ...assetIds: string[]) =>
  ({
    ...rendererFixture,
    id,
    slides: [
      {
        ...rendererFixture.slides[0]!,
        root: [
          imageNode('top', assetIds[0]!),
          {
            id: 'group',
            type: 'group',
            children: assetIds
              .slice(1)
              .map((asset, index) => imageNode(`in-${index}`, asset)),
          },
        ],
      },
    ],
  }) as unknown as VersionedDocument

test('collectAssetIds finds images at any depth and ignores everything else', () => {
  const a = 'a'.repeat(64)
  const b = 'b'.repeat(64)
  assert.deepEqual([...collectAssetIds(deckWith('d', a, b))].sort(), [a, b])
  assert.deepEqual([...collectAssetIds(rendererFixture)], [])
  assert.deepEqual([...collectAssetIds(deckWith('d', 'not-an-id'))], [])
})

function setup() {
  let clock = T0
  const now = () => new Date(clock)
  const advance = (ms: number) => void (clock += ms)
  const assets = createAssetStore(createMemoryAssetAdapter(), { now })
  // No validation, so these structural test decks can be saved as they are.
  const documents = createDocumentStore<VersionedDocument>({
    adapter: createMemoryAdapter(),
    migrate: createMigrator(4, [], 4),
    keepPreviousRevisions: 1,
    now,
  })
  return { assets, documents, now, advance }
}

test('the sweep deletes only old assets that no stored revision refers to', async () => {
  const { assets, documents, now, advance } = setup()
  const kept = (await assets.put(bytes(1), info)).assetId
  const inOldRevision = (await assets.put(bytes(2), info)).assetId
  const orphan = (await assets.put(bytes(3), info)).assetId
  await documents.save(deckWith('deck', kept, inOldRevision))
  await documents.save(deckWith('deck', kept))
  advance(2 * HOUR)
  const fresh = (await assets.put(bytes(4), info)).assetId

  const result = await sweepAssets(assets, documents, { now })
  assert.deepEqual(result.deleted, [orphan])
  assert.equal(await assets.has(inOldRevision), true, 'an older revision still uses it')
  assert.equal(
    await assets.has(fresh),
    true,
    'added recently: may not be autosaved yet',
  )
  assert.equal(await assets.has(kept), true)
})

test('extra references, such as an unsaved backup, keep their assets', async () => {
  const { assets, documents, now, advance } = setup()
  const backup = (await assets.put(bytes(9), info)).assetId
  advance(2 * HOUR)
  const result = await sweepAssets(assets, documents, {
    now,
    extraReferences: [backup],
  })
  assert.deepEqual(result.deleted, [])
})

test('deleting a deck lets its images be swept, unless another deck uses them', async () => {
  const { assets, documents, now, advance } = setup()
  const shared = (await assets.put(bytes(5), info)).assetId
  const own = (await assets.put(bytes(6), info)).assetId
  await documents.save(deckWith('a', shared, own))
  await documents.save(deckWith('b', shared))
  advance(2 * HOUR)
  await documents.remove('a')
  const result = await sweepAssets(assets, documents, { now })
  assert.deepEqual(result.deleted, [own])
  assert.equal(await assets.has(shared), true)
})

test('the IndexedDB asset adapter keeps bytes binary', async () => {
  const adapter = await createIndexedDbAssetAdapter({ factory: new IDBFactory() })
  const store = createAssetStore(adapter)
  const { assetId } = await store.put(bytes(7, 8, 9), info)
  const stored = await store.get(assetId)
  assert.ok(stored!.bytes instanceof Uint8Array)
  assert.deepEqual([...stored!.bytes], [7, 8, 9])
  assert.deepEqual(await store.list(), [assetId])
  await store.delete(assetId)
  assert.equal(await store.has(assetId), false)
  adapter.close()
})
