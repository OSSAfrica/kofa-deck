import assert from 'node:assert/strict'
import test from 'node:test'
import type { Slide } from '../src/index.ts'
import { rendererFixture } from '../src/index.ts'
import {
  INSTANT_MS,
  animationOrder,
  animationPresetOf,
  applyAnimationPreset,
  moveAnimation,
  resequenceClicks,
  setAnimationStart,
} from '../src/animation-presets.ts'
import { clickStepCount, poseSlide, timelineEnd } from '../src/scene-graph.ts'

const base: Slide = { ...rendererFixture.slides[0]!, timeline: { tracks: [] } }
const clicks = (slide: Slide) =>
  slide.timeline.tracks.map(
    (t) =>
      `${t.targetNodeId}:${t.property}:${t.trigger.type === 'on-click' ? `click${t.trigger.sequence}` : t.trigger.type}`,
  )

test('a preset writes its tracks and reads back as the same card', () => {
  const slide = applyAnimationPreset(base, 'headline', 'slide-up', {
    speed: 'fast',
    start: 'on-enter',
  })
  assert.deepEqual(clicks(slide), [
    'headline:opacity:on-enter',
    'headline:y:with-previous',
  ])
  assert.deepEqual(animationPresetOf(slide, 'headline'), {
    preset: 'slide-up',
    speed: 'fast',
    start: 'on-enter',
  })
  assert.equal(animationPresetOf(slide, 'orb'), null)
})

test('presets animate as described when posed', () => {
  const slide = applyAnimationPreset(base, 'headline', 'slide-up', {
    speed: 'normal',
    start: 'on-enter',
  })
  const headline = (s: Slide) => s.root.find((n) => n.id === 'headline')!.transform
  const authored = headline(base)
  assert.deepEqual(
    [headline(poseSlide(slide, 0)).y, headline(poseSlide(slide, 0)).opacity],
    [authored.y + 80, 0],
  )
  assert.deepEqual(
    [headline(poseSlide(slide, 600)).y, headline(poseSlide(slide, 600)).opacity],
    [authored.y, 1],
  )
})

test('applying again replaces the animation in place and keeps the order', () => {
  let slide = applyAnimationPreset(base, 'headline', 'fade-in')
  slide = applyAnimationPreset(slide, 'orb', 'slide-left')
  slide = applyAnimationPreset(slide, 'headline', 'slide-right', { speed: 'slow' })
  assert.deepEqual(
    animationOrder(slide).map((entry) => entry.nodeId),
    ['headline', 'orb'],
  )
  assert.deepEqual(animationPresetOf(slide, 'headline'), {
    preset: 'slide-right',
    speed: 'slow',
    start: 'on-click',
  })
  assert.deepEqual(clicks(slide), [
    'headline:opacity:click1',
    'headline:x:with-previous',
    'orb:opacity:click2',
    'orb:x:with-previous',
  ])
})

test('removing an animation renumbers the remaining click steps', () => {
  let slide = applyAnimationPreset(base, 'headline', 'fade-in')
  slide = applyAnimationPreset(slide, 'orb', 'fade-in')
  slide = applyAnimationPreset(slide, 'headline', null)
  assert.deepEqual(clicks(slide), ['orb:opacity:click1'])
})

test('changing the start keeps the preset', () => {
  let slide = applyAnimationPreset(base, 'headline', 'slide-down', {
    start: 'on-click',
  })
  slide = setAnimationStart(slide, 'headline', 'after-previous')
  assert.deepEqual(animationPresetOf(slide, 'headline'), {
    preset: 'slide-down',
    speed: 'normal',
    start: 'after-previous',
  })
  assert.equal(
    setAnimationStart(base, 'headline', 'on-click'),
    base,
    'no animation, no change',
  )
})

test('tracks edited in Advanced read back as custom', () => {
  const slide = applyAnimationPreset(base, 'headline', 'fade-in')
  const edited = {
    ...slide,
    timeline: {
      tracks: slide.timeline.tracks.map((t) => ({ ...t, durationMs: 1234 })),
    },
  }
  assert.deepEqual(animationPresetOf(edited, 'headline'), {
    preset: 'custom',
    start: 'on-click',
  })
  const reshaped = {
    ...slide,
    timeline: {
      tracks: slide.timeline.tracks.map((t) => ({
        ...t,
        keyframes: [
          { offset: 0, value: 0.2 },
          { offset: 1, value: 1 },
        ],
      })),
    },
  }
  assert.equal(animationPresetOf(reshaped, 'headline')?.preset, 'custom')
})

test('moving an animation in the Order list moves its whole block and click steps follow', () => {
  let slide = applyAnimationPreset(base, 'headline', 'slide-up')
  slide = applyAnimationPreset(slide, 'orb', 'fade-in')
  slide = applyAnimationPreset(slide, 'eyebrow', 'slide-left', {
    start: 'with-previous',
  })
  slide = moveAnimation(slide, 'eyebrow', 0)
  assert.deepEqual(
    animationOrder(slide).map((entry) => entry.nodeId),
    ['eyebrow', 'headline', 'orb'],
  )
  assert.deepEqual(clicks(slide), [
    'eyebrow:opacity:with-previous',
    'eyebrow:x:with-previous',
    'headline:opacity:click1',
    'headline:y:with-previous',
    'orb:opacity:click2',
  ])
  assert.equal(moveAnimation(slide, 'missing', 0), slide)
})

