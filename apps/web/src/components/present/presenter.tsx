import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  clickStepCount,
  evaluateContinuityAt,
  planContinuity,
  poseSlide,
  settledPose,
  timelineEnd,
  evaluateSlideTransition,
  transitionBetween,
  transitionDuration,
  hasResponsiveBehavior,
  resolveResponsiveSlideLayout,
  responsiveModeForWidth,
  type ContinuityPlan,
  type PresentationDocument,
  type SceneNode,
  type Slide,
  type SlidePlacement,
  type SlideTransition,
} from '@kofa/engine'
import {
  ContinuityLayers,
  useCanvasTextLines,
} from '@/components/editor/continuity-frame'
import { collectAssetIds } from '@kofa/persistence'
import { SvgScene } from '@/components/editor/svg-scene'
import { useAssetUrls } from '@/lib/assets/asset-context'
import { SvgFillRect } from '@/lib/fills'
import { Button } from '@/components/ui/button'
import { useResponsiveMeasurement } from '@/lib/responsive/use-responsive-measurement'

const HUD_IDLE_MS = 2200

type Transition =
  | {
      kind: 'continuity'
      to: number
      startedAt: number
      durationMs: number
      plan: ContinuityPlan
    }
  | {
      kind: 'slide'
      to: number
      startedAt: number
      durationMs: number
      transition: SlideTransition
      fromPose: Slide
      toPose: Slide
    }
/**
 * The current slide's timeline clock: when it started, when each click step
 * fired, and when its exit animations started, once they have (ADR 0011).
 */
type Timeline = { startedAt: number; clickTimes: number[]; exitStartedAt?: number }

/** How long a slide's exit animations take; 0 when it has none. */
const exitDuration = (slide: Slide) => timelineEnd(slide, { clickTimes: [] }, 'exit')

/** Keep charts out of static transition snapshots; they reveal after arrival. */
function withoutChartNodes(nodes: readonly SceneNode[]): SceneNode[] {
  return nodes.reduce<SceneNode[]>((result, node) => {
    if (node.type === 'chart') return result
    if (node.type === 'group') {
      result.push({ ...node, children: withoutChartNodes(node.children) })
    } else {
      result.push(node)
    }
    return result
  }, [])
}

function withoutCharts(slide: Slide): Slide {
  return { ...slide, root: withoutChartNodes(slide.root) }
}

function nodeTransforms(nodes: readonly SceneNode[]) {
  const transforms = new Map<string, SceneNode['transform']>()
  const visit = (items: readonly SceneNode[]) => {
    for (const node of items) {
      transforms.set(node.id, node.transform)
      if (node.type === 'group') visit(node.children)
    }
  }
  visit(nodes)
  return transforms
}

/** The slide after its entrances have settled and its exits have finished. */
function exitedPose(slide: Slide): Slide {
  return poseSlide(settledPose(slide), exitDuration(slide), { clickTimes: [] }, 'exit')
}

/**
 * Full-viewport presentation of a deck (IDEA.MD's Stage mode).
 *
 * Playback follows ADR 0009. Each slide's timeline starts when the slide
 * settles; forward input (→, Space, click) fires the next click step. Once
 * every step has fired, forward input plays the slide's exit animations
 * (ADR 0011) and then moves on; forward input during an exit skips to the
 * move. Backward, Home and End jump directly, without exits. Between slides a continuity transition (ADR 0005) runs from the
 * outgoing slide's settled pose to the incoming slide's time-zero pose, so
 * nothing pops when the transition ends and the timeline begins. Forward
 * input during a transition finishes it, then applies to the new slide.
 * Reduced motion applies each step at once. One rAF clock drives everything
 * and stops whenever nothing is moving.
 */
