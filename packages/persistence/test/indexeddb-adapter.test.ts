import assert from 'node:assert/strict'
import test from 'node:test'
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb'
import { rendererFixture } from '@kofa/engine'
import { createPresentationStore } from '../src/index.ts'
import { createIndexedDbAdapter } from '../src/indexeddb-adapter.ts'

const open = (factory = new IDBFactory()) =>
  createIndexedDbAdapter({ factory, keyRange: IDBKeyRange, databaseName: 'kofa-test' })

test('IndexedDB adapter supports get, set, delete and prefix keys', async () => {
  const adapter = await open()
  await adapter.set('a/1', 'one')
  await adapter.set('a/2', 'two')
  await adapter.set('b/1', 'other')
  assert.equal(await adapter.get('a/1'), 'one')
  assert.deepEqual((await adapter.keys('a/')).sort(), ['a/1', 'a/2'])
  await adapter.delete('a/1')
  assert.equal(await adapter.get('a/1'), undefined)
  assert.deepEqual(await adapter.keys('a/'), ['a/2'])
  adapter.close()
})

test('a presentation saved through IndexedDB survives reopening the database', async () => {
  const factory = new IDBFactory()
  const first = await open(factory)
  await createPresentationStore(first).save(rendererFixture)
  first.close()

  const second = await open(factory)
  const loaded = await createPresentationStore(second).load(rendererFixture.id)
  assert.deepEqual(loaded?.document, rendererFixture)
  assert.equal(loaded?.revision, 1)
  second.close()
})
