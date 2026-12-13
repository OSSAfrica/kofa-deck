import assert from 'node:assert/strict'
import test from 'node:test'
import type { Slide } from './index.ts'
import { rendererFixture } from './index.ts'
import {
  animationOrder,
  animationPresetOf,
  applyAnimationPreset,
  moveAnimation,
  resequenceClicks,
  setAnimationStart,
} from './animation-presets.ts'
import { poseSlide } from './scene-graph.ts'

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
