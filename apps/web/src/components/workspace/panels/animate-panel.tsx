import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Maximize,
  Menu,
  Minimize,
  Play,
  Slash,
} from 'reicon-react'
import { Tabs, TabsIndicator, TabsList, TabsPanel, TabsTab } from '@ui-sdk/react/tabs'
import {
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
} from '@ui-sdk/react/collapsible'
import {
  animationOrder,
  animationPresetIds,
  animationPresetOf,
  animationSpeedMs,
  animationStartsFor,
  applyAnimationPreset,
  exitPresetIds,
  findNode,
  moveAnimation,
  setAnimationStart,
  type AnimationOrderEntry,
  type AnimationPhase,
  type AnimationPresetId,
  type AnimationSpeed,
  type AnimationStart,
  type AnimationTrack,
  type Easing,
  type SceneNode,
  type Slide,
} from '@kofa/engine'
import { SvgScene } from '@/components/editor/svg-scene'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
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
import { useAnimationPreview } from '@/state/animation-preview'
import { panelStyles } from './panel-styles'
import {
  AnimationOrderHandle,
  AnimationOrderItem,
  AnimationOrderRoot,
} from './animation-order-behavior'

export type AnimatePanelProps = {
  slide: Slide
  /** The element the user selected on the canvas, or null. */
  selectedNode: SceneNode | null
  /** Apply a change to this slide; the editor commits it (undo, autosave). */
  onUpdateSlide: (update: (slide: Slide) => Slide) => void
  /** Selects an element on the canvas, e.g. from the Order list. */
  onSelectNode?: (nodeId: string) => void
  showTimeline: boolean
  onShowTimelineChange: (show: boolean) => void
}

const SPEEDS: AnimationSpeed[] = ['slow', 'normal', 'fast']
const EASINGS: { value: Easing; label: string }[] = [
  { value: 'ease-out', label: 'Ease out' },
  { value: 'ease-in-out', label: 'Ease in and out' },
  { value: 'linear', label: 'Linear' },
  { value: 'ease-in', label: 'Ease in' },
]
const PHASE_COLOR: Record<AnimationPhase, string> = {
  enter: 'var(--motion-enter)',
  exit: 'var(--motion-exit)',
}
const PHASE_LABEL: Record<AnimationPhase, string> = { enter: 'Enter', exit: 'Exit' }
const phaseStyle = (phase: AnimationPhase) =>
  ({ '--phase': PHASE_COLOR[phase] }) as CSSProperties

type CardId = AnimationPresetId | 'none' | 'custom'

/**
 * The Animate panel (ADR 0011, ADR 0012): an element's Enter and Exit
 * animations as cards, simple by default (card, speed, when it plays) with
 * exact timing under Advanced, and the slide's Order list. Choosing a card
 * plays it on the canvas.
 */
export function AnimatePanel({
  slide,
  selectedNode,
  onUpdateSlide,
  onSelectNode,
  showTimeline,
  onShowTimelineChange,
}: AnimatePanelProps) {
  const [phase, setPhase] = useState<AnimationPhase>('enter')
  const order = animationOrder(slide)
  const play = useAnimationPreview((state) => state.play)

  return (
    <div className="flex flex-col gap-4 text-foreground">
      <section aria-labelledby="animate-element-heading" className="space-y-4">
        <PanelHeading id="animate-element-heading">
          {selectedNode ? `Animate ${selectedNode.name}` : 'Animate'}
        </PanelHeading>

        {selectedNode ? (
          <Tabs
            value={phase}
            onValueChange={(value) => setPhase(value as AnimationPhase)}
            className="space-y-3"
          >
            <TabsList
              aria-label="Animation type"
              className="relative isolate grid grid-cols-2 rounded-lg border border-border p-0.5"
              style={phaseStyle(phase)}
            >
              <TabsIndicator className="animate-phase-indicator" />
              {(['enter', 'exit'] as const).map((value) => (
                <TabsTab
                  key={value}
                  value={value}
                  style={phaseStyle(value)}
                  className="relative z-10 rounded-md px-3 py-1.5 text-xs font-medium text-foreground-muted transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring data-selected:text-(--phase)"
                >
                  {PHASE_LABEL[value]}
                </TabsTab>
              ))}
            </TabsList>
            <div className="kd-animate-phase-stack" data-slot="stack">
              {(['enter', 'exit'] as const).map((value) => (
                <TabsPanel key={value} value={value} className="kd-animate-phase-panel">
                  <ElementAnimation
                    slide={slide}
                    node={selectedNode}
                    phase={value}
                    onUpdateSlide={onUpdateSlide}
                    onPlay={() => play(slide.id, selectedNode.id, value)}
                  />
                </TabsPanel>
              ))}
            </div>
          </Tabs>
        ) : (
          <p className="text-xs leading-relaxed text-foreground-muted">
            Select an element on the slide to give it an animation.
          </p>
        )}
      </section>

      <OrderSection
        slide={slide}
        order={order}
        selectedNodeId={selectedNode?.id ?? null}
        onUpdateSlide={onUpdateSlide}
        onShow={(entry) => {
          onSelectNode?.(entry.nodeId)
          setPhase(entry.phase)
          play(slide.id, entry.nodeId, entry.phase)
        }}
        onPlayAll={() => play(slide.id)}
      />
      <TimelineSettings
        showTimeline={showTimeline}
        onShowTimelineChange={onShowTimelineChange}
      />
    </div>
  )
}

