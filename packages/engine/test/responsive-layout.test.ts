import assert from 'node:assert/strict'
import test from 'node:test'
import {
  deviceFrameSpec,
  rendererFixture,
  resolveResponsiveSlideLayout,
  type GroupNode,
  type Slide,
} from '../src/index.ts'

function responsiveFrameSlide(layoutItem?: GroupNode['layoutItem']): Slide {
  const spec = deviceFrameSpec('galaxy-s25')
  const frame: GroupNode = {
    id: 'device-frame',
    type: 'group',
    name: 'Galaxy S25 frame',
    visible: true,
    locked: false,
    frame: { device: 'galaxy-s25' },
    ...(layoutItem ? { layoutItem } : {}),
    transform: {
      x: 0,
      y: 0,
      width: spec.width,
      height: spec.height,
      rotation: 0,
      opacity: 1,
      zIndex: 0,
    },
    children: [],
  }

  return {
    ...rendererFixture.slides[0]!,
    root: [frame],
    responsiveLayout: {
      type: 'stack',
      direction: 'vertical',
      gap: 20,
      padding: 20,
    },
  }
}

test('responsive layout preserves device-frame proportions when narrowing', () => {
  const spec = deviceFrameSpec('galaxy-s25')
  const layout = resolveResponsiveSlideLayout(responsiveFrameSlide(), 360)
  const frame = layout.root[0] as GroupNode

  assert.equal(frame.transform.width, 320)
  assert.ok(
    Math.abs(
      frame.transform.width / frame.transform.height - spec.width / spec.height,
    ) < 1e-9,
  )
})

test('device-frame minimum height expands width to keep its aspect ratio', () => {
  const spec = deviceFrameSpec('galaxy-s25')
  const layout = resolveResponsiveSlideLayout(
    responsiveFrameSlide({ minHeight: 700 }),
    360,
  )
  const frame = layout.root[0] as GroupNode

  assert.equal(frame.transform.height, 700)
  assert.ok(frame.transform.width > 320)
  assert.ok(
    Math.abs(
      frame.transform.width / frame.transform.height - spec.width / spec.height,
    ) < 1e-9,
  )
})
