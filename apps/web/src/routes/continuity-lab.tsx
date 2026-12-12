import { createFileRoute, Link } from '@tanstack/react-router'
import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, Play, Presentation } from 'reicon-react'
import {
  evaluateContinuityAt,
  layoutText,
  planContinuity,
  type ContinuityFrame,
  type ContinuityPlan,
  rendererFixture,
  type Easing,
  type SceneNode,
  type Slide,
  type TextNode,
} from '@kofa/engine'
import { SvgText } from '@/components/editor/text-renderers'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/continuity-lab')({
  head: () => ({ meta: [{ title: 'Kofa Deck · Continuity lab' }] }),
  component: ContinuityLab,
})

// ---------------------------------------------------------------------------
// Two compositions of the same elements, matched by continuityId.

const source = rendererFixture.slides[0]!
const node = (id: string) => source.root.find((item) => item.id === id)!
const tagged = <T extends SceneNode>(item: T, continuityId: string) => ({
  ...item,
  continuityId,
})

const slideA: Slide = {
  ...source,
  id: 'continuity-a',
  root: source.root.map((item) => tagged(item, item.id)),
}

const headline = node('headline') as TextNode
const eyebrow = node('eyebrow') as TextNode
const slideB: Slide = {
  id: 'continuity-b',
  title: 'Identity carries across slides.',
  background: '#f3eee4',
  root: [
    tagged(
      {
        ...node('panel'),
        transform: {
          ...node('panel').transform,
          x: 0,
          y: 404,
          width: 960,
          height: 136,
        },
        fill: '#282925',
      } as SceneNode,
      'panel',
    ),
    tagged(
      {
        ...node('orb'),
        transform: {
          ...node('orb').transform,
          x: 110,
          y: 448,
          width: 48,
          height: 48,
          zIndex: 4,
        },
        fill: '#d5a17f',
      } as SceneNode,
      'orb',
    ),
    tagged(
      {
        ...eyebrow,
        text: 'CONTINUITY · MATCHED BY ID',
        transform: { ...eyebrow.transform, x: 430, y: 92 },
      },
      'eyebrow',
    ),
    tagged(
      {
        ...headline,
        transform: { ...headline.transform, x: 430, y: 124, width: 440, height: 150 },
        typography: { ...headline.typography, fontSize: 52 },
        fill: '#282925',
        // Mixed styles: "visible." in italic terracotta (ADR 0007).
        runs: [{ start: 11, end: 19, style: { fontStyle: 'italic', fill: '#a45139' } }],
      },
      'headline',
    ),
    {
      ...eyebrow,
      id: 'caption',
      name: 'Caption',
      text: 'Unmatched elements fade. Matched ones keep their identity.',
      fill: '#e9dfcd',
      transform: {
        ...eyebrow.transform,
        x: 182,
        y: 462,
        width: 640,
        height: 24,
        zIndex: 5,
      },
      typography: { ...eyebrow.typography, fontSize: 14 },
    },
  ],
}

const durations = [400, 700, 1200] as const
const easings: Easing[] = ['ease-in-out', 'ease-out', 'ease-in', 'linear']

// ---------------------------------------------------------------------------

