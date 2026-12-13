import { useEffect, useState, type ReactNode } from 'react'
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from 'reicon-react'
// TODO: import from '@kofa/engine' once index.ts re-exports slide-transitions.ts.
import {
  DEFAULT_TRANSITION_MS,
  slideTransitionTypes,
  transitionDirections,
  type SlideTransition,
  type SlideTransitionType,
  type TransitionDirection,
} from '../../../../../../packages/engine/src/slide-transitions.ts'
import { Input } from '@/components/ui/input'
import {
  advancedLabels,
  animationSpeedLabels,
  directionLabels,
  formatDuration,
  slideTransitionLabels,
} from '@/lib/ui-copy'
import { useDeckTransition } from '@/lib/presentation/transition-setting'
import { cn } from '@/lib/utils'
import { useAdvancedSection } from '@/state/advanced-sections'

const SPEED_MS = { slow: 1000, normal: DEFAULT_TRANSITION_MS, fast: 450 } as const
type Speed = keyof typeof SPEED_MS

const DIRECTION_ICONS: Record<TransitionDirection, typeof ArrowLeft> = {
  left: ArrowLeft,
  right: ArrowRight,
  up: ArrowUp,
  down: ArrowDown,
}

/**
 * The slide transition picker for the bottom bar (ADR 0012): how one slide
 * changes to the next, separate from element animations. Deck-wide for now
 * (stored on this device per deck); per slide after the ADR 0011 schema bump.
 * "Automatic" uses Smart move between linked slides and Push otherwise.
 */
export function TransitionControl({ deckId }: { deckId: string }) {
  const [chosen, setChosen] = useDeckTransition(deckId)
  const [advanced, , toggleAdvanced] = useAdvancedSection('transition.timing')
  const type: SlideTransitionType | 'auto' = chosen?.type ?? 'auto'
  const direction = chosen?.direction ?? 'left'
  const durationMs = chosen?.durationMs ?? DEFAULT_TRANSITION_MS
  const speed = (Object.keys(SPEED_MS) as Speed[]).find(
    (key) => SPEED_MS[key] === durationMs,
  )

  const update = (patch: Partial<SlideTransition>) => {
    if (type === 'auto' && !patch.type) return
    setChosen({
      type: type === 'auto' ? 'push' : type,
      direction,
      durationMs,
      ...patch,
    })
  }

  return (
    <div className="flex flex-col gap-3 text-[var(--foreground)]">
      <div
        role="radiogroup"
        aria-label="Slide transition"
        className="grid grid-cols-3 gap-2"
      >
        <TransitionCard
          id="auto"
          label="Automatic"
          hint="Smart move between linked slides, Push otherwise"
          selected={type === 'auto'}
          onSelect={() => setChosen(null)}
        />
        {slideTransitionTypes.map((id) => (
          <TransitionCard
            key={id}
            id={id}
            label={slideTransitionLabels[id].label}
            hint={slideTransitionLabels[id].hint}
            selected={type === id}
            onSelect={() => update({ type: id })}
          />
        ))}
      </div>

      {type === 'push' || type === 'cover' ? (
        <Row label="Direction">
          <div role="radiogroup" aria-label="Direction" className="flex gap-1">
            {transitionDirections.map((value) => {
              const Icon = DIRECTION_ICONS[value]
              return (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={direction === value}
                  aria-label={directionLabels[value]}
                  title={directionLabels[value]}
                  onClick={() => update({ direction: value })}
                  className={cn(
                    'grid size-8 place-items-center rounded-md border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]',
                    direction === value
                      ? 'border-[var(--accent)] bg-[var(--accent)]/[0.06] text-[var(--foreground)]'
                      : 'border-[var(--border)] text-[var(--foreground-muted)] hover:text-[var(--foreground)]',
                  )}
                >
                  <Icon size={14} aria-hidden />
                </button>
              )
            })}
          </div>
        </Row>
      ) : null}

      {type !== 'auto' && type !== 'none' ? (
        <Row label="Speed">
          <div
            role="radiogroup"
            aria-label="Transition speed"
            className="flex rounded-md border border-[var(--border)] p-0.5"
          >
            {(Object.keys(SPEED_MS) as Speed[]).map((key) => (
              <button
                key={key}
                type="button"
                role="radio"
                aria-checked={speed === key}
                onClick={() => update({ durationMs: SPEED_MS[key] })}
                className={cn(
                  'flex-1 rounded px-2 py-1 text-[11px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]',
                  speed === key
                    ? 'bg-[var(--foreground)] text-[var(--background)]'
                    : 'text-[var(--foreground-muted)] hover:text-[var(--foreground)]',
                )}
              >
                {animationSpeedLabels[key]}
              </button>
            ))}
          </div>
        </Row>
      ) : null}

      {type !== 'auto' && type !== 'none' ? (
        <>
          <button
            type="button"
            aria-expanded={advanced}
            onClick={toggleAdvanced}
            className="self-start text-[11px] font-medium text-[var(--foreground-muted)] underline-offset-2 hover:text-[var(--foreground)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
          >
            {advanced ? advancedLabels.hide : advancedLabels.show}
          </button>
          {advanced ? (
            <DurationField
              value={durationMs}
              onCommit={(ms) => update({ durationMs: ms })}
            />
          ) : null}
        </>
      ) : null}
    </div>
  )
}

