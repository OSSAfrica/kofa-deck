import assert from 'node:assert/strict'
import test from 'node:test'
import type { Slide } from './index.ts'
import { rendererFixture } from './index.ts'
import {
  evaluateSlideTransition,
  resolveSlideTransition,
  reverseTransition,
  slidesShareLinks,
  transitionProgress,
  type SlideTransition,
} from './slide-transitions.ts'

const push: SlideTransition = {
  type: 'push',
  direction: 'left',
  durationMs: 1000,
  easing: 'linear',
}
const close = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ≈ ${b}`)

test('push moves both slides together as one strip', () => {
  const start = evaluateSlideTransition(push, 0)
  assert.deepEqual(
    [start.outgoing.x, start.incoming.x],
    [0, 1],
    'the next slide waits off screen to the right',
  )
  const mid = evaluateSlideTransition(push, 500)
  close(mid.outgoing.x, -0.5)
  close(mid.incoming.x, 0.5)
  close(mid.incoming.x - mid.outgoing.x, 1)
  const end = evaluateSlideTransition(push, 1000)
  assert.deepEqual([end.outgoing.x, end.incoming.x], [-1, 0])
  assert.equal(mid.outgoing.opacity, 1)
})

test('cover slides the next slide over a still current slide', () => {
  const cover: SlideTransition = { ...push, type: 'cover', direction: 'up' }
  const mid = evaluateSlideTransition(cover, 500)
  assert.deepEqual(mid.outgoing, { x: 0, y: 0, opacity: 1 })
  close(mid.incoming.y, 0.5)
  assert.equal(mid.incomingOnTop, true)
  assert.equal(evaluateSlideTransition(cover, 1000).incoming.y, 0)
})

test('fade brings the next slide in over the current one without a dip', () => {
  const fade: SlideTransition = { type: 'fade', durationMs: 1000, easing: 'linear' }
  const mid = evaluateSlideTransition(fade, 500)
  assert.equal(
    mid.outgoing.opacity,
    1,
    'the current slide stays fully visible underneath',
  )
  close(mid.incoming.opacity, 0.5)
})

test('going back reverses the direction', () => {
  assert.equal(reverseTransition(push).direction, 'right')
  assert.equal(reverseTransition({ ...push, direction: 'up' }).direction, 'down')
  const back = evaluateSlideTransition(reverseTransition(push), 0)
  assert.equal(back.incoming.x, -1, 'the earlier slide comes back from the left')
})

test('none cuts at once; progress is clamped and eased', () => {
  const none = evaluateSlideTransition({ type: 'none' }, 0)
  assert.equal(none.incoming.opacity, 1)
  assert.equal(transitionProgress(push, -50), 0)
  assert.equal(transitionProgress(push, 5000), 1)
  assert.ok(transitionProgress({ ...push, easing: 'ease-in-out' }, 250) < 0.25)
})

test('without a choice, linked slides use Smart move and the rest Push', () => {
  const a: Slide = {
    ...rendererFixture.slides[0]!,
    root: rendererFixture.slides[0]!.root.map((n) => ({ ...n, continuityId: n.id })),
  }
  const linked: Slide = { ...a, id: 'b' }
  const plain: Slide = { ...rendererFixture.slides[0]!, id: 'c' }
  assert.equal(slidesShareLinks(a, linked), true)
  assert.equal(slidesShareLinks(a, plain), false)
  assert.equal(resolveSlideTransition(a, linked, null).type, 'smart-move')
  assert.equal(resolveSlideTransition(a, plain, undefined).type, 'push')
  assert.equal(
    resolveSlideTransition(a, linked, { type: 'fade' }).type,
    'fade',
    'an explicit choice wins',
  )
})
