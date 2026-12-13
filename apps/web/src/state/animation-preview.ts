import { useEffect, useMemo, useState } from 'react'
import { create } from 'zustand'
import { poseSlide, timelineEnd, type Slide } from '@kofa/engine'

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
  /** Distinguishes runs, so asking again restarts the animation. */
  token: number
}

type AnimationPreviewState = {
  run: PreviewRun | null
  play: (slideId: string, nodeId?: string | null) => void
  stop: () => void
}

let nextToken = 1

export const useAnimationPreview = create<AnimationPreviewState>((set) => ({
  run: null,
  play: (slideId, nodeId = null) =>
    set({ run: { slideId, nodeId, token: nextToken++ } }),
  stop: () => set({ run: null }),
}))

/** Pause between automatic clicks when the whole slide plays. */
const CLICK_GAP_MS = 350
/** How long the last frame holds before the canvas goes back to editing. */
const HOLD_MS = 400

/**
 * The slide to preview: one element's tracks start together when the slide
 * appears, so its animation plays at once whatever its trigger.
 */
export function previewSlide(slide: Slide, nodeId: string | null): Slide {
  if (!nodeId) return slide
  return {
    ...slide,
    timeline: {
      ...slide.timeline,
      tracks: slide.timeline.tracks
        .filter((track) => track.targetNodeId === nodeId)
        .map((track) => ({ ...track, trigger: { type: 'on-enter' as const } })),
    },
  }
}

/** Clicks through every step automatically, one after another. */
export function previewSchedule(slide: Slide) {
  const clickTimes: number[] = []
  const steps = new Set(
    slide.timeline.tracks.flatMap((track) =>
      track.trigger.type === 'on-click' ? [track.trigger.sequence] : [],
    ),
  ).size
  for (let step = 0; step < steps; step += 1) {
    clickTimes.push(timelineEnd(slide, { clickTimes }) + CLICK_GAP_MS)
  }
  return { clickTimes, end: timelineEnd(slide, { clickTimes }) }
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
    () => (active ? previewSlide(slide, active.nodeId) : null),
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
  return poseSlide(target, time, { clickTimes: schedule.clickTimes })
}