test('resequenceClicks leaves an already ordered slide untouched', () => {
  const slide = applyAnimationPreset(base, 'headline', 'fade-in')
  assert.equal(resequenceClicks(slide), slide)
})

test('Grow and Shrink start near full size, fade in and settle at the authored size', () => {
  for (const [preset, from] of [
    ['grow', 0.85],
    ['shrink', 1.15],
  ] as const) {
    const slide = applyAnimationPreset(base, 'orb', preset, { start: 'on-enter' })
    assert.deepEqual(animationPresetOf(slide, 'orb'), {
      preset,
      speed: 'normal',
      start: 'on-enter',
    })
    const orbAt = (time: number) =>
      poseSlide(slide, time).root.find((node) => node.id === 'orb')!.transform
    assert.equal(orbAt(0).scale, from)
    assert.equal(orbAt(0).opacity, 0)
    assert.equal(orbAt(5000).scale, 1)
    assert.equal(orbAt(5000).opacity, 1)
  }
})

// ---------------------------------------------------------------------------
// Exit animations and Instant (ADR 0011)

const orbOf = (slide: Slide, time: number, phase: 'enter' | 'exit' = 'enter') =>
  poseSlide(slide, time, { clickTimes: [] }, phase).root.find(
    (node) => node.id === 'orb',
  )!.transform

test('an exit preset writes exit tracks that never wait for a click', () => {
  const slide = applyAnimationPreset(base, 'orb', 'slide-out-right', {
    start: 'on-click',
  })
  assert.ok(slide.timeline.tracks.every((track) => track.phase === 'exit'))
  assert.equal(slide.timeline.tracks[0]!.trigger.type, 'after-previous')
  assert.equal(clickStepCount(slide), 0)
  assert.deepEqual(animationPresetOf(slide, 'orb', 'exit'), {
    preset: 'slide-out-right',
    speed: 'normal',
    start: 'after-previous',
  })
  assert.equal(animationPresetOf(slide, 'orb'), null, 'no enter animation')
  // Leaves to the right while fading out, from where it is.
  const authored = base.root.find((node) => node.id === 'orb')!.transform
  assert.equal(orbOf(slide, 0, 'exit').x, authored.x)
  assert.equal(orbOf(slide, 0, 'exit').opacity, 1)
  assert.ok(orbOf(slide, 5000, 'exit').x > authored.x)
  assert.equal(orbOf(slide, 5000, 'exit').opacity, 0)
})

test('an element can have both an enter and an exit; each is set and removed alone', () => {
  let slide = applyAnimationPreset(base, 'orb', 'grow', { start: 'on-click' })
  slide = applyAnimationPreset(slide, 'orb', 'shrink-out')
  assert.equal(animationPresetOf(slide, 'orb')?.preset, 'grow')
  assert.equal(animationPresetOf(slide, 'orb', 'exit')?.preset, 'shrink-out')
  assert.equal(new Set(slide.timeline.tracks.map((track) => track.id)).size, 4)
  const enterOnly = applyAnimationPreset(slide, 'orb', null, { phase: 'exit' })
  assert.equal(animationPresetOf(enterOnly, 'orb')?.preset, 'grow')
  assert.equal(animationPresetOf(enterOnly, 'orb', 'exit'), null)
  // Shrink out never shrinks to nothing.
  assert.equal(orbOf(slide, 5000, 'exit').scale, 0.85)
})

test('the order lists enter animations, then exits, and each moves within its phase', () => {
  let slide = applyAnimationPreset(base, 'orb', 'fade-out')
  slide = applyAnimationPreset(slide, 'headline', 'fade-in', { start: 'on-click' })
  slide = applyAnimationPreset(slide, 'panel', 'slide-out-up')
  slide = applyAnimationPreset(slide, 'eyebrow', 'slide-up', { start: 'on-click' })
  const order = (value: Slide) =>
    animationOrder(value).map((entry) => `${entry.phase}:${entry.nodeId}`)
  assert.deepEqual(order(slide), [
    'enter:headline',
    'enter:eyebrow',
    'exit:orb',
    'exit:panel',
  ])
  slide = moveAnimation(slide, 'panel', 0, 'exit')
  slide = moveAnimation(slide, 'eyebrow', 0)
  assert.deepEqual(order(slide), [
    'enter:eyebrow',
    'enter:headline',
    'exit:panel',
    'exit:orb',
  ])
  assert.equal(clickStepCount(slide), 2)
})

test('exits run one after another from the start of the exit phase', () => {
  let slide = applyAnimationPreset(base, 'orb', 'fade-out', { speed: 'fast' })
  slide = applyAnimationPreset(slide, 'panel', 'fade-out', { speed: 'fast' })
  assert.equal(timelineEnd(slide, { clickTimes: [] }, 'exit'), 700)
})

test('Instant appears or disappears at once, whatever the speed', () => {
  const enter = applyAnimationPreset(base, 'orb', 'instant', {
    speed: 'slow',
    start: 'on-enter',
  })
  assert.equal(enter.timeline.tracks[0]!.durationMs, INSTANT_MS)
  assert.equal(animationPresetOf(enter, 'orb')?.preset, 'instant')
  assert.equal(orbOf(enter, 0).opacity, 0)
  assert.equal(orbOf(enter, INSTANT_MS).opacity, 1)
  const exit = applyAnimationPreset(base, 'orb', 'instant-out')
  assert.equal(animationPresetOf(exit, 'orb', 'exit')?.preset, 'instant-out')
  assert.equal(orbOf(exit, INSTANT_MS, 'exit').opacity, 0)
})
