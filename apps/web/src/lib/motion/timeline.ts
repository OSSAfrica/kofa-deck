import {
  findNode,
  poseSlide,
  resolveTimelineStartTimes,
  timelineEnd,
  type AnimationPhase,
  type Slide,
} from '@kofa/engine'

/**
 * A slide's animations laid out on one timeline, for the canvas preview and
 * the timeline scrubber. Enter steps follow each other, each click firing a
 * short gap after the previous step ends, as Present does; the exits follow
 * the last enter step. Pure: no clock and no DOM.
 */

/** Pause between automatic clicks, and before the exits. */
export const CLICK_GAP_MS = 350

export type PreviewSchedule = {
  clickTimes: number[]
  enterEnd: number
  exitStart: number
  end: number
}

/** Clicks through every enter step automatically, then plays the exits. */
export function previewSchedule(slide: Slide): PreviewSchedule {
  const clickTimes: number[] = []
  const steps = new Set(
    slide.timeline.tracks.flatMap((track) =>
      (track.phase ?? 'enter') === 'enter' && track.trigger.type === 'on-click'
        ? [track.trigger.sequence]
        : [],
    ),
  ).size
  for (let step = 0; step < steps; step += 1) {
    clickTimes.push(timelineEnd(slide, { clickTimes }) + CLICK_GAP_MS)
  }
  const enterEnd = timelineEnd(slide, { clickTimes })
  const exitDuration = timelineEnd(slide, { clickTimes: [] }, 'exit')
  const exitStart = exitDuration > 0 ? enterEnd + CLICK_GAP_MS : enterEnd
  return { clickTimes, enterEnd, exitStart, end: exitStart + exitDuration }
}

/** The frame at `time`: enter animations, then the exits over the settled slide. */
export function previewFrame(
  slide: Slide,
  schedule: PreviewSchedule,
  time: number,
): Slide {
  if (time < schedule.exitStart || schedule.end === schedule.enterEnd) {
    return poseSlide(slide, Math.min(time, schedule.enterEnd), {
      clickTimes: schedule.clickTimes,
    })
  }
  return poseSlide(slide, time - schedule.exitStart, { clickTimes: [] }, 'exit')
}

export type TimelineBar = { phase: AnimationPhase; start: number; end: number }
export type TimelineRow = { nodeId: string; name: string; bars: TimelineBar[] }
export type TimelineMarker = { time: number; label: string }

export type SlideTimeline = {
  schedule: PreviewSchedule
  rows: TimelineRow[]
  markers: TimelineMarker[]
}

/**
 * One row per animated element, in the order its animations first start,
 * with one bar per phase spanning all of that element's tracks.
 */
export function slideTimeline(slide: Slide): SlideTimeline {
  const schedule = previewSchedule(slide)
  const enterStarts = resolveTimelineStartTimes(slide.timeline, {
    clickTimes: schedule.clickTimes,
  })
  const exitStarts = resolveTimelineStartTimes(
    slide.timeline,
    { clickTimes: [] },
    'exit',
  )
  const rows = new Map<string, TimelineRow>()

  for (const track of slide.timeline.tracks) {
    const phase = track.phase ?? 'enter'
    const relative = (phase === 'enter' ? enterStarts : exitStarts)[track.id]
    if (relative === undefined) continue
    const start = (phase === 'exit' ? schedule.exitStart : 0) + relative + track.delayMs
    const end = start + track.durationMs
    const row =
      rows.get(track.targetNodeId) ??
      ({
        nodeId: track.targetNodeId,
        name: findNode(slide.root, track.targetNodeId)?.node.name ?? 'Layer',
        bars: [],
      } satisfies TimelineRow)
    const bar = row.bars.find((item) => item.phase === phase)
    if (bar) {
      bar.start = Math.min(bar.start, start)
      bar.end = Math.max(bar.end, end)
    } else {
      row.bars.push({ phase, start, end })
    }
    rows.set(track.targetNodeId, row)
  }

  const ordered = [...rows.values()]
    .map((row) => ({ ...row, bars: row.bars.sort((a, b) => a.start - b.start) }))
    .sort((a, b) => (a.bars[0]?.start ?? 0) - (b.bars[0]?.start ?? 0))

  const markers: TimelineMarker[] = schedule.clickTimes.map((time, index) => ({
    time,
    label: `Click ${index + 1}`,
  }))
  if (schedule.end > schedule.enterEnd)
    markers.push({ time: schedule.exitStart, label: 'Exits' })

  return { schedule, rows: ordered, markers }
}

/** A friendly time: 0.4 s, 1.2 s, 12 s. */
export function formatSeconds(ms: number) {
  const seconds = Math.max(0, ms) / 1000
  return seconds >= 10 ? `${Math.round(seconds)} s` : `${seconds.toFixed(1)} s`
}
