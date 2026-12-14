import assert from 'node:assert/strict'
import test from 'node:test'
import {
  MAX_ZOOM,
  MIN_ZOOM,
  centredAt,
  fitViewport,
  stepZoom,
  zoomViewportTo,
} from '../../../src/lib/canvas/zoom.ts'

const page = { width: 960, height: 540 }

test('fitting centres the whole slide with padding, limited by the tighter side', () => {
  // Wide stage: height limits. 600 - 80 = 520 → zoom 520/540.
  const wide = fitViewport({ width: 1600, height: 600 }, page)
  assert.equal(wide.zoom, 520 / 540)
  assert.equal(wide.y, 40)
  assert.equal(
    Math.round(wide.x * 100) / 100,
    Math.round(((1600 - 960 * wide.zoom) / 2) * 100) / 100,
  )
  // Narrow stage: width limits.
  const narrow = fitViewport({ width: 600, height: 900 }, page)
  assert.equal(narrow.zoom, 520 / 960)
  assert.equal(narrow.x, 40)
})

test('zooming keeps the point under the cursor still', () => {
  const stage = { width: 1000, height: 600 }
  const start = { x: 100, y: 50, zoom: 0.5 }
  const at = { x: 300, y: 200 }
  const before = { x: (at.x - start.x) / start.zoom, y: (at.y - start.y) / start.zoom }
  const next = zoomViewportTo(start, 2, stage, at)
  assert.equal(next.zoom, 2)
  assert.deepEqual(
    { x: at.x - before.x * next.zoom, y: at.y - before.y * next.zoom },
    { x: next.x, y: next.y },
  )
})

test('steps zoom by 25% about the centre, within 10% to 400%', () => {
  const stage = { width: 1000, height: 600 }
  assert.equal(stepZoom({ x: 0, y: 0, zoom: 1 }, 1, stage).zoom, 1.25)
  assert.equal(stepZoom({ x: 0, y: 0, zoom: 1 }, -1, stage).zoom, 0.8)
  assert.equal(stepZoom({ x: 0, y: 0, zoom: MAX_ZOOM }, 1, stage).zoom, MAX_ZOOM)
  assert.equal(stepZoom({ x: 0, y: 0, zoom: MIN_ZOOM }, -1, stage).zoom, MIN_ZOOM)
})

test('fixed levels centre the slide', () => {
  assert.deepEqual(centredAt(1, { width: 1160, height: 740 }, page), {
    x: 100,
    y: 100,
    zoom: 1,
  })
})
