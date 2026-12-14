import assert from 'node:assert/strict'
import test from 'node:test'
import {
  KEEP_AS_IS_BYTES,
  MAX_EDGE,
  canKeepAsIs,
  fallbackType,
  targetSize,
} from '../../../src/lib/assets/ingest.ts'

test('large images shrink to 2560 px on the long edge, keeping their shape', () => {
  assert.deepEqual(targetSize(6000, 4000), { width: MAX_EDGE, height: 1707 })
  assert.deepEqual(targetSize(3000, 6000), { width: 1280, height: MAX_EDGE })
  assert.deepEqual(targetSize(1920, 1080), { width: 1920, height: 1080 })
  assert.deepEqual(targetSize(5000, 1), { width: MAX_EDGE, height: 1 })
})

test('small web-format files are kept as they are; others are re-encoded', () => {
  assert.equal(canKeepAsIs({ type: 'image/jpeg', size: 400_000 }, false), true)
  assert.equal(canKeepAsIs({ type: 'image/jpeg', size: 400_000 }, true), false)
  assert.equal(
    canKeepAsIs({ type: 'image/png', size: KEEP_AS_IS_BYTES + 1 }, false),
    false,
  )
  assert.equal(canKeepAsIs({ type: 'image/gif', size: 10_000 }, false), false)
})

test('without WebP, transparency keeps PNG and opaque pictures use JPEG', () => {
  assert.equal(fallbackType(true), 'image/png')
  assert.equal(fallbackType(false), 'image/jpeg')
})
