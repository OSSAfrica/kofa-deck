import { useEffect, useState, type ReactNode } from 'react'
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from 'reicon-react'
import {
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
} from '@ui-sdk/react/collapsible'
import {
  DEFAULT_TRANSITION_MS,
  slideTransitionTypes,
  transitionDirections,
  type Slide,
  type SlideTransition,
  type SlideTransitionType,
  type TransitionDirection,
} from '@kofa/engine'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import {
  advancedLabels,
  animationSpeedLabels,
  directionLabels,
  formatDuration,
  slideTransitionLabels,
} from '@/lib/ui-copy'
import { cn } from '@/lib/utils'
import { panelStyles } from './panel-styles'
import { useAdvancedSection } from '@/state/advanced-sections'

const SPEED_MS = { slow: 1000, normal: DEFAULT_TRANSITION_MS, fast: 450 } as const
type Speed = keyof typeof SPEED_MS

const DIRECTION_ICONS: Record<TransitionDirection, typeof ArrowLeft> = {
  left: ArrowLeft,
  right: ArrowRight,
  up: ArrowUp,
  down: ArrowDown,
}

export type TransitionScope = 'slide' | 'deck'

export type TransitionControlProps = {
  /** The slide whose entrance "This slide" changes. */
  slide: Slide
  /** The deck default ("All slides"); undefined is automatic. */
  deckTransition: SlideTransition | undefined
  /** null clears: the slide follows All slides again, or the deck goes back to automatic. */
  onChange: (scope: TransitionScope, transition: SlideTransition | null) => void
}

/**
 * The slide transition picker (ADR 0011, ADR 0012): how a slide enters,
 * separate from element animations. "This slide" sets one slide's entrance;
 * "All slides" sets the deck default and clears each slide's own choice.
 * "Automatic" uses Smart move between linked slides and Push otherwise.
 */
export function TransitionControl({
  slide,
  deckTransition,
  onChange,
}: TransitionControlProps) {
  const [scope, setScope] = useState<TransitionScope>('slide')
  const chosen = scope === 'slide' ? slide.transition : deckTransition
  // A slide with no choice of its own follows All slides.
  const shown = chosen ?? (scope === 'slide' ? deckTransition : undefined)
  const setChosen = (transition: SlideTransition | null) => onChange(scope, transition)
  const [advanced, setAdvanced] = useAdvancedSection('transition.timing')
  const type: SlideTransitionType | 'auto' = chosen?.type ?? 'auto'
  const autoLabel = scope === 'slide' && deckTransition ? 'Same as all' : 'Automatic'
  const autoHint =
    scope === 'slide' && deckTransition
      ? `Use the All slides choice: ${slideTransitionLabels[deckTransition.type].label}`
      : 'Smart move between linked slides, Push otherwise'
  const direction = chosen?.direction ?? shown?.direction ?? 'left'
  const durationMs = chosen?.durationMs ?? shown?.durationMs ?? DEFAULT_TRANSITION_MS
  const speed = (Object.keys(SPEED_MS) as Speed[]).find(
    (key) => SPEED_MS[key] === durationMs,
  )

  const update = (patch: Partial<SlideTransition>) => {
    if (type === 'auto' && !patch.type) return
    setChosen({
      type: type === 'auto' ? 'push' : type,
      direction,
      durationMs,
      // Keep a Smart move's matching choice when speed or timing changes.
      ...(chosen?.match ? { match: chosen.match } : {}),
      ...patch,
    })
  }

  return (
    <div className="flex flex-col gap-3 text-[var(--foreground)]">
      <div
        role="radiogroup"
        aria-label="Apply the transition to"
        className="relative isolate flex rounded-md border border-[var(--border)] p-0.5"
      >
        <span
          aria-hidden="true"
          className="segmented-highlight pointer-events-none absolute bottom-0.5 left-0.5 top-0.5 z-0 w-[calc((100%-4px)/2)] rounded bg-[var(--foreground)]"
          style={{
            transform: scope === 'deck' ? 'translateX(100%)' : 'translateX(0)',
          }}
        />
        {(
          [
            ['slide', 'This slide'],
            ['deck', 'All slides'],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={scope === value}
            onClick={() => setScope(value)}
            className={cn(
              'relative z-10 flex-1 rounded px-2 py-1 text-[11px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]',
              scope === value
                ? 'text-[var(--background)]'
                : 'text-[var(--foreground-muted)] hover:text-[var(--foreground)]',
            )}
          >
            {label}
          </button>
        ))}
      </div>
      <div
        role="radiogroup"
        aria-label="Slide transition"
        className="grid grid-cols-3 gap-2"
      >
        <TransitionCard
          id="auto"
          label={autoLabel}
          hint={autoHint}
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

      {type === 'smart-move' ? (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-3">
            <span className={panelStyles.fieldLabel}>Match layers automatically</span>
            <Switch
              aria-label="Match layers automatically"
              checked={(chosen?.match ?? 'auto') === 'auto'}
              onCheckedChange={(on) => update({ match: on ? 'auto' : 'manual' })}
            />
          </div>
          <p className={panelStyles.helper}>
            {(chosen?.match ?? 'auto') === 'auto'
              ? 'Layers with the same text, picture or name morph without linking. Layers you link yourself always pair.'
              : 'Only layers you link in the Continuity section morph; the rest fade.'}
          </p>
        </div>
      ) : null}

      {type !== 'auto' && type !== 'none' ? (
        <Row label="Speed">
          <div
            role="radiogroup"
            aria-label="Transition speed"
            className="relative isolate flex rounded-md border border-[var(--border)] p-0.5"
          >
            <span
              aria-hidden="true"
              className="segmented-highlight pointer-events-none absolute bottom-0.5 left-0.5 top-0.5 z-0 w-[calc((100%-4px)/3)] rounded bg-[var(--foreground)]"
              style={{
                visibility: speed ? 'visible' : 'hidden',
                transform:
                  speed === 'normal'
                    ? 'translateX(100%)'
                    : speed === 'fast'
                      ? 'translateX(200%)'
                      : 'translateX(0)',
              }}
            />
            {(Object.keys(SPEED_MS) as Speed[]).map((key) => (
              <button
                key={key}
                type="button"
                role="radio"
                aria-checked={speed === key}
                onClick={() => update({ durationMs: SPEED_MS[key] })}
                className={cn(
                  'relative z-10 flex-1 rounded px-2 py-1 text-[11px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]',
                  speed === key
                    ? 'text-[var(--background)]'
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
        <Collapsible open={advanced} onOpenChange={setAdvanced}>
          <CollapsibleTrigger className="self-start text-[11px] font-medium text-[var(--foreground-muted)] underline-offset-2 hover:text-[var(--foreground)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]">
            {advanced ? advancedLabels.hide : advancedLabels.show}
          </CollapsibleTrigger>
          <CollapsiblePanel className="h-[var(--collapsible-panel-height)] overflow-hidden transition-[height] duration-200 ease-[var(--ease-out)] data-[starting-style]:h-0 data-[ending-style]:h-0">
            <div className="pt-3">
              <DurationField
                value={durationMs}
                onCommit={(ms) => update({ durationMs: ms })}
              />
            </div>
          </CollapsiblePanel>
        </Collapsible>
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
    <label className={panelStyles.field}>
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
      <span className={panelStyles.fieldLabel}>{label}</span>
      {children}
    </div>
  )
}
