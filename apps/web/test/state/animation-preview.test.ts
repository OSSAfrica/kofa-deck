import assert from 'node:assert/strict'
import test from 'node:test'
import { applyAnimationPreset, rendererFixture, type Slide } from '@kofa/engine'
import {
  previewSchedule,
  previewSlide,
  useAnimationPreview,
} from '../../src/state/animation-preview.ts'

function animated(): Slide {
  let slide: Slide = { ...rendererFixture.slides[0]!, timeline: { tracks: [] } }
  const [first, second] = slide.root
  slide = applyAnimationPreset(slide, first!.id, 'fade-in', { start: 'on-click' })
  slide = applyAnimationPreset(slide, second!.id, 'slide-up', { start: 'on-click' })
  return slide
}

test('one element previews alone and starts at once, whatever its trigger', () => {
  const slide = animated()
  const nodeId = slide.root[1]!.id
  const single = previewSlide(slide, nodeId)
  assert.ok(single.timeline.tracks.length > 0)
  assert.ok(single.timeline.tracks.every((track) => track.targetNodeId === nodeId))
  assert.ok(single.timeline.tracks.every((track) => track.trigger.type === 'on-enter'))
  assert.equal(previewSchedule(single).clickTimes.length, 0)
  assert.equal(previewSlide(slide, null), slide)
})

test('the whole slide clicks through every step, one after another', () => {
  const schedule = previewSchedule(animated())
  assert.equal(schedule.clickTimes.length, 2)
  assert.ok(schedule.clickTimes[1]! > schedule.clickTimes[0]!)
  assert.ok(schedule.end > schedule.clickTimes[1]!)
})

test('asking again restarts the run with a new token', () => {
  const { play, stop } = useAnimationPreview.getState()
  play('slide-1', 'title')
  const first = useAnimationPreview.getState().run!
  play('slide-1', 'title')
  assert.notEqual(useAnimationPreview.getState().run!.token, first.token)
  stop()
  assert.equal(useAnimationPreview.getState().run, null)
})
