import {
  Children,
  Fragment,
  isValidElement,
  useEffect,
  useId,
  useState,
  type ReactNode,
} from 'react'
import { Input } from '@/components/ui/input'
import { Slider } from '@/components/ui/slider'
import { cn } from '@/lib/utils'

/**
 * Building blocks for the right-hand property panels, so every panel shares
 * one rhythm and type hierarchy: a section title, then fields whose labels
 * never wrap, with controls that fit the default sidebar width.
 */

export function PanelSection({
  title,
  children,
  className,
}: {
  title: string
  children: ReactNode
  className?: string
}) {
  const id = useId()
  if (!hasPanelContent(children)) return null

  return (
    <section
      aria-labelledby={id}
      className={cn(
        'space-y-3 border-t border-[var(--border)] pt-4 first:border-t-0 first:pt-0',
        className,
      )}
    >
      <h3 id={id} className="text-[13px] font-semibold text-[var(--foreground)]">
        {title}
      </h3>
      {children}
    </section>
  )
}

function hasPanelContent(children: ReactNode): boolean {
  return Children.toArray(children).some((child) => {
    if (isValidElement(child) && child.type === Fragment) {
      return hasPanelContent((child.props as { children?: ReactNode }).children)
    }
    return child !== ''
  })
}

/** A label above its control: for wide controls (selects, text areas, rows of buttons). */
export function Field({
  label,
  children,
  className,
}: {
  label: string
  children: ReactNode
  className?: string
}) {
  return (
    <div className={cn('grid min-w-0 gap-1.5', className)}>
      <span className="text-[11px] font-medium text-[var(--foreground-muted)]">
        {label}
      </span>
      {children}
    </div>
  )
}

/** A label beside its control: for compact controls (switches, swatches, short numbers). */
export function InlineField({
  label,
  children,
  className,
}: {
  label: string
  children: ReactNode
  className?: string
}) {
  return (
    <div className={cn('flex min-w-0 items-center justify-between gap-3', className)}>
      <span className="shrink-0 whitespace-nowrap text-xs text-[var(--foreground)]">
        {label}
      </span>
      <div className="flex min-w-0 items-center justify-end">{children}</div>
    </div>
  )
}

/** Opacity as a slider and a percentage box on one row (0 to 1 in, 0 to 1 out). */
export function OpacityField({
  label = 'Opacity',
  value,
  mixed = false,
  onChange,
  onChangeStart,
}: {
  label?: string
  value: number
  mixed?: boolean
  onChange: (value: number) => void
  onChangeStart?: () => void
}) {
  const percent = Math.round(value * 100)
  const [draft, setDraft] = useState(mixed ? '' : String(percent))
  useEffect(() => setDraft(mixed ? '' : String(percent)), [mixed, percent])
  const commit = () => {
    const next = Number.parseFloat(draft)
    if (Number.isFinite(next)) onChange(Math.min(100, Math.max(0, next)) / 100)
    else setDraft(mixed ? '' : String(percent))
  }
  return (
    <Field label={label}>
      <div className="flex items-center gap-3">
        <Slider
          aria-label={label}
          min={0}
          max={100}
          step={1}
          value={[percent]}
          onValueChange={([next]) => onChange(next! / 100)}
          onPointerDown={onChangeStart}
          onKeyDown={onChangeStart}
          className="flex-1"
        />
        <label className="relative w-[4.25rem] shrink-0">
          <span className="sr-only">{label} percentage</span>
          <Input
            inputMode="numeric"
            value={draft}
            placeholder={mixed ? 'Mixed' : undefined}
            onFocus={onChangeStart}
            onChange={(event) => setDraft(event.currentTarget.value)}
            onBlur={commit}
            onKeyDown={(event) => {
              if (event.key === 'Enter') commit()
            }}
            className="h-8 pr-6 text-right text-xs tabular-nums"
          />
          <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-xs text-[var(--foreground-muted)]">
            %
          </span>
        </label>
      </div>
    </Field>
  )
}

export type ShadowPreset = 'none' | 'soft' | 'regular' | 'retro'
const SHADOW_CARDS: { id: ShadowPreset; label: string; shadow: string }[] = [
  { id: 'none', label: 'None', shadow: 'none' },
  { id: 'soft', label: 'Soft', shadow: '0 4px 10px rgba(40,41,37,0.18)' },
  { id: 'regular', label: 'Regular', shadow: '0 2px 4px rgba(40,41,37,0.3)' },
  { id: 'retro', label: 'Retro', shadow: '3px 3px 0 rgba(40,41,37,0.55)' },
]

/** Shadow presets as cards that preview their own shadow, plus a strength slider. */
export function ShadowField({
  preset,
  mixed = false,
  strength,
  onChange,
  onChangeStart,
}: {
  preset: ShadowPreset
  mixed?: boolean
  strength: number
  onChange: (shadow: { preset: ShadowPreset; strength: number }) => void
  onChangeStart?: () => void
}) {
  return (
    <Field label={mixed ? 'Shadow · mixed' : 'Shadow'}>
      <div role="radiogroup" aria-label="Shadow" className="grid grid-cols-4 gap-1.5">
        {SHADOW_CARDS.map(({ id, label, shadow }) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={!mixed && preset === id}
            onClick={() => {
              onChangeStart?.()
              onChange({ preset: id, strength })
            }}
            className={cn(
              'flex flex-col items-center gap-1.5 rounded-md border px-1 py-2 text-[11px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]',
              !mixed && preset === id
                ? 'border-[var(--accent)] bg-[color-mix(in_srgb,var(--accent)_7%,transparent)] text-[var(--foreground)]'
                : 'border-transparent text-[var(--foreground-muted)] hover:bg-[var(--surface-muted)]',
            )}
          >
            <span
              aria-hidden
              className="relative grid size-6 place-items-center rounded-[5px] border border-[var(--border)] bg-white"
              style={{ boxShadow: shadow }}
            >
              {id === 'none' ? (
                <span className="h-px w-4 rotate-[-45deg] bg-[var(--foreground-faint)]" />
              ) : null}
            </span>
            {label}
          </button>
        ))}
      </div>
      {mixed || preset !== 'none' ? (
        <div className="flex items-center gap-3 pt-1">
          <span className="w-14 shrink-0 text-[11px] text-[var(--foreground-muted)]">
            Strength
          </span>
          <Slider
            aria-label="Shadow strength"
            min={0}
            max={100}
            value={[strength]}
            onValueChange={([value]) => onChange({ preset, strength: value! })}
            onPointerDown={onChangeStart}
            onKeyDown={onChangeStart}
            className="flex-1"
          />
        </div>
      ) : null}
    </Field>
  )
}