/** A miniature of two slides acting out the transition, on hover or focus. */
const CARD_MOTION: Record<string, { outgoing: Keyframe[]; incoming: Keyframe[] }> = {
  push: {
    outgoing: [{ transform: 'translateX(0)' }, { transform: 'translateX(-100%)' }],
    incoming: [{ transform: 'translateX(100%)' }, { transform: 'translateX(0)' }],
  },
  cover: {
    outgoing: [{ transform: 'translateX(0)' }, { transform: 'translateX(0)' }],
    incoming: [{ transform: 'translateX(100%)' }, { transform: 'translateX(0)' }],
  },
  fade: {
    outgoing: [{ opacity: 1 }, { opacity: 1 }],
    incoming: [{ opacity: 0 }, { opacity: 1 }],
  },
  'smart-move': {
    outgoing: [{ opacity: 1 }, { opacity: 1 }],
    incoming: [
      { transform: 'translate(-60%, 40%) scale(0.6)' },
      { transform: 'translate(0, 0) scale(1)' },
    ],
  },
}

function TransitionCard({
  id,
  label,
  hint,
  selected,
  onSelect,
}: {
  id: SlideTransitionType | 'auto'
  label: string
  hint: string
  selected: boolean
  onSelect: () => void
}) {
  const [outgoing, setOutgoing] = useState<HTMLSpanElement | null>(null)
  const [incoming, setIncoming] = useState<HTMLSpanElement | null>(null)

  // Explains the transition by acting it out: real hover or keyboard focus
  // only; opacity only under reduced motion.
  const play = (fromPointer: boolean) => {
    const motion = CARD_MOTION[id]
    if (!motion || !outgoing || !incoming) return
    if (fromPointer && !window.matchMedia('(hover: hover) and (pointer: fine)').matches)
      return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const options = { duration: 600, easing: 'cubic-bezier(0.77, 0, 0.175, 1)' }
    if (reduce) {
      incoming.animate([{ opacity: 0 }, { opacity: 1 }], options)
      return
    }
    outgoing.animate(motion.outgoing, options)
    incoming.animate(motion.incoming, options)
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
        'flex flex-col items-center gap-1.5 rounded-md border p-2 text-[11px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]',
        selected
          ? 'border-[var(--accent)] bg-[var(--accent)]/[0.06] text-[var(--foreground)]'
          : 'border-[var(--border)] text-[var(--foreground-muted)] hover:border-[var(--foreground-faint)] hover:text-[var(--foreground)]',
      )}
    >
      <span
        aria-hidden
        className="relative h-9 w-full overflow-hidden rounded-sm bg-[var(--surface-muted)]"
      >
        <span
          ref={setOutgoing}
          className="absolute inset-1.5 rounded-[2px] bg-[var(--foreground-faint)]/50"
        />
        {id !== 'none' && id !== 'auto' ? (
          <span
            ref={setIncoming}
            className="absolute inset-1.5 rounded-[2px] bg-[var(--accent)]"
            style={{
              opacity: id === 'fade' ? 0 : undefined,
              transform:
                id === 'push' || id === 'cover' ? 'translateX(100%)' : undefined,
            }}
          />
        ) : null}
        {id === 'auto' ? (
          <span className="absolute inset-0 grid place-items-center text-[9px] font-medium text-[var(--foreground-muted)]">
            Auto
          </span>
        ) : null}
      </span>
      {label}
    </button>
  )
}

function DurationField({
  value,
  onCommit,
}: {
  value: number
  onCommit: (ms: number) => void
}) {
  const [draft, setDraft] = useState(String(value / 1000))
  useEffect(() => setDraft(String(value / 1000)), [value])
  const commit = () => {
    const seconds = Number(draft)
    if (Number.isFinite(seconds) && seconds >= 0.1 && seconds <= 5)
      onCommit(Math.round(seconds * 1000))
    else setDraft(String(value / 1000))
  }
  return (
    <label className="space-y-1 text-[10px] text-[var(--foreground-muted)]">
      <span>Duration (s) · Normal is {formatDuration(DEFAULT_TRANSITION_MS)}</span>
      <Input
        type="number"
        inputMode="decimal"
        min={0.1}
        max={5}
        step={0.05}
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

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-[10px] text-[var(--foreground-muted)]">{label}</span>
      {children}
    </div>
  )
}