function ContinuityLab() {
  const [direction, setDirection] = useState<'forward' | 'back'>('forward')
  const [durationMs, setDurationMs] = useState<number>(700)
  const [easing, setEasing] = useState<Easing>('ease-in-out')
  const [timeMs, setTimeMs] = useState(0)
  const [playing, setPlaying] = useState(false)
  const frameRequest = useRef<number | null>(null)

  const textLines = useCanvasTextLines()
  const plan = useMemo(
    () =>
      direction === 'forward'
        ? planContinuity(slideA, slideB, { durationMs, easing, textLines })
        : planContinuity(slideB, slideA, { durationMs, easing, textLines }),
    [direction, durationMs, easing, textLines],
  )
  const frame = useMemo(() => evaluateContinuityAt(plan, timeMs), [plan, timeMs])

  useEffect(
    () => () => {
      if (frameRequest.current !== null) cancelAnimationFrame(frameRequest.current)
    },
    [],
  )

  function play(next: 'forward' | 'back') {
    if (frameRequest.current !== null) cancelAnimationFrame(frameRequest.current)
    setDirection(next)
    setTimeMs(0)
    setPlaying(true)
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduceMotion) {
      setTimeMs(durationMs)
      setPlaying(false)
      return
    }
    const startedAt = performance.now()
    const tick = (now: number) => {
      const elapsed = Math.min(now - startedAt, durationMs)
      setTimeMs(elapsed)
      if (elapsed < durationMs) frameRequest.current = requestAnimationFrame(tick)
      else {
        frameRequest.current = null
        setPlaying(false)
      }
    }
    frameRequest.current = requestAnimationFrame(tick)
  }

  return (
    <main className="flex min-h-dvh flex-col bg-[var(--background)] text-[var(--foreground)]">
      <header className="flex h-14 shrink-0 items-center gap-4 border-b border-[var(--border)] bg-[var(--surface)] px-4">
        <Button asChild variant="ghost" size="icon" aria-label="Back to the lab">
          <Link to="/">
            <ArrowLeft size={18} />
          </Link>
        </Button>
        <span className="grid size-7 place-items-center rounded-lg bg-[var(--foreground)] text-[var(--background)]">
          <Presentation size={16} weight="Filled" />
        </span>
        <div className="text-xs text-[var(--foreground-muted)]">
          Creative Engine Lab{' '}
          <span className="px-2 text-[var(--foreground-faint)]">/</span>
          <span className="text-[var(--foreground)]">Continuity</span>
        </div>
        <span className="ml-auto font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--foreground-faint)]">
          POC-04
        </span>
      </header>

      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_300px] max-[960px]:grid-cols-1">
        <section
          className="flex min-w-0 flex-col gap-5 p-6 max-[600px]:p-3"
          aria-label="Transition preview"
        >
          <div className="flex items-end justify-between gap-4">
            <div>
              <h1 className="font-[family-name:var(--font-editorial)] text-2xl tracking-tight">
                Matching elements morph between slides
              </h1>
              <p className="mt-1 max-w-[60ch] text-xs leading-relaxed text-[var(--foreground-muted)]">
                The engine pairs nodes by{' '}
                <code className="font-mono text-[11px]">continuityId</code>,
                interpolates geometry, colour and type size, and crossfades what has no
                in-between. Every frame is a pure function of time.
              </p>
            </div>
          </div>

          <div className="overflow-hidden rounded-lg border border-[var(--border)] shadow-[0_18px_40px_-28px_rgb(40_41_37/0.45)]">
            <FrameView frame={frame} />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button size="sm" onClick={() => play('forward')} disabled={playing}>
              <Play size={14} weight="Filled" /> Play A → B
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => play('back')}
              disabled={playing}
            >
              <Play size={14} weight="Filled" className="rotate-180" /> Play B → A
            </Button>
            <label className="flex min-w-[220px] flex-1 items-center gap-3 text-[11px] text-[var(--foreground-muted)]">
              <span className="sr-only">Scrub</span>
              <input
                type="range"
                min={0}
                max={durationMs}
                step={1}
                value={timeMs}
                onChange={(event) => {
                  if (frameRequest.current !== null)
                    cancelAnimationFrame(frameRequest.current)
                  setPlaying(false)
                  setTimeMs(Number(event.target.value))
                }}
                className="h-1 flex-1 cursor-pointer accent-[var(--accent)]"
                aria-label="Scrub transition time"
              />
              <span className="w-[92px] text-right font-mono tabular-nums">
                {Math.round(timeMs)} / {durationMs} ms
              </span>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-5 text-[11px] text-[var(--foreground-muted)]">
            <Segmented
              label="Duration"
              value={durationMs}
              options={durations.map((value) => ({ value, label: `${value} ms` }))}
              onChange={(value) => {
                setDurationMs(value)
                setTimeMs((current) => Math.min(current, value))
              }}
            />
            <Segmented
              label="Easing"
              value={easing}
              options={easings.map((value) => ({ value, label: value }))}
              onChange={setEasing}
            />
            <span className="font-mono tabular-nums">
              progress {frame.progress.toFixed(3)}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 max-w-[520px]">
            {(
              [
                ['A', slideA, 'forward', 0],
                ['B', slideB, 'forward', durationMs],
              ] as const
            ).map(([label, slide, dir, time]) => (
              <button
                key={label}
                type="button"
                onClick={() => {
                  setDirection(dir)
                  setTimeMs(time)
                }}
                className="group rounded-md p-1.5 text-left transition-colors hover:bg-[var(--surface-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
              >
                <div className="overflow-hidden rounded-sm border border-[var(--border)]">
                  <FrameView
                    frame={evaluateContinuityAt(planContinuity(slide, slide), 0)}
                  />
                </div>
                <span className="mt-1.5 flex gap-2 px-1 text-[10px]">
                  <span className="font-mono text-[var(--foreground-faint)]">
                    {label}
                  </span>
                  <span className="truncate text-[var(--foreground-muted)]">
                    {slide.title}
                  </span>
                </span>
              </button>
            ))}
          </div>
        </section>

        <PlanPanel plan={plan} frame={frame} />
      </div>
    </main>
  )
}

function FrameView({ frame }: { frame: ContinuityFrame }) {
  return (
    <svg
      viewBox="0 0 960 540"
      className="block aspect-video w-full"
      style={{ background: frame.background }}
    >
      {frame.layers.map(({ key, node: item }) => {
        const { x, y, width, height, rotation, opacity } = item.transform
        const transform = rotation
          ? `rotate(${rotation} ${x + width / 2} ${y + height / 2})`
          : undefined
        return (
          <g key={key} opacity={opacity} transform={transform}>
            {item.type === 'text' ? (
              <SvgText node={item} />
            ) : (
              <rect
                x={x}
                y={y}
                width={width}
                height={height}
                fill={item.fill}
                rx={radiusPx(item.style?.borderRadius, width, height)}
              />
            )}
          </g>
        )
      })}
    </svg>
  )
}

