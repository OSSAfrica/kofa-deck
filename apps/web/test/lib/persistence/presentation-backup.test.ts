import assert from 'node:assert/strict'
import test from 'node:test'
import { rendererFixture } from '@kofa/engine'
import { PRESENTATION_SCHEMA_VERSION } from '@kofa/persistence'
import { prepareBackup } from '../../../src/lib/persistence/presentation-backup.ts'
import {
  takeUnloadBackup,
  writeUnloadBackup,
} from '../../../src/lib/persistence/unload-backup.ts'

const memory = new Map<string, string>()
globalThis.localStorage = {
  getItem: (key: string) => memory.get(key) ?? null,
  setItem: (key: string, value: string) => void memory.set(key, value),
  removeItem: (key: string) => void memory.delete(key),
} as Storage

const v1 = {
  ...rendererFixture,
  schemaVersion: 1,
  title: 'Closed on the old build',
  slides: rendererFixture.slides.map(({ timeline: _timeline, ...slide }) => slide),
}

test('a backup written by a schema 1 build is upgraded on the next load', () => {
  writeUnloadBackup(v1 as never, 3)
  const restored = takeUnloadBackup(rendererFixture.id, 3, prepareBackup)
  assert.equal(restored?.schemaVersion, PRESENTATION_SCHEMA_VERSION)
  assert.equal(restored?.title, 'Closed on the old build')
  assert.equal(memory.size, 0, 'the backup is consumed')
})

test('backups from a newer build, broken backups and stale backups are rejected', () => {
  writeUnloadBackup({ ...rendererFixture, schemaVersion: 99 } as never, 0)
  assert.equal(takeUnloadBackup(rendererFixture.id, 0, prepareBackup), undefined)
  writeUnloadBackup({ ...rendererFixture, slides: 'nope' } as never, 0)
  assert.equal(takeUnloadBackup(rendererFixture.id, 0, prepareBackup), undefined)
  writeUnloadBackup(rendererFixture, 2)
  assert.equal(
    takeUnloadBackup(rendererFixture.id, 5, prepareBackup),
    undefined,
    'another tab saved since',
  )
  assert.equal(memory.size, 0)
})

test('peekUnloadBackup reads a backup without consuming it', async () => {
  const { peekUnloadBackup } =
    await import('../../../src/lib/persistence/unload-backup.ts')
  writeUnloadBackup({ ...rendererFixture, title: 'Peeked' }, 4)
  assert.equal(peekUnloadBackup(rendererFixture.id, 4, prepareBackup)?.title, 'Peeked')
  assert.equal(memory.size, 1, 'still there for the editor to adopt')
  assert.equal(
    peekUnloadBackup(rendererFixture.id, 5, prepareBackup),
    undefined,
    'stale',
  )
  assert.equal(takeUnloadBackup(rendererFixture.id, 4, prepareBackup)?.title, 'Peeked')
  assert.equal(memory.size, 0)
})

test('whenSavesSettle waits for every tracked save, including ones that fail', async () => {
  const { trackPendingSave, whenSavesSettle } =
    await import('../../../src/lib/persistence/presentation-storage.ts')
  const order: string[] = []
  let finish!: () => void
  void trackPendingSave(
    new Promise<void>((resolve) => (finish = resolve)).then(
      () => void order.push('save'),
    ),
  )
  void trackPendingSave(Promise.reject(new Error('quota'))).catch(() => {})
  const waiting = whenSavesSettle().then(() => order.push('settled'))
  await new Promise((resolve) => setTimeout(resolve, 10))
  assert.deepEqual(order, [], 'still waiting on the slow save')
  finish()
  await waiting
  assert.deepEqual(order, ['save', 'settled'])
  await whenSavesSettle()
})
