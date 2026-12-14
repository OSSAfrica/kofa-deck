import assert from 'node:assert/strict'
import test from 'node:test'
import { SNAP_DISTANCE_PX, snapBox } from '../../../src/lib/canvas/snap.ts'

const page = { x: 0, y: 0, width: 960, height: 540 }
const card = { x: 100, y: 100, width: 200, height: 100 }

test('a moving box snaps its centre to the slide centre and shows both guides', () => {
  const { box, guides } = snapBox(
    { x: 377, y: 222, width: 200, height: 100 },
    { handle: 'move', page, others: [], zoom: 1 },
  )
  assert.deepEqual(box, { x: 380, y: 220, width: 200, height: 100 })
  assert.deepEqual(guides, [
    { x1: 480, y1: 0, x2: 480, y2: 540 },
    { x1: 0, y1: 270, x2: 960, y2: 270 },
  ])
})

test('it snaps to another element edge, and the guide spans both', () => {
  const { box, guides } = snapBox(
    { x: 304, y: 400, width: 120, height: 60 },
    { handle: 'move', page, others: [card], zoom: 1 },
  )
  // Its left edge meets the card's right edge (300).
  assert.equal(box.x, 300)
  assert.deepEqual(guides[0], { x1: 300, y1: 100, x2: 300, y2: 460 })
})

test('beyond the snap distance nothing changes', () => {
  const far = { x: 377 - SNAP_DISTANCE_PX - 1, y: 10, width: 200, height: 100 }
  assert.deepEqual(snapBox(far, { handle: 'move', page, others: [], zoom: 1 }), {
    box: far,
    guides: [],
  })
})

test('the distance is in screen pixels, so it is wider in slide units when zoomed out', () => {
  const box = { x: 390, y: 10, width: 200, height: 100 } // centre 490, 10 from 480
  assert.equal(snapBox(box, { handle: 'move', page, others: [], zoom: 1 }).box.x, 390)
  assert.equal(snapBox(box, { handle: 'move', page, others: [], zoom: 0.5 }).box.x, 380)
})

test('resizing snaps only the dragged edge, and the opposite edge stays put', () => {
  // Dragging the right edge to 297: snaps to the card's right edge (300).
  const { box } = snapBox(
    { x: 150, y: 300, width: 147, height: 80 },
    { handle: 'e', page, others: [card], zoom: 1 },
  )
  assert.deepEqual(box, { x: 150, y: 300, width: 150, height: 80 })
  // Dragging the left edge: the right edge doesn't move.
  const left = snapBox(
    { x: 103, y: 300, width: 197, height: 80 },
    { handle: 'w', page, others: [card], zoom: 1 },
  ).box
  assert.equal(left.x + left.width, 300)
  assert.equal(left.x, 100)
})

test('a tie prefers the slide line over an element line', () => {
  const twin = { x: 470, y: 400, width: 20, height: 20 } // centre at 480, like the slide
  const { guides } = snapBox(
    { x: 378, y: 10, width: 200, height: 100 },
    { handle: 'move', page, others: [twin], zoom: 1 },
  )
  assert.deepEqual(guides[0], { x1: 480, y1: 0, x2: 480, y2: 540 })
})