function radiusPx(radius: string | undefined, width: number, height: number) {
  if (!radius) return 0
  const value = Number.parseFloat(radius)
  if (!Number.isFinite(value)) return 0
  return radius.trim().endsWith('%') ? (Math.min(width, height) * value) / 100 : value
}

function PlanPanel({ plan, frame }: { plan: ContinuityPlan; frame: ContinuityFrame }) {
  const opacityOf = (key: string) =>
    frame.layers.find((layer) => layer.key === key)?.node.transform.opacity
  return (
    <aside className="flex min-h-0 flex-col gap-5 overflow-y-auto border-l border-[var(--border)] bg-[var(--surface)] p-4 max-[960px]:border-l-0 max-[960px]:border-t">
      <PanelSection title="Matched" count={plan.matched.length}>
        {plan.matched.map((pair) => (
          <Row key={pair.continuityId} name={pair.from.name} detail={pair.continuityId}>
            {pair.crossfade.length ? (
              <span className="rounded bg-[var(--surface-muted)] px-1.5 py-0.5 text-[10px] text-[var(--accent-strong)]">
                crossfade: {pair.crossfade.join(', ')}
              </span>
            ) : (
              <span className="text-[10px] text-[var(--foreground-faint)]">morph</span>
            )}
          </Row>
        ))}
      </PanelSection>
      <PanelSection title="Fading out" count={plan.exiting.length}>
        {plan.exiting.map((item) => (
          <Row key={item.id} name={item.name} detail={item.id}>
            <Opacity value={opacityOf(`exit:${item.id}`)} />
          </Row>
        ))}
      </PanelSection>
      <PanelSection title="Fading in" count={plan.entering.length}>
        {plan.entering.map((item) => (
          <Row key={item.id} name={item.name} detail={item.id}>
            <Opacity value={opacityOf(`enter:${item.id}`)} />
          </Row>
        ))}
      </PanelSection>
      {plan.warnings.length ? (
        <PanelSection title="Warnings" count={plan.warnings.length}>
          {plan.warnings.map((warning) => (
            <p
              key={warning}
              className="text-[11px] leading-relaxed text-[var(--accent-strong)]"
            >
              {warning}
            </p>
          ))}
        </PanelSection>
      ) : null}
    </aside>
  )
}

function PanelSection({
  title,
  count,
  children,
}: {
  title: string
  count: number
  children: React.ReactNode
}) {
  return (
    <section>
      <h2 className="mb-2 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--foreground-muted)]">
        {title}
        <span className="font-mono text-[var(--foreground-faint)]">{count}</span>
      </h2>
      <div className="space-y-1">
        {count ? (
          children
        ) : (
          <p className="text-[11px] text-[var(--foreground-faint)]">None</p>
        )}
      </div>
    </section>
  )
}

function Row({
  name,
  detail,
  children,
}: {
  name: string
  detail: string
  children: React.ReactNode
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-md px-2 py-1.5 hover:bg-[var(--surface-muted)]">
      <span className="min-w-0">
        <span className="block truncate text-xs">{name}</span>
        <span className="block truncate font-mono text-[10px] text-[var(--foreground-faint)]">
          {detail}
        </span>
      </span>
      {children}
    </div>
  )
}

function Opacity({ value }: { value: number | undefined }) {
  return (
    <span className="font-mono text-[10px] tabular-nums text-[var(--foreground-muted)]">
      {value === undefined ? '—' : value.toFixed(2)}
    </span>
  )
}

function Segmented<T extends string | number>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T
  options: { value: T; label: string }[]
  onChange: (value: T) => void
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex items-center gap-2">
      <span>{label}</span>
      <div className="flex rounded-md border border-[var(--border)] bg-[var(--surface)] p-0.5">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={option.value === value}
            onClick={() => onChange(option.value)}
            className={cn(
              'rounded px-2 py-1 font-mono text-[10px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]',
              option.value === value
                ? 'bg-[var(--foreground)] text-[var(--background)]'
                : 'text-[var(--foreground-muted)] hover:text-[var(--foreground)]',
            )}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  )
}

/**
 * Line layout with real font measurement, matching `SvgText`. Only available
 * after mount and font loading, so the server render and hydration agree.
 */
function useCanvasTextLines() {
  const [measurer, setMeasurer] = useState<((node: TextNode) => string[]) | undefined>()
  useEffect(() => {
    let active = true
    void document.fonts.ready.then(() => {
      const context = document.createElement('canvas').getContext('2d')
      if (!active || !context) return
      setMeasurer(() => (node: TextNode) => {
        const { fontWeight, fontSize, fontFamily } = node.typography
        context.font = `${fontWeight} ${fontSize}px ${fontFamily}`
        return layoutText(
          node.text,
          node.transform.width,
          node.transform.height,
          node.typography,
          (text) => context.measureText(text).width,
        ).lines
      })
    })
    return () => {
      active = false
    }
  }, [])
  return measurer
}
