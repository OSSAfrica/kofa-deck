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
import { Pipette } from 'reicon-react'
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
            className="kd-pop z-[100] w-60 space-y-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 text-[var(--foreground)] shadow-xl"
          >
            {/* The gradients are background images, so they go on `background`,
                not `background-color`. */}
            <ColorPickerArea className="relative h-36 touch-none overflow-hidden rounded-lg [background:var(--color-area-background)]">
              <ColorPickerAreaThumb className="size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-[var(--color-picker-color)] shadow-[0_0_0_1px_rgba(0,0,0,.25),0_1px_4px_rgba(0,0,0,.35)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]" />
            </ColorPickerArea>

            <div className="flex items-center gap-3">
              <ColorPickerEyeDropper
                aria-label="Pick a color from the screen"
                className="grid size-8 shrink-0 place-items-center rounded-md border border-[var(--border)] text-[var(--foreground-muted)] outline-none hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)] focus-visible:ring-2 focus-visible:ring-[var(--ring)] data-unsupported:hidden"
              >
                <Pipette size={15} weight="Outline" aria-hidden="true" />
              </ColorPickerEyeDropper>
              <div className="min-w-0 flex-1 space-y-2.5">
                <ColorSlider channel="hue" />
                <ColorSlider channel="alpha" />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <ColorPickerInput
                aria-label={`${label}, hex`}
                onFocus={onFocus}
                className="h-8 min-w-0 flex-1 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 font-mono text-xs uppercase outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
              />
              <label className="relative w-16 shrink-0">
                <span className="sr-only">Opacity</span>
                <ColorPickerChannelInput
                  channel="alpha"
                  aria-label="Opacity"
                  className="h-8 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] pl-2 pr-5 text-right text-xs tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                />
                <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-xs text-[var(--foreground-muted)]">
                  %
                </span>
              </label>
            </div>

            <ColorPickerSwatches
              aria-label="Color presets"
              className="grid grid-cols-5 gap-2 border-t border-[var(--border)] pt-3"
            >
              {PRESET_COLORS.map((color) => (
                <ColorPickerSwatchItem
                  key={color}
                  value={color}
                  aria-label={color}
                  title={color}
                  className="aspect-square w-full rounded-md border border-black/10 bg-[var(--color-picker-color)] outline-none transition-[scale] duration-150 ease-[var(--ease-out)] [@media(hover:hover)_and_(pointer:fine)]:hover:scale-105 focus-visible:ring-2 focus-visible:ring-[var(--ring)] data-selected:ring-2 data-selected:ring-[var(--accent)] data-selected:ring-offset-2 data-selected:ring-offset-[var(--surface)]"
                />
              ))}
            </ColorPickerSwatches>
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
      className={cn(
        'relative h-3 rounded-full shadow-[inset_0_0_0_1px_rgba(0,0,0,.08)]',
        // Opacity shows over a checkerboard, so transparency is visible.
        channel === 'alpha'
          ? '[background:var(--color-slider-background),repeating-conic-gradient(#e7e5e0_0%_25%,#fff_0%_50%)_0_0/8px_8px]'
          : '[background:var(--color-slider-background)]',
      )}
    >
      <ColorPickerSliderThumb className="top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-[var(--color-picker-color)] shadow-[0_0_0_1px_rgba(0,0,0,.25),0_1px_3px_rgba(0,0,0,.3)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]" />
    </ColorPickerSlider>
  )
}