function TimelineSettings({
  showTimeline,
  onShowTimelineChange,
}: {
  showTimeline: boolean
  onShowTimelineChange: (show: boolean) => void
}) {
  const [advanced, setAdvanced] = useAdvancedSection('animate.timeline-settings')
  return (
    <Collapsible open={advanced} onOpenChange={setAdvanced}>
      <CollapsibleTrigger className="text-[11px] font-medium text-foreground-muted underline-offset-2 hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        {advanced ? 'Hide advanced settings' : 'Advanced settings'}
      </CollapsibleTrigger>
      <CollapsiblePanel className="h-(--collapsible-panel-height) overflow-hidden transition-[height] duration-200 ease-(--ease-out) data-starting-style:h-0 data-ending-style:h-0">
        <div className="flex items-center justify-between gap-3 pt-3 text-xs text-foreground-muted">
          <span>Show animation timeline</span>
          <Switch
            aria-label="Show animation timeline"
            checked={showTimeline}
            onCheckedChange={onShowTimelineChange}
          />
        </div>
      </CollapsiblePanel>
    </Collapsible>
  )
}

// ---------------------------------------------------------------------------
// One element's enter or exit animation

function ElementAnimation({
  slide,
  node,
  phase,
  onUpdateSlide,
  onPlay,
}: {
  slide: Slide
  node: SceneNode
  phase: AnimationPhase
  onUpdateSlide: AnimatePanelProps['onUpdateSlide']
  onPlay: () => void
}) {
  const animation = animationPresetOf(slide, node.id, phase)
  const [advanced, setAdvanced] = useAdvancedSection('animate.timing')
  const presets = phase === 'exit' ? exitPresetIds : animationPresetIds
  const instant = animation?.preset === 'instant' || animation?.preset === 'instant-out'

  const choose = (preset: AnimationPresetId | null) => {
    onUpdateSlide((current) =>
      applyAnimationPreset(current, node.id, preset, {
        phase,
        speed: animation && animation.preset !== 'custom' ? animation.speed : 'normal',
        start: animation?.start,
      }),
    )
    if (preset) onPlay()
  }

  return (
    <div className="space-y-3">
      <div
        role="radiogroup"
        aria-label={`${PHASE_LABEL[phase]} animation`}
        className="grid grid-cols-3 gap-2"
      >
        <PresetCard
          id="none"
          phase={phase}
          selected={!animation}
          onSelect={() => choose(null)}
        />
        {presets.map((id) => (
          <PresetCard
            key={id}
            id={id}
            phase={phase}
            selected={animation?.preset === id}
            onSelect={() => choose(id)}
          />
        ))}
        {animation?.preset === 'custom' ? (
          <PresetCard id="custom" phase={phase} selected onSelect={() => {}} />
        ) : null}
      </div>

      {animation ? (
        <div className="space-y-3">
          {animation.preset !== 'custom' && !instant ? (
            <Field label="Speed">
              <Segmented
                label="Speed"
                value={animation.speed}
                options={SPEEDS.map((speed) => ({
                  value: speed,
                  label: animationSpeedLabels[speed],
                }))}
                onChange={(speed) => {
                  onUpdateSlide((current) =>
                    applyAnimationPreset(
                      current,
                      node.id,
                      animation.preset as AnimationPresetId,
                      { speed, start: animation.start },
                    ),
                  )
                  onPlay()
                }}
              />
            </Field>
          ) : null}
          <Field label="Plays">
            <Select
              value={animation.start}
              onValueChange={(start) =>
                onUpdateSlide((current) =>
                  setAnimationStart(current, node.id, start as AnimationStart, phase),
                )
              }
            >
              <SelectTrigger aria-label="When the animation plays">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {animationStartsFor[phase].map((start) => (
                  <SelectItem key={start} value={start}>
                    {animationStartLabels[start]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          {phase === 'exit' ? (
            <p className="text-[10px] leading-relaxed text-foreground-faint">
              Exits play after the slide's last click, before the next slide.
            </p>
          ) : null}

          <Collapsible open={advanced} onOpenChange={setAdvanced}>
            <CollapsibleTrigger className="text-[11px] font-medium text-foreground-muted underline-offset-2 hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              {advanced ? advancedLabels.hide : advancedLabels.show}
            </CollapsibleTrigger>
            <CollapsiblePanel className="h-(--collapsible-panel-height) overflow-hidden transition-[height] duration-200 ease-(--ease-out) data-starting-style:h-0 data-ending-style:h-0">
              <div className="pt-3">
                <AdvancedTiming
                  slide={slide}
                  nodeId={node.id}
                  phase={phase}
                  onUpdateSlide={onUpdateSlide}
                />
              </div>
            </CollapsiblePanel>
          </Collapsible>
        </div>
      ) : null}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Cards

const SLIDE_ICON = {
  up: ArrowUp,
  down: ArrowDown,
  left: ArrowLeft,
  right: ArrowRight,
} as const

/** Which way each preset moves, for its icon and ghost. */
const DIRECTION: Partial<Record<CardId, keyof typeof SLIDE_ICON>> = {
  'slide-up': 'up',
  'slide-down': 'down',
  'slide-right': 'right',
  'slide-left': 'left',
  'slide-out-up': 'up',
  'slide-out-down': 'down',
  'slide-out-right': 'right',
  'slide-out-left': 'left',
}

/** The icon inside a card's square and an Order row's badge. */
function PresetIcon({ id, size }: { id: CardId; size: number }) {
  const direction = DIRECTION[id]
  if (direction) {
    const Icon = SLIDE_ICON[direction]
    return <Icon size={size} weight="Outline" aria-hidden />
  }
  if (id === 'grow' || id === 'grow-out')
    return <Maximize size={size} weight="Outline" aria-hidden />
  if (id === 'shrink' || id === 'shrink-out')
    return <Minimize size={size} weight="Outline" aria-hidden />
  return null
}

/** The ghost sits behind, on the side the square comes from or moves away from. */
const GHOST_OFFSET = { up: '0 6px', down: '0 -6px', left: '6px 0', right: '-6px 0' }

/** Plays on the card's square on hover or focus: what the preset does. */
const PRESET_MOTION: Partial<Record<CardId, Keyframe[]>> = {
  'fade-in': [{ opacity: 0 }, { opacity: 1 }],
  'fade-out': [{ opacity: 1 }, { opacity: 0 }],
  'slide-up': [
    { opacity: 0, transform: 'translateY(60%)' },
    { opacity: 1, transform: 'none' },
  ],
  'slide-down': [
    { opacity: 0, transform: 'translateY(-60%)' },
    { opacity: 1, transform: 'none' },
  ],
  'slide-right': [
    { opacity: 0, transform: 'translateX(-60%)' },
    { opacity: 1, transform: 'none' },
  ],
  'slide-left': [
    { opacity: 0, transform: 'translateX(60%)' },
    { opacity: 1, transform: 'none' },
  ],
  'slide-out-up': [
    { opacity: 1, transform: 'none' },
    { opacity: 0, transform: 'translateY(-60%)' },
  ],
  'slide-out-down': [
    { opacity: 1, transform: 'none' },
    { opacity: 0, transform: 'translateY(60%)' },
  ],
  'slide-out-right': [
    { opacity: 1, transform: 'none' },
    { opacity: 0, transform: 'translateX(60%)' },
  ],
  'slide-out-left': [
    { opacity: 1, transform: 'none' },
    { opacity: 0, transform: 'translateX(-60%)' },
  ],
  grow: [
    { opacity: 0, transform: 'scale(0.85)' },
    { opacity: 1, transform: 'none' },
  ],
  shrink: [
    { opacity: 0, transform: 'scale(1.15)' },
    { opacity: 1, transform: 'none' },
  ],
  'grow-out': [
    { opacity: 1, transform: 'none' },
    { opacity: 0, transform: 'scale(1.15)' },
  ],
  'shrink-out': [
    { opacity: 1, transform: 'none' },
    { opacity: 0, transform: 'scale(0.85)' },
  ],
}

/** Strong ease-out (animate skill): previews should start fast, like the real thing. */
const PREVIEW_EASE = 'cubic-bezier(0.23, 1, 0.32, 1)'

function PresetCard({
  id,
  phase,
  selected,
  onSelect,
}: {
  id: CardId
  phase: AnimationPhase
  selected: boolean
  onSelect: () => void
}) {
  const square = useRef<HTMLSpanElement>(null)
  const { label, hint } = elementAnimationLabels[id]
  const direction = DIRECTION[id]

  const play = (fromPointer: boolean) => {
    const keyframes = PRESET_MOTION[id]
    const element = square.current
    if (!keyframes || !element) return
    if (fromPointer && !window.matchMedia('(hover: hover) and (pointer: fine)').matches)
      return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    element.animate(reduce ? [{ opacity: 0.4 }, { opacity: 1 }] : keyframes, {
      duration: 450,
      easing: PREVIEW_EASE,
    })
  }

  const fill =
    id === 'custom'
      ? 'var(--foreground-faint)'
      : id === 'fade-in'
        ? 'linear-gradient(to right, transparent, var(--phase) 70%)'
        : id === 'fade-out'
          ? 'linear-gradient(to right, var(--phase) 30%, transparent)'
          : 'var(--phase)'

  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      title={hint}
      onClick={onSelect}
      onPointerEnter={() => play(true)}
      onFocus={() => play(false)}
      style={phaseStyle(phase)}
      className={cn(
        'flex flex-col items-center gap-1.5 rounded-lg border p-2 text-[11px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        selected
          ? 'border-(--phase) bg-[color-mix(in_srgb,var(--phase)_10%,transparent)] text-foreground'
          : 'border-border text-foreground-muted hover:border-foreground-faint hover:text-foreground',
        id === 'custom' && 'border-dashed',
      )}
    >
      <span aria-hidden className="relative grid h-10 w-full place-items-center">
        {id === 'none' ? (
          <Slash size={18} className="text-foreground-faint" />
        ) : (
          <>
            {direction ? (
              <span
                className="absolute size-7 rounded-md bg-[color-mix(in_srgb,var(--phase)_25%,transparent)]"
                style={{ translate: GHOST_OFFSET[direction] }}
              />
            ) : null}
            <span
              ref={square}
              className="relative grid size-7 place-items-center rounded-md text-white"
              style={{ background: fill }}
            >
              <PresetIcon id={id} size={14} />
            </span>
          </>
        )}
      </span>
      {label}
    </button>
  )
}

// ---------------------------------------------------------------------------
// Order

const orderKey = (entry: { phase: AnimationPhase; nodeId: string }) =>
  `${entry.phase}:${entry.nodeId}`

/** What the row calls an element: its text for text, otherwise its name. */
function displayName(node: SceneNode | undefined) {
  if (!node) return 'Missing element'
  if (node.type === 'text') {
    const text = node.text.replace(/\s+/g, ' ').trim()
    if (text) return text
  }
  return node.name
}

function OrderSection({
  slide,
  order,
  selectedNodeId,
  onUpdateSlide,
  onShow,
  onPlayAll,
}: {
  slide: Slide
  order: AnimationOrderEntry[]
  selectedNodeId: string | null
  onUpdateSlide: AnimatePanelProps['onUpdateSlide']
  onShow: (entry: AnimationOrderEntry) => void
  onPlayAll: () => void
}) {
  // One list: enter animations, then exits. A row reorders within its own
  // group; dropped among the other group, it lands at its group's edge.
  const reorder = (keys: string[]) =>
    onUpdateSlide((current) =>
      (['enter', 'exit'] as const).reduce(
        (next, phase) =>
          keys
            .filter((key) => key.startsWith(`${phase}:`))
            .map((key) => key.slice(phase.length + 1))
            .reduce(
              (acc, nodeId, index) => moveAnimation(acc, nodeId, index, phase),
              next,
            ),
        current,
      ),
    )
  const byKey = new Map(order.map((entry) => [orderKey(entry), entry]))

  return (
    <section aria-labelledby="animate-order-heading" className="space-y-2">
      <div className="flex items-center justify-between">
        <PanelHeading id="animate-order-heading">Order</PanelHeading>
        <Button
          size="sm"
          variant="outline"
          disabled={order.length === 0}
          onClick={onPlayAll}
          className="h-7 gap-1.5 px-2.5"
        >
          <Play size={12} weight="Filled" aria-hidden />
          Preview
        </Button>
      </div>
      {order.length === 0 ? (
        <p className="text-xs leading-relaxed text-foreground-muted">
          Animations you add appear here in the order they play.
        </p>
      ) : (
        <>
          <AnimationOrderRoot
            value={order.map(orderKey)}
            labels={Object.fromEntries(
              order.map((entry) => [
                orderKey(entry),
                `${displayName(findNode(slide.root, entry.nodeId)?.node)}, ${elementAnimationLabels[entry.animation.preset].long}`,
              ]),
            )}
            onValueChange={reorder}
            aria-label="Animation order"
            aria-describedby="animate-order-help"
            className="space-y-1.5"
          >
            {({ order: keys }: { order: string[] }) =>
              keys.map((key, position) => {
                const entry = byKey.get(key)
                if (!entry) return null
                const group = order.filter((item) => item.phase === entry.phase)
                const index = group.findIndex((item) => item.nodeId === entry.nodeId)
                return (
                  <OrderRow
                    key={key}
                    orderKey={key}
                    number={position + 1}
                    entry={entry}
                    node={findNode(slide.root, entry.nodeId)?.node}
                    selected={entry.nodeId === selectedNodeId}
                    canMoveUp={index > 0}
                    canMoveDown={index < group.length - 1}
                    onMove={(delta) =>
                      onUpdateSlide((current) =>
                        moveAnimation(
                          current,
                          entry.nodeId,
                          index + delta,
                          entry.phase,
                        ),
                      )
                    }
                    onShow={() => onShow(entry)}
                  />
                )
              })
            }
          </AnimationOrderRoot>
          <p id="animate-order-help" className="sr-only">
            Drag an animation to change when it plays. With the keyboard, focus its
            grip, press Space, move it with the arrow keys and press Space again.
          </p>
        </>
      )}
    </section>
  )
}

function OrderRow({
  orderKey: key,
  number,
  entry,
  node,
  selected,
  canMoveUp,
  canMoveDown,
  onMove,
  onShow,
}: {
  orderKey: string
  number: number
  entry: AnimationOrderEntry
  node: SceneNode | undefined
  selected: boolean
  canMoveUp: boolean
  canMoveDown: boolean
  onMove: (delta: -1 | 1) => void
  onShow: () => void
}) {
  const name = displayName(node)
  const { animation, phase } = entry
  const summary = `${elementAnimationLabels[animation.preset].long} · ${animationStartLabels[animation.start]}`
  return (
    <AnimationOrderItem
      value={key}
      style={phaseStyle(phase)}
      className="group flex cursor-grab items-center gap-1.5 active:cursor-grabbing data-dragging:relative data-dragging:z-10 data-dragging:translate-x-[var(--drag-x,0)] data-dragging:translate-y-[var(--drag-y,0)]"
    >
      <AnimationOrderHandle
        value={key}
        className="grid h-8 w-4 shrink-0 cursor-grab place-items-center rounded text-foreground-faint hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Menu size={12} aria-hidden />
      </AnimationOrderHandle>
      <span className="w-4 shrink-0 text-right text-xs tabular-nums text-foreground-muted">
        {number}
      </span>
      <div
        className={cn(
          'flex min-w-0 flex-1 items-center gap-2 rounded-lg border bg-surface p-1.5 pr-2 transition-colors',
          'group-data-dragging:shadow-lg group-data-moving:ring-1 group-data-moving:ring-(--phase)',
          selected
            ? 'border-(--phase) bg-[color-mix(in_srgb,var(--phase)_6%,var(--surface))]'
            : 'border-border hover:border-foreground-faint',
        )}
      >
        <ElementThumbnail node={node} />
        <button
          type="button"
          onClick={onShow}
          title={`Select and play: ${name}`}
          className="min-w-0 flex-1 rounded text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="block truncate text-xs font-medium text-foreground">
            {name}
          </span>
          <span className="block truncate text-[10px] text-foreground-muted">
            {summary}
          </span>
        </button>
        <span className="hidden shrink-0 group-focus-within:flex group-hover:flex">
          <IconButton
            label={`Play ${name} earlier`}
            disabled={!canMoveUp}
            onClick={() => onMove(-1)}
          >
            <ArrowUp size={12} aria-hidden />
          </IconButton>
          <IconButton
            label={`Play ${name} later`}
            disabled={!canMoveDown}
            onClick={() => onMove(1)}
          >
            <ArrowDown size={12} aria-hidden />
          </IconButton>
        </span>
        <span
          aria-hidden
          title={PHASE_LABEL[phase]}
          className="grid size-6 shrink-0 place-items-center rounded-md text-white"
          style={{
            background:
              animation.preset === 'custom'
                ? 'var(--foreground-faint)'
                : 'var(--phase)',
          }}
        >
          <PresetIcon id={animation.preset} size={12} />
        </span>
      </div>
    </AnimationOrderItem>
  )
}

/** The element on its own, scaled to fit a small tile. */
function ElementThumbnail({ node }: { node: SceneNode | undefined }) {
  if (!node) {
    return <span aria-hidden className="h-7 w-10 shrink-0 rounded bg-surface-muted" />
  }
  const { x, y, width, height } = node.transform
  const still: SceneNode = {
    ...node,
    visible: true,
    transform: { ...node.transform, rotation: 0, opacity: 1, scale: 1 },
  }
  return (
    <svg
      aria-hidden
      viewBox={`${x} ${y} ${Math.max(width, 1)} ${Math.max(height, 1)}`}
      preserveAspectRatio="xMidYMid meet"
      className="h-7 w-10 shrink-0 rounded border border-border bg-white p-0.5"
    >
      <SvgScene nodes={[still]} />
    </svg>
  )
}

// ---------------------------------------------------------------------------
// Advanced: exact timing for the element's enter or exit animation. Edits here
// can turn a preset into "Custom", which is expected.

function AdvancedTiming({
  slide,
  nodeId,
  phase,
  onUpdateSlide,
}: {
  slide: Slide
  nodeId: string
  phase: AnimationPhase
  onUpdateSlide: AnimatePanelProps['onUpdateSlide']
}) {
  const inBlock = (track: AnimationTrack) =>
    track.targetNodeId === nodeId && (track.phase ?? 'enter') === phase
  const tracks = slide.timeline.tracks.filter(inBlock)
  const first = tracks[0]
  if (!first) return null
  // The travelling keyframe: the start of an entrance, the end of an exit.
  const moving = phase === 'exit' ? 1 : 0
  const motion = tracks.find(
    (track) => track.property === 'x' || track.property === 'y',
  )
  const distance = motion ? Math.abs(motion.keyframes[moving]?.value ?? 0) : null

  const updateTracks = (update: (track: AnimationTrack) => AnimationTrack) =>
    onUpdateSlide((current) => ({
      ...current,
      timeline: {
        ...current.timeline,
        tracks: current.timeline.tracks.map((track) =>
          inBlock(track) ? update(track) : track,
        ),
      },
    }))

  return (
    <div className="grid grid-cols-2 gap-2 rounded-md border border-border p-2.5">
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
      <label className="col-span-2 space-y-1 text-[10px] text-foreground-muted">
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
              track.property === 'x' || track.property === 'y'
                ? {
                    ...track,
                    keyframes: track.keyframes.map((keyframe, index) =>
                      index === moving
                        ? { ...keyframe, value: Math.sign(keyframe.value || 1) * value }
                        : keyframe,
                    ),
                  }
                : track,
            )
          }
        />
      ) : null}
      <p className="col-span-2 text-[10px] text-foreground-faint">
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
    <label className="space-y-1 text-[10px] text-foreground-muted">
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
    <h3 id={id} className={cn('truncate', panelStyles.sectionTitle)}>
      {children}
    </h3>
  )
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-1">
      <span className="text-xs text-foreground-muted">{label}</span>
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
  const selectedIndex = options.findIndex((option) => option.value === value)
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="relative isolate flex rounded-md border border-border bg-surface p-0.5"
    >
      <span
        aria-hidden="true"
        className="segmented-highlight pointer-events-none absolute bottom-0.5 left-0.5 top-0.5 z-0 rounded bg-foreground"
        style={{
          width: `calc((100% - 4px) / ${options.length})`,
          transform:
            selectedIndex < 0 ? 'translateX(0)' : `translateX(${selectedIndex * 100}%)`,
          visibility: selectedIndex < 0 ? 'hidden' : 'visible',
        }}
      />
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={option.value === value}
          onClick={() => onChange(option.value)}
          className={cn(
            'relative z-10 flex-1 rounded px-2 py-1 text-[11px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            option.value === value
              ? 'text-background'
              : 'text-foreground-muted hover:text-foreground',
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
      className="grid size-6 place-items-center rounded text-foreground-muted hover:bg-surface-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-30"
    >
      {children}
    </button>
  )
}
