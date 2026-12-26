import assert from 'node:assert/strict'
import test from 'node:test'
import {
  isKeptOut,
  readSaveAll,
  savesAllFor,
  withAccount,
  withKeptOut,
  withoutAccount,
  withThisDevice,
  writeSaveAll,
} from '../../../src/lib/cloud/save-all.ts'
import { isUntouchedSample } from '../../../src/lib/decks/library.ts'
import { showcaseDeck } from '../../../src/lib/decks/showcase.ts'

const nothing = readSaveAll(undefined)

test('nothing is saved by itself until someone signed in chooses it', () => {
  assert.equal(savesAllFor(nothing), undefined)
  assert.equal(savesAllFor(withAccount(nothing, { id: 'ama' })), undefined)
  assert.equal(savesAllFor(withThisDevice(nothing, 'ama', true)), undefined)
})

test('one device applies to that account only, and only while signed in', () => {
  const ama = withThisDevice(withAccount(nothing, { id: 'ama' }), 'ama', true)
  assert.equal(savesAllFor(ama), 'ama')
  assert.equal(savesAllFor(withAccount(ama, null)), undefined)
  assert.equal(savesAllFor(withAccount(ama, { id: 'kofi' })), undefined)
  assert.equal(savesAllFor(withThisDevice(ama, 'ama', false)), undefined)
})

test('every device follows the account, including when it is turned off', () => {
  const on = withAccount(nothing, { id: 'ama', saveAll: true })
  assert.equal(savesAllFor(on), 'ama')
  assert.equal(savesAllFor(withAccount(on, { id: 'ama', saveAll: false })), undefined)
})

test('a removed deck stays out for that account until it is saved again', () => {
  const out = withKeptOut(nothing, 'ama', 'deck-1', true)
  assert.equal(isKeptOut(out, 'ama', 'deck-1'), true)
  assert.equal(isKeptOut(out, 'kofi', 'deck-1'), false)
  assert.equal(
    isKeptOut(withKeptOut(out, 'ama', 'deck-1', false), 'ama', 'deck-1'),
    false,
  )
  assert.equal(isKeptOut(withoutAccount(out, 'ama'), 'ama', 'deck-1'), false)
})

test('choices survive a reload, and damaged ones count as off', () => {
  const saved = new Map<string, string>()
  const storage = {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => void saved.set(key, value),
  }
  const state = withKeptOut(
    withAccount(nothing, { id: 'ama', saveAll: true }),
    'ama',
    'deck-1',
    true,
  )
  writeSaveAll(storage, state)
  assert.deepEqual(readSaveAll(storage), state)
  for (const bad of ['{', 'null', '[]', '{"everywhere":"ama","signedIn":3}'])
    assert.equal(savesAllFor(readSaveAll({ getItem: () => bad })), undefined)
})

test('samples count only once someone has changed them', () => {
  assert.equal(isUntouchedSample({ document: showcaseDeck, revision: 1 }), true)
  assert.equal(isUntouchedSample({ document: showcaseDeck, revision: 4 }), true)
  const edited = { ...showcaseDeck, title: 'Mine now' }
  assert.equal(isUntouchedSample({ document: edited, revision: 2 }), false)
  const own = { ...showcaseDeck, id: 'my-deck' }
  assert.equal(isUntouchedSample({ document: own, revision: 1 }), false)
})
