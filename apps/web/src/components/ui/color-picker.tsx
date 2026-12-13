import {
  ColorPicker as ColorPickerRoot,
  ColorPickerArea,
  ColorPickerAreaThumb,
  ColorPickerChannelInput,
  ColorPickerEyeDropper,
  ColorPickerInput,
  ColorPickerSlider,
  ColorPickerSliderThumb,
  ColorPickerSwatch,
  ColorPickerSwatches,
  ColorPickerSwatchItem,
} from '@ui-sdk/react/color-picker'
import { Popover, PopoverContent, PopoverTrigger } from '@ui-sdk/react/popover'
import { Dropper } from 'reicon-react'
import { cn } from '@/lib/utils'

const PRESET_COLORS = [
  '#282925',
  '#f8f7f4',
  '#c66a4e',
  '#d5a17f',
  '#fff099',
  '#ffc4b2',
  '#e7baff',
  '#cfc5ff',
  '#b6d8ff',
  '#a9e9c2',
]

export function ColorPicker({
  label,
  value,
  onChange,
  className,
  disabled = false,
  onFocus,
  compact = false,
}: {
  label: string
  value: string
  onChange: (hex: string) => void
  className?: string
  disabled?: boolean
  onFocus?: () => void
  /** Only the swatch: for tight rows. The hex field is still in the popover. */
  compact?: boolean
}) {
  return (
    <ColorPickerRoot
      aria-label={label}
      value={value}
      onValueChange={onChange}
      space="hsl"
      format="hex"
      disabled={disabled}
      className={cn('relative', className)}
    >
      <div className="flex min-w-0 items-center gap-2">
        <Popover>
          <PopoverTrigger
            type="button"
            aria-label={`${label} picker`}
            disabled={disabled}
            onFocus={onFocus}
            className="grid size-9 shrink-0 place-items-center rounded-md border border-[var(--border)] bg-[var(--surface)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] disabled:pointer-events-none disabled:opacity-50"
          >
            <ColorPickerSwatch className="size-6 rounded-sm border border-black/10 bg-[var(--color-picker-color)]" />
          </PopoverTrigger>
          <PopoverContent
            side="bottom"
            align="start"
            sideOffset={8}
            className="z-[100] w-64 space-y-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 text-[var(--foreground)] shadow-xl"
          >
            <ColorPickerArea className="relative h-36 touch-none rounded-md bg-[var(--color-area-background)]">
              <ColorPickerAreaThumb className="absolute left-[calc(var(--area-x)*100%)] top-[calc((1-var(--area-y))*100%)] size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-[var(--color-picker-color)] shadow-[0_1px_5px_rgba(0,0,0,.5)] outline-none" />
            </ColorPickerArea>

            <div className="space-y-3">
              <ColorSlider channel="hue" />
              <ColorSlider channel="alpha" />
            </div>

            <div className="grid grid-cols-4 gap-2">
              <ChannelInput channel="hue" label="Hue" />
              <ChannelInput channel="saturation" label="Saturation" />
              <ChannelInput channel="lightness" label="Lightness" />
              <ChannelInput channel="alpha" label="Opacity" />
            </div>

            <ColorPickerSwatches
              aria-label="Color presets"
              className="flex flex-wrap gap-2"
            >
              {PRESET_COLORS.map((color) => (
                <ColorPickerSwatchItem
                  key={color}
                  value={color}
                  aria-label={color}
                  title={color}
                  className="size-6 rounded-full border border-black/10 bg-[var(--color-picker-color)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] data-selected:ring-2 data-selected:ring-[var(--ring)] data-selected:ring-offset-2"
                />
              ))}
            </ColorPickerSwatches>

            <div className="flex items-center gap-2">
              <ColorPickerInput
                aria-label={label}
                onFocus={onFocus}
                className="h-9 min-w-0 flex-1 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 font-mono text-xs uppercase outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
              />
              <ColorPickerEyeDropper
                aria-label="Pick color from screen"
                className="grid size-9 shrink-0 place-items-center rounded-md border border-[var(--border)] outline-none hover:bg-[var(--surface-muted)] focus-visible:ring-2 focus-visible:ring-[var(--ring)] data-unsupported:hidden"
              >
                <Dropper size={16} weight="Outline" aria-hidden="true" />
              </ColorPickerEyeDropper>
            </div>
          </PopoverContent>
        </Popover>

        {compact ? null : (
          <ColorPickerInput
            aria-label={label}
            onFocus={onFocus}
            className="h-9 min-w-0 flex-1 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 font-mono text-xs uppercase outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] disabled:opacity-50"
          />
        )}
      </div>
    </ColorPickerRoot>
  )
}

function ColorSlider({ channel }: { channel: 'hue' | 'alpha' }) {
  return (
    <ColorPickerSlider
      channel={channel}
      aria-label={channel === 'hue' ? 'Hue' : 'Opacity'}
      className="relative h-3 rounded-full bg-[var(--color-slider-background)]"
    >
      <ColorPickerSliderThumb className="absolute left-[var(--color-slider-thumb-position)] top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]" />
    </ColorPickerSlider>
  )
}

function ChannelInput({
  channel,
  label,
}: {
  channel: 'hue' | 'saturation' | 'lightness' | 'alpha'
  label: string
}) {
  return (
    <label className="min-w-0 space-y-1 text-[10px] text-[var(--foreground-muted)]">
      <span className="block truncate">{label}</span>
      <ColorPickerChannelInput
        channel={channel}
        aria-label={label}
        className="h-8 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-1.5 text-xs text-[var(--foreground)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
      />
    </label>
  )
}
