'use client'

import type { Slide } from '@kofa/engine'
import { Maximize, Minimize, Pause, Play } from 'reicon-react'
import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import { formatSeconds, slideTimeline } from '@/lib/motion/timeline'
import { cn } from '@/lib/utils'
import { useAnimationPreview } from '@/state/animation-preview'
import { useBottomDock } from '@/hooks/use-bottom-dock'

const NAME_COLUMN = 136
const ROW_HEIGHT = 24

/** Ruler steps: a tick every 0.5 s on short slides, every 1 s or 2 s on longer ones. */
function tickStep(end: number) {
  if (end <= 4000) return 500
  if (end <= 12000) return 1000
  return 2000
}

/**
 * The timeline scrubber (IDEA.MD FR-04): the slide's animations on one
 * timeline, with a playhead. Drag along it, or move the playhead with the
 * keyboard, to see the canvas at that moment; Play runs it from there.
 * Clicking the canvas or pressing Escape goes back to editing.
 */
export function TimelineScrubber({
  slide,
  maximized,
  closing,
  onToggleMaximize,
}: {
  slide: Slide
  maximized: boolean
  closing: boolean
  onToggleMaximize: (maximized: boolean) => void
}) {
  const timeline = useMemo(() => slideTimeline(slide), [slide])
  const { schedule, rows, markers } = timeline
  const end = Math.max(1, schedule.end)
  const scrub = useAnimationPreview((state) => state.scrub)
  const setScrub = useAnimationPreview((state) => state.setScrub)
  const clearScrub = useAnimationPreview((state) => state.clearScrub)
  const time = scrub?.slideId === slide.id ? Math.min(scrub.time, end) : null
  const [playing, setPlaying] = useState(false)
  const track = useRef<HTMLDivElement>(null)
  const root = useRef<HTMLDivElement>(null)

  useBottomDock(root, rows.length > 0)

  // Playback moves the playhead along the real clock, from where it is.
  useEffect(() => {
    if (!playing) return
    const from = time === null || time >= end ? 0 : time
    const started = performance.now()
    let frame = 0
    const tick = (now: number) => {
      const next = from + (now - started)
      if (next >= end) {
        setScrub(slide.id, end)
        setPlaying(false)
        return
      }
      setScrub(slide.id, next)
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [playing]) // eslint-disable-line react-hooks/exhaustive-deps

  // Leaving the slide, or the timeline closing, goes back to editing.
  useEffect(() => () => clearScrub(), [slide.id, clearScrub])

  // A press anywhere outside the timeline goes back to editing.
  useEffect(() => {
    if (time === null) return
    const onPointerDown = (event: globalThis.PointerEvent) => {
      if (root.current?.contains(event.target as Node)) return
      setPlaying(false)
      clearScrub()
    }
    window.addEventListener('pointerdown', onPointerDown, true)
    return () => window.removeEventListener('pointerdown', onPointerDown, true)
  }, [time === null, clearScrub]) // eslint-disable-line react-hooks/exhaustive-deps

  if (rows.length === 0) return null

  const timeAt = (clientX: number) => {
    const box = track.current?.getBoundingClientRect()
    if (!box || box.width <= 0) return 0
    return Math.min(end, Math.max(0, ((clientX - box.left) / box.width) * end))
  }
  const scrubTo = (clientX: number) => setScrub(slide.id, timeAt(clientX))
  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return
    event.preventDefault()
    setPlaying(false)
    const target = event.currentTarget
    target.setPointerCapture(event.pointerId)
    scrubTo(event.clientX)
    const move = (moveEvent: globalThis.PointerEvent) => scrubTo(moveEvent.clientX)
    const up = () => {
      target.removeEventListener('pointermove', move)
      target.removeEventListener('pointerup', up)
      target.removeEventListener('pointercancel', up)
    }
    target.addEventListener('pointermove', move)
    target.addEventListener('pointerup', up)
    target.addEventListener('pointercancel', up)
  }
  const percent = (ms: number) => `${(Math.min(end, Math.max(0, ms)) / end) * 100}%`
  const step = tickStep(end)
  const ticks = Array.from(
    { length: Math.floor(end / step) + 1 },
    (_, index) => index * step,
  )
  const shown = time ?? 0

  return (
    <div
      ref={root}
      role="region"
      aria-label="Animation timeline"
      aria-hidden={closing}
      inert={closing}
      data-dock-closing={closing ? '' : undefined}
      className={cn(
        'kd-dock-surface flex min-h-0 shrink-0 flex-col overflow-hidden border-t border-border bg-surface text-foreground',
        'h-full',
      )}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && time !== null) {
          event.stopPropagation()
          setPlaying(false)
          clearScrub()
        }
      }}
    >
      <div className="flex h-9 shrink-0 items-center gap-2 border-b border-border px-3">
        <button
          type="button"
          aria-label={playing ? 'Pause' : 'Play the slide from the playhead'}
          className="kd-press grid size-7 place-items-center rounded-md text-foreground-muted hover:bg-surface-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          onClick={() => setPlaying((value) => !value)}
        >
          {playing ? (
            <Pause size={14} weight="Filled" aria-hidden />
          ) : (
            <Play size={14} weight="Filled" aria-hidden />
          )}
        </button>
        <span className="text-[11px] font-medium tabular-nums">
          {formatSeconds(shown)}
          <span className="text-foreground-faint"> / {formatSeconds(end)}</span>
        </span>
        <span className="ml-auto text-[11px] text-foreground-secondary">
          {time === null
            ? 'Drag along the timeline to preview'
            : 'Click the canvas or press Esc to edit'}
        </span>
        <button
          type="button"
          aria-label={maximized ? 'Restore timeline height' : 'Expand timeline'}
          aria-pressed={maximized}
          className="grid size-7 place-items-center rounded-md text-foreground-muted hover:bg-surface-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          onClick={() => onToggleMaximize(!maximized)}
        >
          {maximized ? (
            <Minimize size={14} aria-hidden />
          ) : (
            <Maximize size={14} aria-hidden />
          )}
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden">
        <div className="relative flex">
          {/* Names. */}
          <div
            className="shrink-0 border-r border-border"
            style={{ width: NAME_COLUMN }}
          >
            <div className="h-6 border-b border-border" />
            {rows.map((row) => (
              <div
                key={row.nodeId}
                className="flex items-center truncate px-3 text-[11px] text-foreground-muted"
                style={{ height: ROW_HEIGHT }}
                title={row.name}
              >
                <span className="truncate">{row.name}</span>
              </div>
            ))}
          </div>

          {/* Ruler, bars and playhead. */}
          <div
            ref={track}
            className="relative min-w-0 flex-1 cursor-ew-resize touch-none select-none"
            onPointerDown={onPointerDown}
          >
            <div className="relative h-6 border-b border-border">
              {ticks.map((tick) => (
                <span
                  key={tick}
                  className="absolute top-0 flex h-full flex-col justify-end pb-0.5 text-[9px] tabular-nums text-foreground-faint"
                  style={{ left: percent(tick) }}
                >
                  <span className="h-1.5 w-px bg-border" />
                  {tick % 1000 === 0 && tick < end ? (
                    <span className="absolute left-1 top-0.5">{tick / 1000}s</span>
                  ) : null}
                </span>
              ))}
              {markers.map((marker) => (
                <span
                  key={marker.label}
                  className="absolute top-0 -translate-x-1/2 whitespace-nowrap rounded bg-surface-muted px-1 text-[9px] font-medium leading-3.5 text-foreground-muted"
                  style={{ left: percent(marker.time), marginTop: 5 }}
                >
                  {marker.label}
                </span>
              ))}
            </div>
            {rows.map((row) => (
              <div key={row.nodeId} className="relative" style={{ height: ROW_HEIGHT }}>
                {row.bars.map((bar) => (
                  <span
                    key={bar.phase}
                    aria-hidden="true"
                    className={cn(
                      'absolute top-1/2 h-2.5 -translate-y-1/2 rounded-full',
                      bar.phase === 'enter' ? 'bg-motion-enter' : 'bg-motion-exit',
                    )}
                    style={{
                      left: percent(bar.start),
                      width: `max(6px, ${((bar.end - bar.start) / end) * 100}%)`,
                      opacity: 0.85,
                    }}
                  />
                ))}
              </div>
            ))}
            {/* Click and exit boundaries, through every row. */}
            {markers.map((marker) => (
              <span
                key={`${marker.label}-line`}
                aria-hidden="true"
                className="pointer-events-none absolute bottom-0 top-6 border-l border-dashed border-border"
                style={{ left: percent(marker.time) }}
              />
            ))}
            {/* The playhead: a keyboard slider over the whole timeline. */}
            <div
              role="slider"
              tabIndex={0}
              aria-label="Playhead"
              aria-valuemin={0}
              aria-valuemax={Math.round(end)}
              aria-valuenow={Math.round(shown)}
              aria-valuetext={formatSeconds(shown)}
              className={cn(
                'absolute bottom-0 top-0 z-10 w-px -translate-x-1/2 bg-accent outline-none',
                'focus-visible:shadow-[0_0_0_3px_color-mix(in_srgb,var(--ring)_35%,transparent)]',
                time === null && 'opacity-40',
              )}
              style={{ left: percent(shown) }}
              onKeyDown={(event) => {
                const big = event.shiftKey ? 1000 : 100
                const next =
                  event.key === 'ArrowRight' || event.key === 'ArrowUp'
                    ? shown + big
                    : event.key === 'ArrowLeft' || event.key === 'ArrowDown'
                      ? shown - big
                      : event.key === 'Home'
                        ? 0
                        : event.key === 'End'
                          ? end
                          : null
                if (next === null) return
                event.preventDefault()
                event.stopPropagation()
                setPlaying(false)
                setScrub(slide.id, Math.min(end, Math.max(0, next)))
              }}
            >
              <span className="absolute -top-px left-1/2 size-2.5 -translate-x-1/2 rotate-45 rounded-xs bg-accent" />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
