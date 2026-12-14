import assert from 'node:assert/strict'
import test from 'node:test'
import {
  normalizeAngle,
  resizeRotatedFrame,
  rotateVector,
  rotationFromDrag,
  snapRotation,
  type RotatedFrame,
} from '../src/rotation.ts'

const close = (a: number, b: number, message?: string) =>
  assert.ok(Math.abs(a - b) < 1e-9, `${message ?? ''} ${a} ≈ ${b}`)

test('angles normalize to (-180, 180]', () => {
  assert.deepEqual(
    [0, 90, 180, 181, 270, 360, -90, -180, 540].map(normalizeAngle),
    [0, 90, 180, -179, -90, 0, -90, 180, 180],
  )
})

test('dragging around the centre turns by the angle swept', () => {
  const center = { x: 0, y: 0 }
  // From the right (3 o'clock) to the bottom (6 o'clock) is a quarter turn clockwise.
  close(rotationFromDrag(center, { x: 10, y: 0 }, { x: 0, y: 10 }, 5), 95)
})

test('Shift snaps to 15°; otherwise right angles are magnetic', () => {
  assert.equal(snapRotation(37, { shift: true }), 30)
  assert.equal(snapRotation(38, { shift: true }), 45)
  assert.equal(snapRotation(92), 90)
  assert.equal(snapRotation(-178), 180)
  assert.equal(snapRotation(37), 37)
})

test('vectors rotate clockwise on screen', () => {
  const v = rotateVector({ x: 1, y: 0 }, 90)
  close(v.x, 0)
  close(v.y, 1)
})

const upright: RotatedFrame = {
  center: { x: 100, y: 100 },
  width: 100,
  height: 50,
  rotation: 0,
}

test('an upright frame resizes like an ordinary box', () => {
  const east = resizeRotatedFrame(upright, 'e', { x: 20, y: 999 })
  assert.equal(east.width, 120)
  assert.equal(east.height, 50)
  close(east.center.x, 110, 'the left edge stays put')
  close(east.center.y, 100)
  const corner = resizeRotatedFrame(upright, 'nw', { x: -10, y: -10 })
  assert.deepEqual([corner.width, corner.height], [110, 60])
  close(corner.center.x, 95)
  close(corner.center.y, 95)
})

test('a rotated frame resizes along its own axes, keeping the opposite edge in place', () => {
  const tilted = { ...upright, rotation: 90 }
  // Rotated 90° clockwise, the frame's right edge faces down the screen.
  const grown = resizeRotatedFrame(tilted, 'e', { x: 0, y: 30 })
  assert.equal(grown.width, 130)
  assert.equal(grown.height, 50)
  close(grown.center.x, 100)
  close(grown.center.y, 115, 'the centre moves half the growth, down the screen')
  // Moving across the frame's axis does nothing to its width.
  assert.equal(resizeRotatedFrame(tilted, 'e', { x: 40, y: 0 }).width, 100)
})

test('Shift keeps proportions; Option resizes about the centre', () => {
  const locked = resizeRotatedFrame(
    upright,
    'e',
    { x: 100, y: 0 },
    { lockAspect: true },
  )
  assert.deepEqual([locked.width, locked.height], [200, 100])
  const centred = resizeRotatedFrame(
    upright,
    'e',
    { x: 10, y: 0 },
    { fromCenter: true },
  )
  assert.equal(centred.width, 120)
  assert.deepEqual(centred.center, upright.center)
})

test('a frame never shrinks below the minimum size', () => {
  const tiny = resizeRotatedFrame(upright, 'w', { x: 500, y: 0 })
  assert.equal(tiny.width, 8)
})
