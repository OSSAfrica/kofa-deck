import assert from 'node:assert/strict'
import test from 'node:test'
import { rendererFixture } from '../src/index.ts'
import {
  DEFAULT_DECK_TITLE,
  createBlankDocument,
  duplicateDocument,
  normalizeDeckTitle,
  renameDocument,
} from '../src/documents.ts'

test('a blank deck has one empty slide and the default title and format', () => {
  const deck = createBlankDocument({ id: 'd1', slideId: 's1' })
  assert.equal(deck.schemaVersion, rendererFixture.schemaVersion)
  assert.equal(deck.title, DEFAULT_DECK_TITLE)
  assert.deepEqual(deck.format, { type: 'fixed', width: 960, height: 540 })
  assert.equal(deck.slides.length, 1)
  assert.deepEqual(deck.slides[0]!.root, [])
  assert.deepEqual(deck.slides[0]!.timeline, { tracks: [] })
  assert.equal(
    createBlankDocument({ id: 'd2', slideId: 's', title: '  ' }).title,
    DEFAULT_DECK_TITLE,
  )
})

test('duplicating copies the content deeply under a new id and title', () => {
  const copy = duplicateDocument(rendererFixture, 'copy-1')
  assert.equal(copy.id, 'copy-1')
  assert.equal(copy.title, 'Make ideas visible copy')
  assert.deepEqual(copy.slides, rendererFixture.slides)
  assert.notEqual(copy.slides[0], rendererFixture.slides[0])
  assert.equal(duplicateDocument(rendererFixture, 'c2', 'Q3').title, 'Q3')
})

test('titles are trimmed, whitespace collapses, and empty becomes the default', () => {
  assert.equal(normalizeDeckTitle('  Q3   pitch \n'), 'Q3 pitch')
  assert.equal(normalizeDeckTitle('   '), DEFAULT_DECK_TITLE)
  assert.equal(renameDocument(rendererFixture, 'Make ideas visible'), rendererFixture)
  assert.equal(renameDocument(rendererFixture, ' New ').title, 'New')
})
