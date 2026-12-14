import assert from 'node:assert/strict'
import test from 'node:test'
import { applyToPoint, nodeMatrix } from '@kofa/engine'
import { createPlacedImageNode } from '../../../src/lib/assets/image-placement.ts'

const image = {
  assetId: 'a'.repeat(64),
  mime: 'image/webp',
  natural: { width: 4000, height: 2000 },
  created: true,
}

test('a large image fits inside the slide with a margin and keeps its aspect', () => {
  const node = createPlacedImageNode({
    id: 'image-1',
    fileName: 'wide-photo.webp',
    image,
    slideSize: { width: 960, height: 540 },
    point: null,
    zIndex: 2,
  })

  assert.equal(node.name, 'wide-photo')
  assert.deepEqual(node.transform, {
    x: 48,
    y: 54,
    width: 864,
    height: 432,
    rotation: 0,
    opacity: 1,
    zIndex: 2,
  })
  assert.equal(node.fit, 'contain')
  assert.deepEqual(node.natural, image.natural)
})

test('a dropped image is centred on the point and clamped to the slide margin', () => {
  const node = createPlacedImageNode({
    id: 'image-2',
    fileName: 'small.png',
    image: { ...image, natural: { width: 100, height: 50 } },
    slideSize: { width: 960, height: 540 },
    point: { x: 0, y: 0 },
    zIndex: 0,
  })

  assert.deepEqual({ x: node.transform.x, y: node.transform.y }, { x: 48, y: 48 })
})

test('placement converts the drop point into the active group’s local space', () => {
  const group = {
    id: 'group-1',
    type: 'group' as const,
    name: 'Rotated group',
    visible: true,
    locked: false,
    transform: {
      x: 100,
      y: 80,
      width: 200,
      height: 100,
      rotation: 90,
      opacity: 1,
      zIndex: 0,
    },
    children: [],
  }
  const localPoint = { x: 100, y: 50 }
  const worldPoint = applyToPoint(nodeMatrix(group.transform), localPoint)
  const node = createPlacedImageNode({
    id: 'image-3',
    fileName: 'photo.jpg',
    image: { ...image, natural: { width: 80, height: 60 } },
    slideSize: { width: 960, height: 540 },
    point: worldPoint,
    parentGroups: [group],
    zIndex: 1,
  })

  assert.ok(Math.abs(node.transform.x + 40 - localPoint.x) < 1e-9)
  assert.ok(Math.abs(node.transform.y + 30 - localPoint.y) < 1e-9)
})
