import { useEffect, useMemo, useState } from 'react'
import { create } from 'zustand'
import { poseSlide, timelineEnd, type AnimationPhase, type Slide } from '@kofa/engine'

/**
 * Plays animations on the editor canvas itself (ADR 0012), instead of in a
 * separate preview stage. The Animate panel asks for a run; the canvas asks
 * `useCanvasPreview` which frame of its slide to draw. Transient UI state only:
 * nothing here touches the document.
 */
type PreviewRun = {
  slideId: string
  /** One element's animation, or the whole slide's when null. */
  nodeId: string | null
  /** For one element: its enter or exit animation. */
  phase: AnimationPhase
  /** Distinguishes runs, so asking again restarts the animation. */
  token: number
}

type AnimationPreviewState = {
  run: PreviewRun | null
  play: (slideId: string, nodeId?: string | null, phase?: AnimationPhase) => void
  stop: () => void
}

let nextToken = 1

export const useAnimationPreview = create<AnimationPreviewState>((set) => ({
  run: null,
  play: (slideId, nodeId = null, phase = 'enter') =>
    set({ run: { slideId, nodeId, phase, token: nextToken++ } }),
  stop: () => set({ run: null }),
}))

/** Pause between automatic clicks, and before the exits, when the whole slide plays. */
const CLICK_GAP_MS = 350
/** How long the last frame holds before the canvas goes back to editing. */
const HOLD_MS = 400

/**
 * The slide to preview. For one element, its enter or exit tracks become
 * enter tracks that start when the slide appears, so the animation plays at
 * once whatever its trigger.
 */
export function previewSlide(
  slide: Slide,
  nodeId: string | null,
  phase: AnimationPhase = 'enter',
): Slide {
  if (!nodeId) return slide
  return {
    ...slide,
    timeline: {
      ...slide.timeline,
      tracks: slide.timeline.tracks
        .filter(
          (track) =>
            track.targetNodeId === nodeId && (track.phase ?? 'enter') === phase,
        )
        .map(({ phase: _phase, ...track }) => ({
          ...track,
          trigger: { type: 'on-enter' as const },
        })),
    },
  }
}

/**
 * Clicks through every enter step automatically, one after another, then
 * plays the exits after a short pause, as Present will.
 */
export function previewSchedule(slide: Slide) {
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
  schedule: ReturnType<typeof previewSchedule>,
  time: number,
): Slide {
  if (time < schedule.exitStart || schedule.end === schedule.enterEnd) {
    return poseSlide(slide, Math.min(time, schedule.enterEnd), {
      clickTimes: schedule.clickTimes,
    })
  }
  return poseSlide(slide, time - schedule.exitStart, { clickTimes: [] }, 'exit')
}

/**
 * The posed slide to draw while a preview runs on `slide`, or null when the
 * canvas should draw the slide as authored. Under reduced motion it returns
 * null at once: the authored slide is already the end state.
 */
export function useCanvasPreview(slide: Slide): Slide | null {
  const run = useAnimationPreview((state) => state.run)
  const stop = useAnimationPreview((state) => state.stop)
  const active = run && run.slideId === slide.id ? run : null
  const target = useMemo(
    () => (active ? previewSlide(slide, active.nodeId, active.phase) : null),
    [slide, active],
  )
  const schedule = useMemo(() => (target ? previewSchedule(target) : null), [target])
  const [time, setTime] = useState<number | null>(null)

  useEffect(() => {
    if (!active || !schedule) {
      setTime(null)
      return
    }
    if (
      schedule.end <= 0 ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      stop()
      return
    }
    let frame = 0
    const started = performance.now()
    const tick = (now: number) => {
      const elapsed = now - started
      if (elapsed > schedule.end + HOLD_MS) {
        setTime(null)
        stop()
        return
      }
      setTime(Math.min(elapsed, schedule.end))
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
    // Keyed on the token alone: a new run restarts the clock, while edits to
    // the slide during a run keep it going.
  }, [active?.token])

  // Leaving the slide or switching away ends the run.
  useEffect(() => {
    if (run && run.slideId !== slide.id) stop()
  }, [run, slide.id, stop])

  if (!target || !schedule || time === null) return null
  return previewFrame(target, schedule, time)
}
