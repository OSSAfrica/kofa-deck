import { useEffect, useState } from 'react'
import { isValidSlideSize, SLIDE_SIZE_PRESETS, type Size } from '@kofa/engine'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Field, HelpTip } from './panels/panel-parts'

const PRESETS = Object.entries(SLIDE_SIZE_PRESETS)

function presetFor(size: Size) {
  return (
    PRESETS.find(
      ([, preset]) => preset.width === size.width && preset.height === size.height,
    )?.[0] ?? 'custom'
  )
}

export function SlideSizeControl({
  value,
  onChange,
}: {
  value: Size
  onChange: (size: Size) => void
}) {
  const [draft, setDraft] = useState<Size>(value)
  const [selected, setSelected] = useState(presetFor(value))
  useEffect(() => {
    setDraft(value)
    setSelected(presetFor(value))
  }, [value.width, value.height])

  const choose = (key: string) => {
    setSelected(key)
    if (key === 'custom') return
    const preset = SLIDE_SIZE_PRESETS[key as keyof typeof SLIDE_SIZE_PRESETS]
    setDraft(preset)
    onChange({ width: preset.width, height: preset.height })
  }
  const valid = isValidSlideSize(draft)

  return (
    <div className="space-y-3">
      <Field label="Slide size">
        <Select value={selected} onValueChange={(next) => next && choose(next)}>
          <SelectTrigger aria-label="Slide size preset" className="h-9 w-full text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="widescreen">Widescreen · 16:9</SelectItem>
            <SelectItem value="standard">Standard · 4:3</SelectItem>
            <SelectItem value="portrait">Portrait · 9:16</SelectItem>
            <SelectItem value="custom">Custom</SelectItem>
          </SelectContent>
        </Select>
      </Field>
      {selected === 'custom' ? (
        <div className="space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <label className="grid min-w-0 gap-1 text-xs text-foreground-muted">
              Width
              <Input
                aria-label="Custom slide width"
                type="number"
                min={320}
                max={7680}
                value={draft.width}
                onChange={(event) => {
                  const width = Number(event.currentTarget.value)
                  setDraft((size) => ({ ...size, width }))
                }}
                className="h-8 text-xs tabular-nums"
              />
            </label>
            <label className="grid min-w-0 gap-1 text-xs text-foreground-muted">
              Height
              <Input
                aria-label="Custom slide height"
                type="number"
                min={320}
                max={7680}
                value={draft.height}
                onChange={(event) => {
                  const height = Number(event.currentTarget.value)
                  setDraft((size) => ({ ...size, height }))
                }}
                className="h-8 text-xs tabular-nums"
              />
            </label>
          </div>
          <Button
            type="button"
            variant="outline"
            className="h-8 w-full text-xs"
            disabled={
              !valid || (draft.width === value.width && draft.height === value.height)
            }
            onClick={() => onChange({ width: draft.width, height: draft.height })}
          >
            Apply size
          </Button>
          {!valid ? (
            <p role="alert" className="text-xs text-destructive">
              Use whole pixels from 320 to 7,680 per side, with a maximum slide area of
              33,177,600 px².
            </p>
          ) : null}
          <p className="flex items-center gap-1 text-[11px] text-foreground-faint">
            Content scales to fit
            <HelpTip label="Changing the slide size">
              <p>Existing slide content scales proportionally and stays centred.</p>
            </HelpTip>
          </p>
        </div>
      ) : null}
    </div>
  )
}
