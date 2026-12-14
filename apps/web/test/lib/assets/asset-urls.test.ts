import assert from 'node:assert/strict'
import test from 'node:test'
import { createAssetStore, createMemoryAssetAdapter } from '@kofa/persistence'
import { createAssetUrlCache } from '../../../src/lib/assets/asset-urls.ts'

async function setup() {
  const store = createAssetStore(createMemoryAssetAdapter())
  const { assetId } = await store.put(new Uint8Array([1, 2, 3]), {
    mime: 'image/png',
    width: 1,
    height: 1,
  })
  const created: string[] = []
  const revoked: string[] = []
  const cache = createAssetUrlCache(async () => store, {
    createUrl: () => {
      const url = `blob:${created.length + 1}`
      created.push(url)
      return url
    },
    revokeUrl: (url) => void revoked.push(url),
    revokeDelayMs: 5,
  })
  return { cache, assetId, created, revoked }
}
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

test('leases share one URL, revoked only after the last lease ends', async () => {
  const { cache, assetId, created, revoked } = await setup()
  const [a, b] = await Promise.all([cache.acquire(assetId), cache.acquire(assetId)])
  assert.deepEqual(a, { state: 'ready', url: 'blob:1' })
  assert.deepEqual(b, a)
  cache.release(assetId)
  await wait(15)
  assert.deepEqual(revoked, [], 'one lease is still held')
  cache.release(assetId)
  await wait(15)
  assert.deepEqual(revoked, ['blob:1'])
  assert.equal(created.length, 1)
})

test('taking a lease again before the delay keeps the URL', async () => {
  const { cache, assetId, created, revoked } = await setup()
  await cache.acquire(assetId)
  cache.release(assetId)
  await cache.acquire(assetId)
  await wait(15)
  assert.deepEqual(revoked, [])
  assert.equal(created.length, 1)
})

test('an image that is not stored reports missing instead of failing', async () => {
  const { cache } = await setup()
  assert.deepEqual(await cache.acquire('f'.repeat(64)), { state: 'missing' })
})