export function Presenter({
  document: deck,
  initialSlide,
  onSlideChange,
  onExit,
}: {
  document: PresentationDocument
  initialSlide: number
  onSlideChange?: (index: number) => void
  onExit: () => void
}) {
  const slides = deck.slides
  const clamp = useCallback(
    (index: number) => Math.min(Math.max(index, 0), slides.length - 1),
    [slides.length],
  )
  const [index, setIndexState] = useState(() => clamp(initialSlide))
  const [transition, setTransitionState] = useState<Transition | null>(null)
  const [timeline, setTimelineState] = useState<Timeline>({
    startedAt: 0,
    clickTimes: [],
  })
  const [now, setNow] = useState(0)
  const [reduceMotion, setReduceMotion] = useState(false)
  const [hudVisible, setHudVisible] = useState(true)
  const [viewportWidth, setViewportWidth] = useState(960)
  const [viewportHeight, setViewportHeight] = useState(540)
  const viewportWidthRef = useRef(960)
  const measurement = useResponsiveMeasurement()
  const presentRoot = useRef<HTMLElement>(null)
  const textLines = useCanvasTextLines()
  const assetUrls = useAssetUrls()

  useEffect(() => {
    const updateWidth = () => {
      const width = Math.max(320, Math.min(7680, window.innerWidth))
      viewportWidthRef.current = width
      setViewportWidth(width)
      setViewportHeight(window.innerHeight)
    }
    updateWidth()
    window.addEventListener('resize', updateWidth)
    return () => window.removeEventListener('resize', updateWidth)
  }, [])

  // Decode the pictures on this slide and its neighbours ahead of time, so
  // none pops in during a transition (ADR 0014).
  useEffect(() => {
    if (!assetUrls) return
    const nearby = [index - 1, index, index + 1].flatMap((at) =>
      slides[at] ? [slides[at]!] : [],
    )
    const neighbourhood = { ...deck, slides: nearby }
    void assetUrls.preload(collectAssetIds(neighbourhood))
  }, [assetUrls, deck.id, index, slides])

  // Refs mirror state so input handlers and the clock always see the latest values.
  const live = useRef({ index, transition, timeline, reduceMotion })
  const setIndex = (value: number) => {
    live.current.index = value
    setIndexState(value)
  }
  const setTransition = (value: Transition | null) => {
    live.current.transition = value
    setTransitionState(value)
  }
  const setTimeline = (value: Timeline) => {
    live.current.timeline = value
    setTimelineState(value)
  }
  const frameRequest = useRef<number | null>(null)
  const hudTimer = useRef<number | null>(null)
  /** Moves on once an exit finishes; set below, once `go` exists. */
  const afterExit = useRef<() => void>(() => {})

  /** True while a transition or the current slide's timeline still has frames to draw. */
  const isMoving = useCallback(
    (time: number) => {
      const {
        transition: current,
        timeline: clock,
        index: position,
        reduceMotion: reduced,
      } = live.current
      if (current) return true
      if (reduced) return false
      if (clock.exitStartedAt !== undefined) return true
      return (
        time - clock.startedAt <
        timelineEnd(slides[position]!, { clickTimes: clock.clickTimes })
      )
    },
    [slides],
  )

  const runClock = useCallback(() => {
    if (frameRequest.current !== null) return
    const tick = (time: number) => {
      const current = live.current.transition
      if (current && time - current.startedAt >= current.durationMs) {
        setTransition(null)
        setIndex(current.to)
        setTimeline({ startedAt: time, clickTimes: [] })
      }
      const clock = live.current.timeline
      if (
        !live.current.transition &&
        clock.exitStartedAt !== undefined &&
        time - clock.exitStartedAt >= exitDuration(slides[live.current.index]!)
      ) {
        afterExit.current()
      }
      setNow(time)
      frameRequest.current = isMoving(time) ? requestAnimationFrame(tick) : null
    }
    frameRequest.current = requestAnimationFrame(tick)
  }, [isMoving, slides])

  /** Ends any running transition at once; returns the slide now showing. */
  const finishTransition = useCallback(() => {
    const current = live.current.transition
    if (!current) return live.current.index
    const time = performance.now()
    setTransition(null)
    setIndex(current.to)
    setTimeline({ startedAt: time, clickTimes: [] })
    setNow(time)
    return current.to
  }, [])

  const go = useCallback(
    (target: number, { exited = false }: { exited?: boolean } = {}) => {
      const from = finishTransition()
      const to = clamp(target)
      if (to === from) return
      onSlideChange?.(to)
      const time = performance.now()
      setNow(time)
      // Slides reflowed for a narrow screen scroll and have no fixed frame to
      // transition between; slides shown as authored transition as usual.
      const width = viewportWidthRef.current
      if (
        responsiveModeForWidth(slides[from]!, width) === 'flow' ||
        responsiveModeForWidth(slides[to]!, width) === 'flow'
      ) {
        setIndex(to)
        setTimeline({ startedAt: time, clickTimes: [] })
        return
      }
      if (live.current.reduceMotion) {
        setIndex(to)
        setTimeline({ startedAt: time, clickTimes: [] })
        return
      }
      // How the next slide enters (its own choice, the deck default, or
      // automatic); going back retraces the current slide's entrance (ADR 0011).
      const chosen = transitionBetween(
        deck,
        slides[from]!,
        slides[to]!,
        to > from ? 'forward' : 'back',
      )
      const durationMs = transitionDuration(chosen)
      if (chosen.type === 'none' || durationMs === 0) {
        setIndex(to)
        setTimeline({ startedAt: time, clickTimes: [] })
        return
      }
      // Leaving after its exits, the slide starts from where they left it.
      // Elements hidden at this screen size stay hidden during the transition.
      const shown = (slide: Slide) =>
        hasResponsiveBehavior(slide)
          ? {
              ...slide,
              root: resolveResponsiveSlideLayout(slide, width, { format: deck.format })
                .root,
            }
          : slide
      const fromPose = exited
        ? exitedPose(shown(slides[from]!))
        : settledPose(shown(slides[from]!))
      const toPose = poseSlide(shown(slides[to]!), 0)
      if (chosen.type === 'smart-move') {
        const plan = planContinuity(fromPose, toPose, {
          durationMs,
          easing: chosen.easing ?? 'ease-in-out',
          textLines,
          // ADR 0021: Smart move matches automatically unless set to manual.
          match: chosen.match ?? 'auto',
        })
        setTransition({ kind: 'continuity', to, plan, startedAt: time, durationMs })
      } else {
        setTransition({
          kind: 'slide',
          to,
          startedAt: time,
          durationMs,
          transition: chosen,
          fromPose,
          toPose,
        })
      }
      runClock()
    },
    [clamp, deck, finishTransition, onSlideChange, runClock, slides, textLines],
  )

  afterExit.current = () => go(live.current.index + 1, { exited: true })

  const forward = useCallback(() => {
    const position = finishTransition()
    const clock = live.current.timeline
    // Forward during an exit finishes it at once and moves on.
    if (clock.exitStartedAt !== undefined) {
      go(position + 1, { exited: true })
      return
    }
    if (clock.clickTimes.length < clickStepCount(slides[position]!)) {
      const time = performance.now()
      setTimeline({
        ...clock,
        clickTimes: [...clock.clickTimes, time - clock.startedAt],
      })
      setNow(time)
      runClock()
      return
    }
    const hasNext = position < slides.length - 1
    if (hasNext && exitDuration(slides[position]!) > 0 && !live.current.reduceMotion) {
      const time = performance.now()
      setTimeline({ ...clock, exitStartedAt: time })
      setNow(time)
      runClock()
      return
    }
    go(position + 1, { exited: true })
  }, [finishTransition, go, runClock, slides])

  const showHud = useCallback(() => {
    setHudVisible(true)
    if (hudTimer.current !== null) window.clearTimeout(hudTimer.current)
    hudTimer.current = window.setTimeout(() => setHudVisible(false), HUD_IDLE_MS)
  }, [])

  // Start the first slide's timeline once mounted (clock values are browser-only).
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    const applyPreference = () => {
      live.current.reduceMotion = query.matches
      setReduceMotion(query.matches)
    }
    applyPreference()
    query.addEventListener('change', applyPreference)
    const time = performance.now()
    setTimeline({ startedAt: time, clickTimes: [] })
    setNow(time)
    runClock()
    showHud()
    return () => {
      query.removeEventListener('change', applyPreference)
      if (hudTimer.current !== null) window.clearTimeout(hudTimer.current)
      if (frameRequest.current !== null) cancelAnimationFrame(frameRequest.current)
      frameRequest.current = null
    }
    // Mount only: the clock reads everything else through refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return
      const position = live.current.transition?.to ?? live.current.index
      switch (event.key) {
        case 'ArrowRight':
        case 'ArrowDown':
        case 'PageDown':
        case ' ':
        case 'Enter':
          event.preventDefault()
          forward()
          break
        case 'ArrowLeft':
        case 'ArrowUp':
        case 'PageUp':
        case 'Backspace':
          event.preventDefault()
          go(position - 1)
          break
        case 'Home':
          event.preventDefault()
          go(0)
          break
        case 'End':
          event.preventDefault()
          go(slides.length - 1)
          break
        case 'Escape':
          if (!window.document.fullscreenElement) onExit()
          break
        case 'f':
        case 'F':
          if (window.document.fullscreenElement) void window.document.exitFullscreen()
          else
            void window.document.documentElement.requestFullscreen?.().catch(() => {})
          break
        default:
          return
      }
      showHud()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [forward, go, onExit, showHud, slides.length])

  const slide = slides[index]!
  const responsiveViewport = useMemo(
    () =>
      hasResponsiveBehavior(slide)
        ? resolveResponsiveSlideLayout(slide, viewportWidth, {
            format: deck.format,
            ...measurement,
          })
        : null,
    [deck.format, measurement, slide, viewportWidth],
  )
  const renderSlide = useMemo(() => {
    if (!responsiveViewport) return slide
    if (responsiveViewport.mode === 'authored')
      return { ...slide, root: responsiveViewport.root }
    const original = nodeTransforms(slide.root)
    const resolved = nodeTransforms(responsiveViewport.root)
    return {
      ...slide,
      root: responsiveViewport.root,
      timeline: {
        ...slide.timeline,
        tracks: slide.timeline.tracks.map((track) => {
          if (track.property !== 'x' && track.property !== 'y') return track
          const before = original.get(track.targetNodeId)
          const after = resolved.get(track.targetNodeId)
          if (!before || !after) return track
          const offset = after[track.property] - before[track.property]
          return {
            ...track,
            keyframes: track.keyframes.map((keyframe) => ({
              ...keyframe,
              value: keyframe.value + offset,
            })),
          }
        }),
      },
    }
  }, [responsiveViewport, slide])
  useEffect(() => {
    presentRoot.current?.scrollTo({ top: 0, behavior: 'instant' })
  }, [index])
  const schedule = useMemo(
    () => ({ clickTimes: timeline.clickTimes }),
    [timeline.clickTimes],
  )
  const frame = useMemo(
    () =>
      transition?.kind === 'continuity'
        ? evaluateContinuityAt(transition.plan, now - transition.startedAt)
        : null,
    [now, transition],
  )
  const continuityFrame = useMemo(
    () =>
      frame
        ? { ...frame, layers: frame.layers.filter(({ node }) => node.type !== 'chart') }
        : null,
    [frame],
  )
  const incomingSlide = useMemo(
    () => (transition?.kind === 'slide' ? withoutCharts(transition.toPose) : null),
    [transition],
  )
  const slideFrame = useMemo(
    () =>
      transition?.kind === 'slide'
        ? evaluateSlideTransition(transition.transition, now - transition.startedAt)
        : null,
    [now, transition],
  )
  const posed = useMemo(() => {
    if (transition) return null
    if (timeline.exitStartedAt !== undefined) {
      return poseSlide(
        settledPose(renderSlide),
        now - timeline.exitStartedAt,
        { clickTimes: [] },
        'exit',
      )
    }
    const time = reduceMotion ? timelineEnd(slide, schedule) : now - timeline.startedAt
    return poseSlide(renderSlide, time, schedule)
  }, [
    now,
    reduceMotion,
    renderSlide,
    schedule,
    slide,
    timeline.exitStartedAt,
    timeline.startedAt,
    transition,
  ])

  const responsive = responsiveViewport?.mode === 'flow'
  const width = responsive ? responsiveViewport.width : deck.format.width
  // A reflowed slide fills at least the screen, so its background reaches the bottom.
  const height = responsive
    ? Math.max(320, viewportHeight, responsiveViewport.height)
    : deck.format.height
  const position = transition?.to ?? index
  const steps = clickStepCount(slides[position]!)
  const stepsFired = transition ? 0 : timeline.clickTimes.length

  return (
    <main
      ref={presentRoot}
      className={`fixed inset-0 select-none bg-[#141412] ${responsive ? 'overflow-y-auto' : 'overflow-hidden'}`}
      style={{ cursor: hudVisible ? 'default' : 'none' }}
      onMouseMove={showHud}
      onClick={responsive ? undefined : forward}
      aria-roledescription="presentation"
    >
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className={
          responsive
            ? 'block h-auto min-h-dvh w-full'
            : 'absolute inset-0 h-full w-full'
        }
        role="img"
        aria-label={`Slide ${position + 1} of ${slides.length}: ${slides[position]!.title}`}
        data-step={`${stepsFired}/${steps}`}
      >
        {/* Clip to the slide: the window is rarely exactly 16:9, and slides
            moving in or out must not show in the letterbox bars. */}
        <defs>
          <clipPath id="kofa-present-slide">
            <rect width={width} height={height} />
          </clipPath>
        </defs>
        <g clipPath="url(#kofa-present-slide)">
          {(
            continuityFrame?.backgroundLayers ?? [
              { fill: slide.background, opacity: 1 },
            ]
          ).map(({ fill, opacity }, index) => (
            <SvgFillRect
              key={`background-${index}`}
              fill={fill}
              id={`present-background-${index}`}
              width={width}
              height={height}
              opacity={opacity}
            />
          ))}
          {slideFrame && transition?.kind === 'slide' ? (
            <>
              <SlideLayer
                slide={transition.fromPose}
                placement={slideFrame.outgoing}
                width={width}
                height={height}
              />
              <SlideLayer
                slide={incomingSlide!}
                placement={slideFrame.incoming}
                width={width}
                height={height}
              />
            </>
          ) : continuityFrame ? (
            <ContinuityLayers frame={continuityFrame} />
          ) : (
            <SvgScene nodes={posed!.root} animateCharts={!reduceMotion} />
          )}
        </g>
      </svg>

      <div
        className={`pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between p-5 text-[11px] text-white/70 transition-opacity duration-500 ${hudVisible ? 'opacity-100' : 'opacity-0'}`}
      >
        <span className="flex items-center gap-2 rounded-full bg-black/45 px-3 py-1.5 font-mono tabular-nums backdrop-blur-sm">
          {String(position + 1).padStart(2, '0')} /{' '}
          {String(slides.length).padStart(2, '0')}
          {steps > 0 ? (
            <span
              className="text-white/50"
              aria-label={`${stepsFired} of ${steps} steps shown`}
            >
              · {stepsFired}/{steps}
            </span>
          ) : null}
        </span>
        <span className="rounded-full bg-black/45 px-3 py-1.5 backdrop-blur-sm max-[640px]:hidden">
          {responsive
            ? 'Scroll to read · ← → to move · Esc to exit'
            : '← → or click to move · F fullscreen · Esc to exit'}
        </span>
      </div>
      {responsive ? (
        <div className="fixed right-4 top-4 z-10 flex gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="border-white/20 bg-black/60 text-white hover:bg-black/80 hover:text-white"
            aria-label="Previous slide"
            disabled={index === 0}
            onClick={(event) => {
              event.stopPropagation()
              go(index - 1)
            }}
          >
            Previous
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="border-white/20 bg-black/60 text-white hover:bg-black/80 hover:text-white"
            aria-label="Next slide"
            disabled={index === slides.length - 1}
            onClick={(event) => {
              event.stopPropagation()
              forward()
            }}
          >
            Next
          </Button>
        </div>
      ) : null}
      <p className="sr-only" aria-live="polite">
        Slide {position + 1} of {slides.length}
        {steps > 0 ? `, step ${stepsFired} of ${steps}` : ''}
      </p>
    </main>
  )
}

/** One whole slide moved and faded as a unit, for Push, Cover and Fade. */
function SlideLayer({
  slide,
  placement,
  width,
  height,
}: {
  slide: Slide
  placement: SlidePlacement
  width: number
  height: number
}) {
  return (
    <g
      transform={`translate(${placement.x * width} ${placement.y * height})`}
      opacity={placement.opacity}
    >
      <SvgFillRect
        fill={slide.background}
        id={`present-slide-${slide.id}`}
        width={width}
        height={height}
      />
      <SvgScene nodes={slide.root} />
    </g>
  )
}
