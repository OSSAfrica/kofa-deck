import assert from 'node:assert/strict'
import test from 'node:test'
import {
  clampImageCrop,
  imageCropRect,
  isDefaultImageCrop,
  panImageCrop,
  zoomImageCrop,
} from '../src/image-crop.ts'
import { evaluateContinuityAt, planContinuity } from '../src/continuity.ts'
import type { ImageNode, Slide } from '../src/index.ts'

// A 2:1 picture in a square frame: it overflows left and right.
const natural = { width: 800, height: 400 }
const frame = { width: 200, height: 200 }

test('without a crop, the picture covers the frame and is centred', () => {
  assert.deepEqual(imageCropRect(natural, frame), {
    x: -100,
    y: 0,
    width: 400,
    height: 200,
  })
})

test('dragging moves the picture, and it never uncovers the frame', () => {
  const right = panImageCrop(natural, frame, undefined, 60, 0)
  assert.equal(imageCropRect(natural, frame, right).x, -40)
  const tooFar = panImageCrop(natural, frame, undefined, 500, 0)
  assert.equal(imageCropRect(natural, frame, tooFar).x, 0, 'stops at the left edge')
  const down = panImageCrop(natural, frame, undefined, 0, 50)
  assert.equal(imageCropRect(natural, frame, down).y, 0, 'no vertical room at zoom 1')
})

test('zooming keeps the same point of the picture at the centre', () => {
  const panned = panImageCrop(natural, frame, undefined, 40, 0)
  const zoomed = zoomImageCrop(natural, frame, panned, 2)
  assert.equal(zoomed.zoom, 2)
  assert.equal(zoomed.x, panned.x)
  const rect = imageCropRect(natural, frame, zoomed)
  assert.deepEqual([rect.width, rect.height], [800, 400])
  assert.equal(
    rect.x + zoomed.x * rect.width,
    100,
    'that point sits at the frame centre',
  )
})

test('zoom is kept between 1 and 8, and bad values recover', () => {
  assert.equal(zoomImageCrop(natural, frame, undefined, 0.2).zoom, 1)
  assert.equal(zoomImageCrop(natural, frame, undefined, 40).zoom, 8)
  assert.deepEqual(
    clampImageCrop(natural, frame, { zoom: Number.NaN, x: Number.NaN, y: 2 }),
    {
      zoom: 1,
      x: 0.5,
      y: 0.5,
    },
  )
})

test('a centred crop at zoom 1 draws like no crop', () => {
  assert.equal(isDefaultImageCrop(natural, frame, { zoom: 1, x: 0.5, y: 0.5 }), true)
  assert.equal(isDefaultImageCrop(natural, frame, { zoom: 1.5, x: 0.5, y: 0.5 }), false)
})

test('Smart move pans and zooms between two crops of the same picture', () => {
  const photo: ImageNode = {
    id: 'photo',
    type: 'image',
    name: 'Photo',
    visible: true,
    locked: false,
    continuityId: 'photo',
    assetId: 'a'.repeat(64),
    fit: 'cover',
    alt: '',
    natural,
    transform: { x: 0, y: 0, ...frame, rotation: 0, opacity: 1, zIndex: 1 },
  }
  const slide = (crop: ImageNode['crop']): Slide => ({
    id: String(crop?.zoom),
    title: '',
    background: '#ffffff',
    root: [{ ...photo, crop }],
    timeline: { tracks: [] },
  })
  const plan = planContinuity(
    slide({ zoom: 1, x: 0.5, y: 0.5 }),
    slide({ zoom: 3, x: 0.7, y: 0.5 }),
    {
      durationMs: 1000,
      easing: 'linear',
    },
  )
  const middle = evaluateContinuityAt(plan, 500).layers.find(
    (layer) => layer.node.type === 'image',
  )
  const crop = middle?.node.type === 'image' ? middle.node.crop : undefined
  assert.deepEqual(crop, { zoom: 2, x: 0.6, y: 0.5 })
})
