import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ArrowDown, ArrowUp, Play } from 'reicon-react'
import {
  findNode,
  poseSlide,
  timelineEnd,
  type AnimationTrack,
  type Easing,
  type SceneNode,
  type Slide,
  animationOrder,
  animationPresetIds,
  animationPresetOf,
  animationSpeedMs,
  applyAnimationPreset,
  moveAnimation,
  setAnimationStart,
  type AnimationPresetId,
  type AnimationSpeed,
  type AnimationStart,
  type NodeAnimation,
} from '@kofa/engine'
import { SvgScene } from '@/components/editor/svg-scene'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  advancedLabels,
  animationSpeedLabels,
  animationStartLabels,
  elementAnimationLabels,
  formatDuration,
} from '@/lib/ui-copy'
import { cn } from '@/lib/utils'
import { useAdvancedSection } from '@/state/advanced-sections'

export type AnimatePanelProps = {
  slide: Slide
  /** The element the user selected on the canvas, or null. */
  selectedNode: SceneNode | null
  /** Apply a change to this slide; the editor commits it (undo, autosave). */
  onUpdateSlide: (update: (slide: Slide) => Slide) => void
  /** Slide width and height, for the preview stage. */
  format: { width: number; height: number }
}

const START_OPTIONS: AnimationStart[] = [
  'on-click',
  'with-previous',
  'after-previous',
  'on-enter',
]
const SPEEDS: AnimationSpeed[] = ['slow', 'normal', 'fast']
const EASINGS: { value: Easing; label: string }[] = [
  { value: 'ease-out', label: 'Ease out' },
  { value: 'ease-in-out', label: 'Ease in and out' },
  { value: 'linear', label: 'Linear' },
  { value: 'ease-in', label: 'Ease in' },
]

/**
 * The Animate panel (ADR 0012): element animations as cards. Simple by
 * default (card, speed, when it starts, order, preview); exact timing lives
 * under Advanced. Slide transitions are separate (the bottom bar).
 */
