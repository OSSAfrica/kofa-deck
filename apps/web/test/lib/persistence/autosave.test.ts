import assert from 'node:assert/strict'
import test from 'node:test'
import { rendererFixture, type PresentationDocument } from '@kofa/engine'
import { createMemoryAdapter, createPresentationStore } from '@kofa/persistence'
import {
  createAutosaveController,
  type SaveState,
} from '../../../src/lib/persistence/autosave.ts'

function fakeTimers() {
  let nextId = 1
  const pending = new Map<number, () => void>()
  return {
    timers: {
      setTimeout: (callback: () => void) => {
        const id = nextId++
        pending.set(id, callback)
        return id
      },
      clearTimeout: (id: unknown) => void pending.delete(id as number),
    },
    get count() {
      return pending.size
    },
    async fire() {
      const callbacks = [...pending.values()]
      pending.clear()
      for (const callback of callbacks) callback()
      await new Promise((resolve) => setImmediate(resolve))
    },
  }
}

const titled = (title: string): PresentationDocument => ({ ...rendererFixture, title })

function setup(baseRevision: number | undefined = 0) {
  const store = createPresentationStore(createMemoryAdapter())
  const clock = fakeTimers()
  const states: SaveState['kind'][] = []
  const saved: number[] = []
  const controller = createAutosaveController({
    store,
    baseRevision,
    timers: clock.timers,
    onChange: (state) => states.push(state.kind),
    onSaved: (revision) => saved.push(revision),
  })
  return { store, clock, states, saved, controller }
}

test('rapid edits are debounced into one save of the latest document', async () => {
  const { store, clock, controller, saved } = setup()
  controller.change(titled('a'))
  controller.change(titled('ab'))
  controller.change(titled('abc'))
  assert.equal(clock.count, 1)
  assert.equal(controller.getState().kind, 'pending')
  await clock.fire()
  assert.deepEqual(saved, [1])
  assert.equal(controller.getState().kind, 'saved')
  assert.equal((await store.load(rendererFixture.id))?.document.title, 'abc')
})

test('flush saves immediately and cancels the pending timer', async () => {
  const { clock, controller, saved } = setup()
  controller.change(titled('hidden tab'))
  await controller.flush()
  assert.deepEqual(saved, [1])
  assert.equal(clock.count, 0)
  await controller.flush()
  assert.deepEqual(saved, [1], 'nothing dirty, nothing written')
})

test('an edit made during a save is written by a follow-up save', async () => {
  const { store, clock, controller, saved } = setup()
  controller.change(titled('first'))
  const saving = controller.flush()
  controller.change(titled('second'))
  await saving
  assert.equal(controller.getState().kind, 'pending')
  await clock.fire()
  assert.deepEqual(saved, [1, 2])
  assert.equal((await store.load(rendererFixture.id))?.document.title, 'second')
})

test('a save from a stale tab stops autosave and reports the conflict', async () => {
  const { store, clock, controller } = setup()
  await store.save(titled('other tab'))
  controller.change(titled('this tab'))
  await controller.flush()
  assert.deepEqual(controller.getState(), { kind: 'conflict', storedRevision: 1 })

  controller.change(titled('still typing'))
  assert.equal(clock.count, 0, 'no autosave while the conflict is open')
  assert.equal((await store.load(rendererFixture.id))?.document.title, 'other tab')
})

test('keepMine overwrites the other tab after a conflict', async () => {
  const { store, controller } = setup()
  await store.save(titled('other tab'))
  controller.change(titled('mine'))
  await controller.flush()
  await controller.keepMine()
  const loaded = await store.load(rendererFixture.id)
  assert.equal(loaded?.document.title, 'mine')
  assert.equal(loaded?.revision, 2)
})

test('reset adopts a reloaded revision and resumes autosave', async () => {
  const { store, clock, controller } = setup()
  await store.save(titled('other tab'))
  controller.change(titled('mine'))
  await controller.flush()
  controller.reset(1)
  assert.equal(controller.getState().kind, 'saved')
  controller.change(titled('after reload'))
  await clock.fire()
  assert.equal((await store.load(rendererFixture.id))?.revision, 2)
})

test('storage errors are reported and retried on the next edit', async () => {
  const clock = fakeTimers()
  let fail = true
  const real = createPresentationStore(createMemoryAdapter())
  const controller = createAutosaveController<PresentationDocument>({
    store: {
      save: (document, options) =>
        fail
          ? Promise.reject(new DOMException('full', 'QuotaExceededError'))
          : real.save(document, options),
    },
    baseRevision: 0,
    timers: clock.timers,
  })
  controller.change(titled('big deck'))
  await controller.flush()
  const state = controller.getState()
  assert.equal(state.kind, 'error')
  assert.match(state.kind === 'error' ? state.message : '', /storage is full/)

  fail = false
  controller.change(titled('big deck, trimmed'))
  await clock.fire()
  assert.equal(controller.getState().kind, 'saved')
})

test('a paused controller never writes until reset', async () => {
  const store = createPresentationStore(createMemoryAdapter())
  const clock = fakeTimers()
  const controller = createAutosaveController({
    store,
    baseRevision: undefined,
    paused: true,
    timers: clock.timers,
  })
  controller.change(titled('newer schema open'))
  await controller.flush()
  assert.equal(await store.load(rendererFixture.id), undefined)
  controller.reset(undefined)
  controller.change(titled('started fresh'))
  await controller.flush()
  assert.equal((await store.load(rendererFixture.id))?.document.title, 'started fresh')
})
