import assert from 'node:assert/strict'
import test from 'node:test'
import { applyAnimationPreset, rendererFixture, type Slide } from '@kofa/engine'
import {
  CLICK_GAP_MS,
  formatSeconds,
  previewFrame,
  slideTimeline,
} from '../../../src/lib/motion/timeline.ts'

const base: Slide = { ...rendererFixture.slides[0]!, timeline: { tracks: [] } }

test('a slide without animations has an empty timeline', () => {
  const timeline = slideTimeline(base)
  assert.deepEqual(timeline.rows, [])
  assert.equal(timeline.schedule.end, 0)
})

test('rows follow the order animations start, with clicks and exits marked', () => {
  let slide = applyAnimationPreset(base, 'headline', 'fade-in', { start: 'on-enter' })
  slide = applyAnimationPreset(slide, 'orb', 'slide-up', { start: 'on-click' })
  slide = applyAnimationPreset(slide, 'orb', 'fade-out')
  const { rows, markers, schedule } = slideTimeline(slide)

  assert.deepEqual(
    rows.map((row) => row.nodeId),
    ['headline', 'orb'],
  )
  const [headline, orb] = rows
  assert.equal(headline!.bars[0]!.phase, 'enter')
  assert.equal(headline!.bars[0]!.start, 0)
  // The click fires a short gap after the headline finishes.
  assert.equal(schedule.clickTimes[0], headline!.bars[0]!.end + CLICK_GAP_MS)
  assert.equal(orb!.bars[0]!.start, schedule.clickTimes[0])
  // Exits start after the last enter step.
  const exit = orb!.bars.find((bar) => bar.phase === 'exit')!
  assert.equal(exit.start, schedule.exitStart)
  assert.equal(exit.end, schedule.end)
  assert.deepEqual(
    markers.map((marker) => marker.label),
    ['Click 1', 'Exits'],
  )
})

test('the frame at a time poses the slide at that moment', () => {
  const slide = applyAnimationPreset(base, 'headline', 'fade-in', { start: 'on-enter' })
  const { schedule } = slideTimeline(slide)
  const opacity = (time: number) =>
    previewFrame(slide, schedule, time).root.find((node) => node.id === 'headline')!
      .transform.opacity
  assert.ok(opacity(0) < 0.05, 'invisible at the start')
  assert.ok(opacity(schedule.end) > 0.95, 'fully in at the end')
  const middle = opacity(schedule.end / 2)
  assert.ok(middle > 0.05 && middle < 0.95, `part way in the middle (${middle})`)
})

test('times read as seconds', () => {
  assert.deepEqual([0, 400, 1250, 12400].map(formatSeconds), [
    '0.0 s',
    '0.4 s',
    '1.3 s',
    '12 s',
  ])
})
