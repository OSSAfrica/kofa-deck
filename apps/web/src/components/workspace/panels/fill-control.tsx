import { isGradientFill, type Fill, type GradientFill } from '@kofa/engine'
import { ColorPicker } from '@/components/ui/color-picker'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Field } from './panel-parts'
import { Button } from '@/components/ui/button'

const STARTER = ['#c66a4e', '#f8d5b4']

export function FillControl({
  label = 'Fill',
  value,
  onChange,
  onFocus,
}: {
  label?: string
  value: Fill
  onChange: (fill: Fill) => void
  onFocus?: () => void
}) {
  const gradient = isGradientFill(value) ? value : undefined
  const type = gradient?.type ?? 'solid'
  const setType = (next: string) => {
    if (next === 'solid') {
      onChange(
        typeof value === 'string' ? value : (value.stops[0]?.color ?? STARTER[0]!),
      )
      return
    }
    const colors =
      typeof value === 'string' && value !== 'transparent'
        ? [value, STARTER[1]!]
        : STARTER
    onChange({
      type: next as GradientFill['type'],
      angle: 0,
      stops: colors.map((color, index) => ({ color, offset: index ? 100 : 0 })),
    })
  }
  const updateGradient = (patch: Partial<GradientFill>) => {
    if (gradient) onChange({ ...gradient, ...patch })
  }

  return (
    <div className="min-w-0 space-y-2">
      <Field label={label}>
        <Select value={type} onValueChange={(next) => next && setType(next)}>
          <SelectTrigger
            aria-label={`${label} type`}
            className="h-8 w-full text-xs"
            onFocus={onFocus}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="solid">Solid</SelectItem>
            <SelectItem value="linear">Linear gradient</SelectItem>
            <SelectItem value="radial">Radial gradient</SelectItem>
          </SelectContent>
        </Select>
      </Field>
      {gradient ? (
        <>
          {gradient.type === 'linear' ? (
            <label className="flex items-center justify-between gap-2 text-xs">
              <span>Angle</span>
              <div className="flex items-center gap-1.5">
                <Input
                  aria-label={`${label} angle`}
                  type="number"
                  min={0}
                  max={359}
                  value={gradient.angle}
                  onFocus={onFocus}
                  onChange={(event) =>
                    updateGradient({
                      angle: ((Number(event.currentTarget.value) % 360) + 360) % 360,
                    })
                  }
                  className="h-8 w-16 text-xs tabular-nums"
                />
                <span className="text-[var(--foreground-muted)]">°</span>
              </div>
            </label>
          ) : null}
          <div className="space-y-2">
            {gradient.stops.map((stop, index) => (
              <div key={index} className="flex min-w-0 items-center gap-2">
                <ColorPicker
                  compact
                  label={`${label} stop ${index + 1} color`}
                  value={stop.color}
                  onFocus={onFocus}
                  onChange={(color) => {
                    const stops = gradient.stops.map((item, itemIndex) =>
                      itemIndex === index ? { ...item, color } : item,
                    )
                    updateGradient({ stops })
                  }}
                />
                <Input
                  aria-label={`${label} stop ${index + 1} position`}
                  type="number"
                  min={0}
                  max={100}
                  value={stop.offset}
                  onChange={(event) => {
                    const offset = Math.max(
                      0,
                      Math.min(100, Number(event.currentTarget.value) || 0),
                    )
                    const stops = gradient.stops
                      .map((item, itemIndex) =>
                        itemIndex === index ? { ...item, offset } : item,
                      )
                      .sort((a, b) => a.offset - b.offset)
                    updateGradient({ stops })
                  }}
                  className="h-8 min-w-0 flex-1 text-xs tabular-nums"
                  onFocus={onFocus}
                />
                <span className="text-xs text-[var(--foreground-muted)]">%</span>
                {gradient.stops.length > 2 ? (
                  <button
                    type="button"
                    aria-label={`Remove color stop ${index + 1}`}
                    onClick={() =>
                      updateGradient({
                        stops: gradient.stops.filter(
                          (_, itemIndex) => itemIndex !== index,
                        ),
                      })
                    }
                    className="grid size-7 shrink-0 place-items-center rounded text-sm text-[var(--foreground-muted)] hover:bg-[var(--surface-muted)]"
                  >
                    ×
                  </button>
                ) : null}
              </div>
            ))}
          </div>
          {gradient.stops.length < 8 ? (
            <Button
              type="button"
              variant="outline"
              className="h-7 w-full text-[11px]"
              onClick={() =>
                updateGradient({
                  stops: [
                    ...gradient.stops,
                    { color: gradient.stops.at(-1)?.color ?? STARTER[1]!, offset: 100 },
                  ],
                })
              }
            >
              Add color stop
            </Button>
          ) : null}
        </>
      ) : (
        <ColorPicker
          label={label}
          value={
            typeof value === 'string' && value !== 'transparent' ? value : '#ffffff'
          }
          onFocus={onFocus}
          onChange={(color) => onChange(color)}
        />
      )}
    </div>
  )
}
