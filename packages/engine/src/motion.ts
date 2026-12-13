export type AnimatableProperty = 'x' | 'y' | 'rotation' | 'opacity' | 'scale'
export type AnimationPhase = 'enter' | 'exit'
export type Easing = 'linear' | 'ease-in' | 'ease-out' | 'ease-in-out'
export type AnimationTrigger =
  | { type: 'on-enter' }
  | { type: 'on-click'; sequence: number }
  | { type: 'with-previous' }
  | { type: 'after-previous' }
export type Keyframe = { offset: number; value: number }
export type AnimationTrack = {
  id: string
  targetNodeId: string
  property: AnimatableProperty
  phase?: AnimationPhase
  durationMs: number
  delayMs: number
  easing: Easing
  trigger: AnimationTrigger
  keyframes: Keyframe[]
}
export type AnimationTimeline = { tracks: AnimationTrack[] }
export type TimelineSchedule = { clickTimes: number[] }
export type AnimationSample = {
  trackId: string
  targetNodeId: string
  property: AnimatableProperty
  value: number
}

export function evaluateAnimationTrack(
  track: AnimationTrack,
  timeMs: number,
): number | undefined {
  if (!isValidAnimationTrack(track) || !Number.isFinite(timeMs)) return undefined

  const first = track.keyframes[0]!
  const last = track.keyframes.at(-1)!
  const elapsed = Math.max(0, timeMs - track.delayMs)
  const progress = Math.min(elapsed / track.durationMs, 1)
  const offset = first.offset + progress * (last.offset - first.offset)

  if (offset <= first.offset) return first.value
  if (offset >= last.offset) return last.value

  const index = track.keyframes.findIndex((keyframe, keyframeIndex) => {
    const next = track.keyframes[keyframeIndex + 1]
    return next !== undefined && offset <= next.offset
  })
  const start = track.keyframes[index]!
  const end = track.keyframes[index + 1]!
  const intervalProgress = (offset - start.offset) / (end.offset - start.offset)
  const eased = applyEasing(intervalProgress, track.easing)

  return start.value + (end.value - start.value) * eased
}

export function evaluateTimelineAt(
  timeline: AnimationTimeline,
  timeMs: number,
  schedule: TimelineSchedule = { clickTimes: [] },
  phase: AnimationPhase = 'enter',
): AnimationSample[] {
  if (!Number.isFinite(timeMs)) return []

  const startTimes = resolveTimelineStartTimes(timeline, schedule, phase)

  return timeline.tracks.flatMap((track) => {
    if ((track.phase ?? 'enter') !== phase) return []
    const startTime = startTimes[track.id]
    if (startTime === undefined) return []

    const value = evaluateAnimationTrack(track, timeMs - startTime)
    return value === undefined
      ? []
      : [
          {
            trackId: track.id,
            targetNodeId: track.targetNodeId,
            property: track.property,
            value,
          },
        ]
  })
}

export function resolveTimelineStartTimes(
  timeline: AnimationTimeline,
  schedule: TimelineSchedule,
  phase: AnimationPhase = 'enter',
): Record<string, number> {
  const startTimes: Record<string, number> = {}
  let previousTrack: AnimationTrack | undefined

  timeline.tracks.forEach((track) => {
    if ((track.phase ?? 'enter') !== phase || !isValidAnimationTrack(track)) return

    if (track.trigger.type === 'on-enter') {
      startTimes[track.id] = 0
      previousTrack = track
      return
    }

    if (track.trigger.type === 'on-click') {
      const clickTime = schedule.clickTimes[track.trigger.sequence - 1]
      if (Number.isFinite(clickTime) && clickTime >= 0) startTimes[track.id] = clickTime
      previousTrack = track
      return
    }

    if (!previousTrack) {
      startTimes[track.id] = 0
      previousTrack = track
      return
    }

    const previousStart = startTimes[previousTrack.id]
    if (previousStart === undefined) {
      previousTrack = track
      return
    }

    startTimes[track.id] =
      track.trigger.type === 'with-previous'
        ? previousStart
        : previousStart + previousTrack.delayMs + previousTrack.durationMs
    previousTrack = track
  })

  return startTimes
}

function isValidAnimationTrack(track: AnimationTrack): boolean {
  return (
    track.id.length > 0 &&
    track.targetNodeId.length > 0 &&
    (track.phase === undefined || track.phase === 'enter' || track.phase === 'exit') &&
    isValidTrigger(track.trigger) &&
    (track.phase !== 'exit' ||
      track.trigger.type === 'with-previous' ||
      track.trigger.type === 'after-previous') &&
    Number.isFinite(track.durationMs) &&
    track.durationMs > 0 &&
    Number.isFinite(track.delayMs) &&
    track.delayMs >= 0 &&
    ['linear', 'ease-in', 'ease-out', 'ease-in-out'].includes(track.easing) &&
    track.keyframes.length >= 2 &&
    track.keyframes.every(
      (keyframe, index) =>
        Number.isFinite(keyframe.offset) &&
        keyframe.offset >= 0 &&
        keyframe.offset <= 1 &&
        Number.isFinite(keyframe.value) &&
        (index === 0 || keyframe.offset > track.keyframes[index - 1]!.offset),
    )
  )
}

function isValidTrigger(trigger: AnimationTrigger): boolean {
  if (typeof trigger !== 'object' || trigger === null) return false
  return (
    trigger.type === 'on-enter' ||
    trigger.type === 'with-previous' ||
    trigger.type === 'after-previous' ||
    (trigger.type === 'on-click' &&
      Number.isInteger(trigger.sequence) &&
      trigger.sequence > 0)
  )
}

function applyEasing(progress: number, easing: Easing): number {
  switch (easing) {
    case 'ease-in':
      return progress * progress
    case 'ease-out':
      return 1 - (1 - progress) ** 2
    case 'ease-in-out':
      return progress * progress * (3 - 2 * progress)
    default:
      return progress
  }
}
