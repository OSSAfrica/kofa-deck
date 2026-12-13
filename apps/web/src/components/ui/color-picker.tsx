import { ColorPicker as ArkColorPicker, parseColor } from '@ark-ui/react/color-picker'
import { Portal } from '@ark-ui/react/portal'
import { cn } from '@/lib/utils'

const PRESET_COLORS = [
  ['Ink', '#282925'],
  ['Paper', '#f8f7f4'],
  ['Terracotta', '#c66a4e'],
  ['Sand', '#d5a17f'],
  ['Sunshine', '#fff099'],
  ['Blush', '#ffc4b2'],
  ['Lilac', '#e7baff'],
  ['Sky', '#b6d8ff'],
  ['Mint', '#a9e9c2'],
] as const

/** A shadcn-styled Ark color picker with an editable hex value and visual controls. */
export function ColorPicker({
  label,
  value,
  onChange,
  className,
  disabled = false,
  onFocus,
}: {
  label: string
  value: string
  onChange: (hex: string) => void
  className?: string
  disabled?: boolean
  onFocus?: () => void
}) {
  return (
    <ArkColorPicker.Root
      value={parseColor(value)}
      disabled={disabled}
      format="hsla"
      onValueChange={({ valueAsString }) =>
        onChange(parseColor(valueAsString).toString('hexa'))
      }
      positioning={{ placement: 'bottom-start', gutter: 8 }}
      className={cn('relative', className)}
    >
      <ArkColorPicker.Control className="flex items-center gap-2">
        <ArkColorPicker.Trigger
          aria-label={`${label} picker`}
          onFocus={onFocus}
          className="grid size-9 shrink-0 place-items-center rounded-md border border-[var(--border)] bg-[var(--surface)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
        >
          <ArkColorPicker.ValueSwatch className="size-6 rounded-sm border border-black/10" />
        </ArkColorPicker.Trigger>
        <ArkColorPicker.ChannelInput
          channel="hex"
          aria-label={label}
          onFocus={onFocus}
          className="h-9 min-w-0 flex-1 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 font-mono text-xs uppercase outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
        />
      </ArkColorPicker.Control>

      <Portal>
        <ArkColorPicker.Positioner className="z-[100]">
          <ArkColorPicker.Content className="w-64 space-y-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 text-[var(--foreground)] shadow-xl">
            <ArkColorPicker.Area className="relative h-36 overflow-hidden rounded-md">
              <ArkColorPicker.AreaBackground className="absolute inset-0" />
              <ArkColorPicker.AreaThumb className="absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_1px_5px_rgba(0,0,0,.5)] outline-none" />
            </ArkColorPicker.Area>

            <ArkColorPicker.View format="hsla" className="space-y-3">
              <ArkColorPicker.ChannelSlider channel="hue" className="relative h-3">
                <ArkColorPicker.ChannelSliderTrack className="absolute inset-0 rounded-full bg-[linear-gradient(to_right,#f00,#ff0,#0f0,#0ff,#00f,#f0f,#f00)]" />
                <ArkColorPicker.ChannelSliderThumb className="absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow outline-none" />
              </ArkColorPicker.ChannelSlider>
              <ArkColorPicker.ChannelSlider channel="alpha" className="relative h-3">
                <ArkColorPicker.ChannelSliderTrack className="absolute inset-0 rounded-full bg-[linear-gradient(to_right,transparent,currentColor)]">
                  <ArkColorPicker.TransparencyGrid
                    className="absolute inset-0 -z-10 rounded-full"
                    size="6px"
                  />
                </ArkColorPicker.ChannelSliderTrack>
                <ArkColorPicker.ChannelSliderThumb className="absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow outline-none" />
              </ArkColorPicker.ChannelSlider>
            </ArkColorPicker.View>

            <div
              className="flex flex-wrap gap-2"
              role="group"
              aria-label="Color presets"
            >
              {PRESET_COLORS.map(([name, color]) => (
                <button
                  key={name}
                  type="button"
                  aria-label={name}
                  title={name}
                  onClick={() => onChange(color)}
                  className="size-6 rounded-full border border-black/10 outline-none transition-transform hover:scale-110 focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                  style={{ backgroundColor: color }}
                />
              ))}
            </div>

            <ArkColorPicker.ChannelInput
              channel="hex"
              aria-label={`${label} hex`}
              onFocus={onFocus}
              className="h-9 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 font-mono text-xs uppercase outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
            />
          </ArkColorPicker.Content>
        </ArkColorPicker.Positioner>
      </Portal>
    </ArkColorPicker.Root>
  )
}
