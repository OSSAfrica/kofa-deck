import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  evaluateContinuityAt,
  planContinuity,
  type ContinuityPlan,
  type PresentationDocument,
} from '@kofa/engine'
import {
  ContinuityLayers,
  useCanvasTextLines,
} from '@/components/editor/continuity-frame'
import { SvgScene } from '@/components/editor/svg-scene'

const TRANSITION_MS = 700
const HUD_IDLE_MS = 2200

type Transition = { to: number; plan: ContinuityPlan; startedAt: number }

/**
 * Full-viewport presentation of a deck (IDEA.MD's Stage mode, first slice).
 * Still slides draw the scene tree with `SvgScene`; moving between slides
 * plays a continuity transition (ADR 0005) of flattened frames. The two are
 * pixel-identical at the ends, so nothing jumps when a transition starts or
 * settles. Pressing a key mid-transition finishes it and starts the next, so
 * fast navigation never queues up.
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
  const [index, setIndex] = useState(() => clamp(initialSlide))
  const [transition, setTransition] = useState<Transition | null>(null)
  const [now, setNow] = useState(0)
  const [hudVisible, setHudVisible] = useState(true)
  const textLines = useCanvasTextLines()
  const frameRequest = useRef<number | null>(null)
  const hudTimer = useRef<number | null>(null)
  const state = useRef({ index, transition })
  state.current = { index, transition }

  const settle = useCallback(() => {
    const current = state.current.transition
    if (frameRequest.current !== null) cancelAnimationFrame(frameRequest.current)
    frameRequest.current = null
    if (!current) return state.current.index
    setTransition(null)
    setIndex(current.to)
    return current.to
  }, [])

  const go = useCallback(
    (target: number) => {
      const from = settle()
      const to = clamp(target)
      if (to === from) return
      onSlideChange?.(to)
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      if (reduceMotion) {
        setIndex(to)
        return
      }
      const plan = planContinuity(slides[from]!, slides[to]!, {
        durationMs: TRANSITION_MS,
        easing: 'ease-in-out',
        textLines,
      })
      const startedAt = performance.now()
      setTransition({ to, plan, startedAt })
      setNow(startedAt)
      const tick = (time: number) => {
        setNow(time)
        if (time - startedAt < TRANSITION_MS) {
          frameRequest.current = requestAnimationFrame(tick)
        } else {
          frameRequest.current = null
          setTransition(null)
          setIndex(to)
        }
      }
      frameRequest.current = requestAnimationFrame(tick)
    },
    [clamp, onSlideChange, settle, slides, textLines],
  )

  const showHud = useCallback(() => {
    setHudVisible(true)
    if (hudTimer.current !== null) window.clearTimeout(hudTimer.current)
    hudTimer.current = window.setTimeout(() => setHudVisible(false), HUD_IDLE_MS)
  }, [])

  useEffect(() => {
    showHud()
    return () => {
      if (hudTimer.current !== null) window.clearTimeout(hudTimer.current)
      if (frameRequest.current !== null) cancelAnimationFrame(frameRequest.current)
    }
  }, [showHud])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return
      const position = state.current.transition?.to ?? state.current.index
      switch (event.key) {
        case 'ArrowRight':
        case 'ArrowDown':
        case 'PageDown':
        case ' ':
        case 'Enter':
          event.preventDefault()
          go(position + 1)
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
  }, [go, onExit, showHud, slides.length])

  const frame = useMemo(
    () =>
      transition
        ? evaluateContinuityAt(transition.plan, now - transition.startedAt)
        : null,
    [now, transition],
  )
  const slide = slides[index]!
  const { width, height } = deck.format
  const position = transition?.to ?? index

  return (
    <main
      className="fixed inset-0 select-none bg-[#141412]"
      style={{ cursor: hudVisible ? 'default' : 'none' }}
      onMouseMove={showHud}
      onClick={() => go(position + 1)}
      aria-roledescription="presentation"
    >
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="absolute inset-0 h-full w-full"
        role="img"
        aria-label={`Slide ${position + 1} of ${slides.length}: ${slides[position]!.title}`}
      >
        <rect
          width={width}
          height={height}
          fill={frame ? frame.background : slide.background}
        />
        {frame ? <ContinuityLayers frame={frame} /> : <SvgScene nodes={slide.root} />}
      </svg>

      <div
        className={`pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between p-5 text-[11px] text-white/70 transition-opacity duration-500 ${hudVisible ? 'opacity-100' : 'opacity-0'}`}
      >
        <span className="rounded-full bg-black/45 px-3 py-1.5 font-mono tabular-nums backdrop-blur-sm">
          {String(position + 1).padStart(2, '0')} /{' '}
          {String(slides.length).padStart(2, '0')}
        </span>
        <span className="rounded-full bg-black/45 px-3 py-1.5 backdrop-blur-sm max-[640px]:hidden">
          ← → or click to move · F fullscreen · Esc to exit
        </span>
      </div>
      <p className="sr-only" aria-live="polite">
        Slide {position + 1} of {slides.length}
      </p>
    </main>
  )
}