export function AnimatePanel({
  slide,
  selectedNode,
  onUpdateSlide,
  format,
}: AnimatePanelProps) {
  const animation = selectedNode ? animationPresetOf(slide, selectedNode.id) : null
  const order = animationOrder(slide)
  const [advanced, , toggleAdvanced] = useAdvancedSection('animate.timing')
  const preview = usePreview(slide)

  const choose = (preset: AnimationPresetId | null) => {
    if (!selectedNode) return
    onUpdateSlide((current) =>
      applyAnimationPreset(current, selectedNode.id, preset, {
        speed: animation && animation.preset !== 'custom' ? animation.speed : 'normal',
        start: animation?.start,
      }),
    )
  }

  return (
    <div className="flex flex-col gap-5 text-[var(--foreground)]">
      <section aria-labelledby="animate-element-heading" className="space-y-3">
        <PanelHeading id="animate-element-heading">
          {selectedNode ? `Animate ${selectedNode.name}` : 'Animate'}
        </PanelHeading>

        {selectedNode ? (
          <>
            <div
              role="radiogroup"
              aria-label="Animation"
              className="grid grid-cols-3 gap-2"
            >
              <PresetCard
                id="none"
                selected={!animation}
                onSelect={() => choose(null)}
              />
              {animationPresetIds.map((id) => (
                <PresetCard
                  key={id}
                  id={id}
                  selected={animation?.preset === id}
                  onSelect={() => choose(id)}
                />
              ))}
              {animation?.preset === 'custom' ? (
                <PresetCard id="custom" selected onSelect={() => {}} />
              ) : null}
            </div>

            {animation ? (
              <div className="space-y-3">
                {animation.preset !== 'custom' ? (
                  <Field label="Speed">
                    <Segmented
                      label="Speed"
                      value={animation.speed}
                      options={SPEEDS.map((speed) => ({
                        value: speed,
                        label: animationSpeedLabels[speed],
                      }))}
                      onChange={(speed) =>
                        onUpdateSlide((current) =>
                          applyAnimationPreset(
                            current,
                            selectedNode.id,
                            animation.preset as AnimationPresetId,
                            {
                              speed,
                              start: animation.start,
                            },
                          ),
                        )
                      }
                    />
                  </Field>
                ) : null}
                <Field label="Plays">
                  <Select
                    value={animation.start}
                    onValueChange={(start) =>
                      onUpdateSlide((current) =>
                        setAnimationStart(
                          current,
                          selectedNode.id,
                          start as AnimationStart,
                        ),
                      )
                    }
                  >
                    <SelectTrigger aria-label="When the animation plays">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {START_OPTIONS.map((start) => (
                        <SelectItem key={start} value={start}>
                          {animationStartLabels[start]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>

                <button
                  type="button"
                  aria-expanded={advanced}
                  onClick={toggleAdvanced}
                  className="text-[11px] font-medium text-[var(--foreground-muted)] underline-offset-2 hover:text-[var(--foreground)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                >
                  {advanced ? advancedLabels.hide : advancedLabels.show}
                </button>
                {advanced ? (
                  <AdvancedTiming
                    slide={slide}
                    nodeId={selectedNode.id}
                    onUpdateSlide={onUpdateSlide}
                  />
                ) : null}
              </div>
            ) : null}
          </>
        ) : (
          <p className="text-xs leading-relaxed text-[var(--foreground-muted)]">
            Select an element on the slide to give it an animation.
          </p>
        )}
      </section>

      <section aria-labelledby="animate-order-heading" className="space-y-2">
        <div className="flex items-center justify-between">
          <PanelHeading id="animate-order-heading">Order</PanelHeading>
          <Button
            size="sm"
            variant="outline"
            disabled={order.length === 0}
            onClick={preview.play}
            className="h-7 gap-1.5 px-2.5"
          >
            <Play size={12} weight="Filled" aria-hidden />
            Preview
          </Button>
        </div>
        {preview.posed ? (
          <div className="overflow-hidden rounded-md border border-[var(--border)]">
            <svg
              viewBox={`0 0 ${format.width} ${format.height}`}
              className="block aspect-video w-full"
              role="img"
              aria-label="Animation preview"
            >
              <rect
                width={format.width}
                height={format.height}
                fill={preview.posed.background}
              />
              <SvgScene nodes={preview.posed.root} />
            </svg>
          </div>
        ) : null}
        {order.length === 0 ? (
          <p className="text-xs leading-relaxed text-[var(--foreground-muted)]">
            Animations you add appear here in the order they play.
          </p>
        ) : (
          <ol className="space-y-1">
            {order.map((entry, index) => (
              <OrderRow
                key={entry.nodeId}
                name={nodeName(slide, entry.nodeId)}
                animation={entry.animation}
                step={clickStepLabel(order, index)}
                selected={entry.nodeId === selectedNode?.id}
                canMoveUp={index > 0}
                canMoveDown={index < order.length - 1}
                onMove={(delta) =>
                  onUpdateSlide((current) =>
                    moveAnimation(current, entry.nodeId, index + delta),
                  )
                }
              />
            ))}
          </ol>
        )}
      </section>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Cards

const PRESET_MOTION: Record<string, Keyframe[]> = {
  'fade-in': [{ opacity: 0 }, { opacity: 1 }],
  'slide-up': [
    { opacity: 0, transform: 'translateY(70%)' },
    { opacity: 1, transform: 'translateY(0)' },
  ],
  'slide-down': [
    { opacity: 0, transform: 'translateY(-70%)' },
    { opacity: 1, transform: 'translateY(0)' },
  ],
  'slide-left': [
    { opacity: 0, transform: 'translateX(70%)' },
    { opacity: 1, transform: 'translateX(0)' },
  ],
  'slide-right': [
    { opacity: 0, transform: 'translateX(-70%)' },
    { opacity: 1, transform: 'translateX(0)' },
  ],
}

/** Strong ease-out (animate skill): previews should start fast, like the real thing. */
const PREVIEW_EASE = 'cubic-bezier(0.23, 1, 0.32, 1)'

function PresetCard({
  id,
  selected,
  onSelect,
}: {
  id: keyof typeof elementAnimationLabels
  selected: boolean
  onSelect: () => void
}) {
  const glyph = useRef<HTMLSpanElement>(null)
  const { label, hint } = elementAnimationLabels[id]

  // Explains the preset by playing it on the glyph: on real hover or keyboard
  // focus only, opacity-only under reduced motion.
  const play = (fromPointer: boolean) => {
    const keyframes = PRESET_MOTION[id]
    const element = glyph.current
    if (!keyframes || !element) return
    if (fromPointer && !window.matchMedia('(hover: hover) and (pointer: fine)').matches)
      return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    element.animate(reduce ? [{ opacity: 0 }, { opacity: 1 }] : keyframes, {
      duration: 450,
      easing: PREVIEW_EASE,
    })
  }

  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      title={hint}
      onClick={onSelect}
      onPointerEnter={() => play(true)}
      onFocus={() => play(false)}
      className={cn(
        'group flex flex-col items-center gap-1.5 rounded-md border p-2 text-[11px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]',
        selected
          ? 'border-[var(--accent)] bg-[var(--accent)]/[0.06] text-[var(--foreground)]'
          : 'border-[var(--border)] text-[var(--foreground-muted)] hover:border-[var(--foreground-faint)] hover:text-[var(--foreground)]',
        id === 'custom' && 'border-dashed',
      )}
    >
      <span
        aria-hidden
        className="grid h-9 w-full place-items-center overflow-hidden rounded-sm bg-[var(--surface-muted)]"
      >
        <span
          ref={glyph}
          className={cn(
            'block h-3.5 w-7 rounded-[3px]',
            id === 'none'
              ? 'border border-dashed border-[var(--foreground-faint)]'
              : 'bg-[var(--accent)]',
            id === 'custom' && 'bg-[var(--foreground-faint)]',
          )}
        />
      </span>
      {label}
    </button>
  )
}

// ---------------------------------------------------------------------------
// Order

function nodeName(slide: Slide, nodeId: string) {
  return findNode(slide.root, nodeId)?.node.name ?? 'Missing element'
}

/** "Click 1", "With previous"… as a short badge for the Order list. */
function clickStepLabel(order: ReturnType<typeof animationOrder>, index: number) {
  const start = order[index]!.animation.start
  if (start === 'on-click') {
    const step = order
      .slice(0, index + 1)
      .filter((entry) => entry.animation.start === 'on-click').length
    return `Click ${step}`
  }
  return start === 'on-enter'
    ? 'On entry'
    : start === 'with-previous'
      ? 'With previous'
      : 'After previous'
}

function OrderRow({
  name,
  animation,
  step,
  selected,
  canMoveUp,
  canMoveDown,
  onMove,
}: {
  name: string
  animation: NodeAnimation
  step: string
  selected: boolean
  canMoveUp: boolean
  canMoveDown: boolean
  onMove: (delta: -1 | 1) => void
}) {
  return (
    <li
      className={cn(
        'flex items-center gap-2 rounded-md px-2 py-1.5 text-xs',
        selected ? 'bg-[var(--surface-muted)]' : 'hover:bg-[var(--surface-muted)]/70',
      )}
    >
      <span className="w-[88px] shrink-0 whitespace-nowrap rounded bg-[var(--surface-muted)] px-1.5 py-0.5 text-center font-mono text-[10px] text-[var(--foreground-muted)]">
        {step}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate">{name}</span>
        <span className="block truncate text-[10px] text-[var(--foreground-faint)]">
          {elementAnimationLabels[animation.preset].label}
        </span>
      </span>
      <span className="flex shrink-0">
        <IconButton
          label={`Play ${name} earlier`}
          disabled={!canMoveUp}
          onClick={() => onMove(-1)}
        >
          <ArrowUp size={13} aria-hidden />
        </IconButton>
        <IconButton
          label={`Play ${name} later`}
          disabled={!canMoveDown}
          onClick={() => onMove(1)}
        >
          <ArrowDown size={13} aria-hidden />
        </IconButton>
      </span>
    </li>
  )
}

// ---------------------------------------------------------------------------
// Preview: plays the slide's animations in a small stage, clicking through
// each step automatically.

const CLICK_GAP_MS = 350

function autoClickSchedule(slide: Slide) {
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

/** Plays the slide's animations once; `posed` is the frame to draw, or null when idle. */
function usePreview(slide: Slide) {
  const [time, setTime] = useState<number | null>(null)
  const schedule = useMemo(() => autoClickSchedule(slide), [slide])
  const frame = useRef<number | null>(null)

  useEffect(
    () => () => {
      if (frame.current !== null) cancelAnimationFrame(frame.current)
    },
    [],
  )

  const play = () => {
    if (frame.current !== null) cancelAnimationFrame(frame.current)
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setTime(schedule.end)
      return
    }
    const started = performance.now()
    const tick = (now: number) => {
      const elapsed = now - started
      if (elapsed > schedule.end + 600) {
        frame.current = null
        setTime(null)
        return
      }
      setTime(Math.min(elapsed, schedule.end))
      frame.current = requestAnimationFrame(tick)
    }
    frame.current = requestAnimationFrame(tick)
  }

  const posed =
    time === null ? null : poseSlide(slide, time, { clickTimes: schedule.clickTimes })
  return { play, posed }
}

// ---------------------------------------------------------------------------
// Advanced: exact timing for the selected element's animation. Edits here can
// turn a preset into "Custom", which is expected.

function AdvancedTiming({
  slide,
  nodeId,
  onUpdateSlide,
}: {
  slide: Slide
  nodeId: string
  onUpdateSlide: AnimatePanelProps['onUpdateSlide']
}) {
  const tracks = slide.timeline.tracks.filter((track) => track.targetNodeId === nodeId)
  const first = tracks[0]
  if (!first) return null
  const motion = tracks.find((track) => track.property !== 'opacity')
  const distance = motion ? Math.abs(motion.keyframes[0]?.value ?? 0) : null

  const updateTracks = (update: (track: AnimationTrack) => AnimationTrack) =>
    onUpdateSlide((current) => ({
      ...current,
      timeline: {
        ...current.timeline,
        tracks: current.timeline.tracks.map((track) =>
          track.targetNodeId === nodeId ? update(track) : track,
        ),
      },
    }))

  return (
    <div className="grid grid-cols-2 gap-2 rounded-md border border-[var(--border)] p-2.5">
      <NumberField
        label="Duration (s)"
        value={first.durationMs / 1000}
        min={0.05}
        step={0.05}
        onCommit={(seconds) =>
          updateTracks((track) => ({
            ...track,
            durationMs: Math.round(seconds * 1000),
          }))
        }
      />
      <NumberField
        label="Delay (s)"
        value={first.delayMs / 1000}
        min={0}
        step={0.05}
        onCommit={(seconds) =>
          updateTracks((track) => ({ ...track, delayMs: Math.round(seconds * 1000) }))
        }
      />
      <label className="col-span-2 space-y-1 text-[10px] text-[var(--foreground-muted)]">
        <span>Curve</span>
        <Select
          value={first.easing}
          onValueChange={(easing) =>
            updateTracks((track) => ({ ...track, easing: easing as Easing }))
          }
        >
          <SelectTrigger aria-label="Animation curve">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {EASINGS.map((easing) => (
              <SelectItem key={easing.value} value={easing.value}>
                {easing.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </label>
      {distance !== null ? (
        <NumberField
          label="Distance"
          value={distance}
          min={0}
          step={10}
          onCommit={(value) =>
            updateTracks((track) =>
              track.property === 'opacity'
                ? track
                : {
                    ...track,
                    keyframes: track.keyframes.map((keyframe, index) =>
                      index === 0
                        ? { ...keyframe, value: Math.sign(keyframe.value || 1) * value }
                        : keyframe,
                    ),
                  },
            )
          }
        />
      ) : null}
      <p className="col-span-2 text-[10px] text-[var(--foreground-faint)]">
        Normal speed is {formatDuration(animationSpeedMs.normal)}.
      </p>
    </div>
  )
}

function NumberField({
  label,
  value,
  min,
  step,
  onCommit,
}: {
  label: string
  value: number
  min: number
  step: number
  onCommit: (value: number) => void
}) {
  const [draft, setDraft] = useState(String(value))
  useEffect(() => setDraft(String(value)), [value])
  const commit = () => {
    const parsed = Number(draft)
    if (Number.isFinite(parsed) && parsed >= min && parsed !== value) onCommit(parsed)
    else setDraft(String(value))
  }
  return (
    <label className="space-y-1 text-[10px] text-[var(--foreground-muted)]">
      <span>{label}</span>
      <Input
        type="number"
        inputMode="decimal"
        min={min}
        step={step}
        value={draft}
        onChange={(event) => setDraft(event.currentTarget.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === 'Enter') commit()
        }}
        className="h-8 text-xs"
      />
    </label>
  )
}

// ---------------------------------------------------------------------------
// Small pieces

function PanelHeading({ id, children }: { id: string; children: ReactNode }) {
  return (
    <h3 id={id} className="truncate text-xs font-semibold text-[var(--foreground)]">
      {children}
    </h3>
  )
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-1">
      <span className="text-[10px] text-[var(--foreground-muted)]">{label}</span>
      {children}
    </div>
  )
}

function Segmented<T extends string>({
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
    <div
      role="radiogroup"
      aria-label={label}
      className="flex rounded-md border border-[var(--border)] bg-[var(--surface)] p-0.5"
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={option.value === value}
          onClick={() => onChange(option.value)}
          className={cn(
            'flex-1 rounded px-2 py-1 text-[11px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]',
            option.value === value
              ? 'bg-[var(--foreground)] text-[var(--background)]'
              : 'text-[var(--foreground-muted)] hover:text-[var(--foreground)]',
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

function IconButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string
  disabled: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="grid size-6 place-items-center rounded text-[var(--foreground-muted)] hover:bg-[var(--surface)] hover:text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] disabled:pointer-events-none disabled:opacity-30"
    >
      {children}
    </button>
  )
}
