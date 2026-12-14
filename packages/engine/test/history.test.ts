import assert from 'node:assert/strict'
import test from 'node:test'
import {
  commitHistory,
  createHistory,
  redoHistory,
  resetHistory,
  undoHistory,
} from '../src/history.ts'

test('history commits immutable values and walks backward and forward', () => {
  const initial = { title: 'First' }
  const edited = { title: 'Second' }
  const committed = commitHistory(createHistory(initial), edited)
  const undone = undoHistory(committed)
  const redone = redoHistory(undone)

  assert.deepEqual(committed.past, [initial])
  assert.equal(committed.present, edited)
  assert.equal(undone.present, initial)
  assert.equal(redone.present, edited)
  assert.equal(initial.title, 'First')
})

test('history ignores identical values and returns the same state at its bounds', () => {
  const initial = { value: 1 }
  const history = createHistory(initial)

  assert.equal(commitHistory(history, initial), history)
  assert.equal(undoHistory(history), history)
  assert.equal(redoHistory(history), history)
})

test('history supports undefined as a snapshot value', () => {
  const history = commitHistory(createHistory<string | undefined>('saved'), undefined)

  assert.equal(undoHistory(history).present, 'saved')
  assert.equal(redoHistory(undoHistory(history)).present, undefined)
})

test('a new edit after undo discards the redo branch', () => {
  const history = commitHistory(createHistory('A'), 'B')
  const branched = commitHistory(undoHistory(history), 'C')

  assert.equal(branched.present, 'C')
  assert.deepEqual(branched.future, [])
  assert.equal(redoHistory(branched), branched)
})

test('history keeps only the configured number of undo steps', () => {
  const history = ['B', 'C', 'D'].reduce(
    (current, value) => commitHistory(current, value),
    createHistory('A', 2),
  )

  assert.deepEqual(history.past, ['B', 'C'])
  assert.equal(undoHistory(undoHistory(undoHistory(history))).present, 'B')
})

test('replace mode coalesces intermediate updates into one undo step', () => {
  const started = commitHistory(createHistory(0), 1)
  const updated = commitHistory(started, 2, { mode: 'replace' })
  const finished = commitHistory(updated, 3, { mode: 'replace' })

  assert.deepEqual(finished.past, [0])
  assert.equal(finished.present, 3)
  assert.equal(undoHistory(finished).present, 0)
})

test('reset clears both branches while preserving the configured limit', () => {
  const history = commitHistory(commitHistory(createHistory('A', 4), 'B'), 'C')
  const reset = resetHistory(undoHistory(history), 'New document')

  assert.deepEqual(reset.past, [])
  assert.deepEqual(reset.future, [])
  assert.equal(reset.present, 'New document')
  assert.equal(reset.limit, 4)
})
