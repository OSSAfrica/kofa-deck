import type { ShapeNode, StickyNoteNode } from '@kofa/engine'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { ColorPicker } from '@/components/ui/color-picker'
import { Switch } from '@/components/ui/switch'
import type { HotkeyChord } from '@tanstack/react-hotkeys'
import { ShortcutTip } from '@/components/ui/shortcut'
import { panelStyles } from './panel-styles'
import {
  Field,
  InlineField,
  OpacityField,
  PanelSection,
  ShadowField,
} from './panel-parts'
import {
  ArrowDown,
  ArrowUp,
  DownloadSquare,
  Group,
  TextalignCenter,
  TextalignLeft,
  TextalignRight,
  UploadSquare,
} from 'reicon-react'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'

export function ShapePanel({
  node,
  onChange,
  onArrange,
  onGroup,
  canGroup,
}: {
  node: ShapeNode
  onChange: (node: ShapeNode) => void
  onArrange: (position: ArrangePosition) => void
  onGroup: () => void
  canGroup: boolean
}) {
  const stroke = node.style?.stroke
  const transparent = node.fill === 'transparent'
  const line = node.geometry === 'line'
  const shadow = node.style?.shadow ?? { preset: 'none' as const, strength: 35 }
  const updateStyle = (style: NonNullable<ShapeNode['style']>) =>
    onChange({ ...node, style })

  return (
    <PanelSection title={line ? 'Line' : 'Shape'}>
      <ArrangeControls onArrange={onArrange} onGroup={onGroup} canGroup={canGroup} />

      <InlineField label={line ? 'Color' : 'Fill'}>
        <ColorPicker
          className={COLOR_FIELD}
          label={line ? 'Line color' : 'Shape fill color'}
          value={colorValue(line ? (stroke?.color ?? '#3f4350') : node.fill, '#c66a4e')}
          onChange={(color) => {
            if (line) {
              updateStyle({
                ...node.style,
                stroke: {
                  color,
                  width: stroke?.width ?? 3,
                  style: stroke?.style ?? 'solid',
                },
              })
            } else {
              onChange({ ...node, fill: color })
            }
          }}
        />
      </InlineField>

      {!line ? (
        <InlineField label="Outline only">
          <Switch
            aria-label="Outline only"
            checked={transparent}
            onCheckedChange={(checked) =>
              onChange({ ...node, fill: checked ? 'transparent' : '#c66a4e' })
            }
          />
        </InlineField>
      ) : null}

      {line ? (
        <>
          <div className="grid grid-cols-2 gap-2">
            {(['start', 'end'] as const).map((end) => (
              <Field key={end} label={end === 'start' ? 'Start' : 'End'}>
                <Select
                  value={node.style?.line?.[end] ?? 'none'}
                  onValueChange={(value) =>
                    value &&
                    updateStyle({
                      ...node.style,
                      line: {
                        start: node.style?.line?.start ?? 'none',
                        end: node.style?.line?.end ?? 'none',
                        [end]: value as 'none' | 'arrow' | 'circle' | 'bar',
                      },
                    })
                  }
                >
                  <SelectTrigger aria-label={`${end} marker`} className="h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">None</SelectItem>
                    <SelectItem value="arrow">Arrow</SelectItem>
                    <SelectItem value="circle">Circle</SelectItem>
                    <SelectItem value="bar">Bar</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
            ))}
          </div>
          <InlineField label="Dashed line">
            <Switch
              aria-label="Dashed line"
              checked={stroke?.style === 'dashed'}
              onCheckedChange={(checked) =>
                updateStyle({
                  ...node.style,
                  stroke: {
                    color: stroke?.color ?? '#3f4350',
                    width: stroke?.width ?? 3,
                    style: checked ? 'dashed' : 'solid',
                  },
                })
              }
            />
          </InlineField>
        </>
      ) : (
        <>
          <InlineField label="Border">
            <Switch
              aria-label="Border"
              checked={!!stroke}
              onCheckedChange={(checked) =>
                updateStyle({
                  ...node.style,
                  stroke: checked
                    ? { color: '#3f4350', width: 2, style: 'solid' }
                    : undefined,
                })
              }
            />
          </InlineField>
          {stroke ? (
            <div className="space-y-3 rounded-md bg-[var(--surface-muted)]/60 p-2.5">
              <InlineField label="Color">
                <ColorPicker
                  className={COLOR_FIELD}
                  label="Border color"
                  value={colorValue(stroke.color, '#3f4350')}
                  onChange={(color) =>
                    updateStyle({ ...node.style, stroke: { ...stroke, color } })
                  }
                />
              </InlineField>
              <InlineField label="Style">
                <Select
                  value={stroke.style}
                  onValueChange={(value) =>
                    value &&
                    updateStyle({
                      ...node.style,
                      stroke: { ...stroke, style: value as 'solid' | 'dashed' },
                    })
                  }
                >
                  <SelectTrigger aria-label="Border style" className="h-8 w-28 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="solid">Solid</SelectItem>
                    <SelectItem value="dashed">Dashed</SelectItem>
                  </SelectContent>
                </Select>
              </InlineField>
            </div>
          ) : null}
        </>
      )}

      {node.geometry === 'rectangle' ||
      node.geometry === 'rounded-rectangle' ||
      !node.geometry ? (
        <InlineField label="Corner radius">
          <Input
            type="number"
            min={0}
            max={120}
            aria-label="Corner radius"
            value={Number.parseFloat(node.style?.borderRadius ?? '0') || 0}
            onChange={(event) =>
              updateStyle({
                ...node.style,
                borderRadius: `${Math.max(0, Number(event.currentTarget.value) || 0)}px`,
              })
            }
            className="h-8 w-20 text-right text-xs tabular-nums"
          />
        </InlineField>
      ) : null}

      <OpacityField
        value={node.transform.opacity}
        onChange={(opacity) =>
          onChange({ ...node, transform: { ...node.transform, opacity } })
        }
      />
      <ShadowField
        preset={shadow.preset}
        strength={shadow.strength}
        onChange={(next) => updateStyle({ ...node.style, shadow: next })}
      />
    </PanelSection>
  )
}

export function StickyNotePanel({
  node,
  onChange,
  onArrange,
  onGroup,
  canGroup,
}: {
  node: StickyNoteNode
  onChange: (node: StickyNoteNode) => void
  onArrange: (position: ArrangePosition) => void
  onGroup: () => void
  canGroup: boolean
}) {
  const shadow = node.shadow ?? { preset: 'none' as const, strength: 35 }
  const typography = (patch: Partial<StickyNoteNode['typography']>) =>
    onChange({ ...node, typography: { ...node.typography, ...patch } })
  return (
    <PanelSection title="Sticky note">
      <ArrangeControls onArrange={onArrange} onGroup={onGroup} canGroup={canGroup} />
      <Field label="Content">
        <Textarea
          className="min-h-20 w-full resize-y p-2 text-xs"
          value={node.text}
          onChange={(event) => onChange({ ...node, text: event.currentTarget.value })}
        />
      </Field>
      <InlineField label="Note color">
        <ColorPicker
          className={COLOR_FIELD}
          label="Note color"
          value={colorValue(node.fill, '#fff099')}
          onChange={(fill) => onChange({ ...node, fill })}
        />
      </InlineField>
      <Field label="Font">
        <Input
          aria-label="Font family"
          value={node.typography.fontFamily}
          onChange={(event) => typography({ fontFamily: event.currentTarget.value })}
          className="h-8 text-xs"
        />
        <div className="flex items-center gap-2">
          <ColorPicker
            compact
            label="Note text color"
            value={colorValue(node.textColor, '#282925')}
            onChange={(textColor) => onChange({ ...node, textColor })}
          />
          <Input
            type="number"
            min={8}
            max={120}
            aria-label="Font size"
            value={node.typography.fontSize}
            onChange={(event) =>
              typography({
                fontSize: Math.max(8, Number(event.currentTarget.value) || 8),
              })
            }
            className="h-9 w-16 text-xs tabular-nums"
          />
          <Select
            value={String(node.typography.fontWeight)}
            onValueChange={(value) =>
              value && typography({ fontWeight: Number(value) })
            }
          >
            <SelectTrigger
              aria-label="Font weight"
              className="h-9 min-w-0 flex-1 text-xs"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="400">Regular</SelectItem>
              <SelectItem value="500">Medium</SelectItem>
              <SelectItem value="600">Semibold</SelectItem>
              <SelectItem value="700">Bold</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </Field>
      <InlineField label="Shrink text to fit">
        <Switch
          aria-label="Shrink text to fit"
          checked={node.shrinkToFit}
          onCheckedChange={(checked) => onChange({ ...node, shrinkToFit: checked })}
        />
      </InlineField>
      <Field label="Alignment">
        <div className="flex items-center gap-2">
          <TextAlignmentControl
            showLabel={false}
            value={node.typography.textAlign}
            onChange={(textAlign) => typography({ textAlign })}
          />
          <Select
            value={node.verticalAlign}
            onValueChange={(value) =>
              value &&
              onChange({
                ...node,
                verticalAlign: value as StickyNoteNode['verticalAlign'],
              })
            }
          >
            <SelectTrigger
              aria-label="Vertical alignment"
              className="h-9 min-w-0 flex-1 text-xs"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="top">Top</SelectItem>
              <SelectItem value="middle">Middle</SelectItem>
              <SelectItem value="bottom">Bottom</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </Field>
      <OpacityField
        value={node.transform.opacity}
        onChange={(opacity) =>
          onChange({ ...node, transform: { ...node.transform, opacity } })
        }
      />
      <ShadowField
        preset={shadow.preset}
        strength={shadow.strength}
        onChange={(next) => onChange({ ...node, shadow: next })}
      />
    </PanelSection>
  )
}

/** Swatch plus hex field, wide enough for the hex at the default sidebar width. */
const COLOR_FIELD = 'w-[9.5rem]'

export function TextAlignmentControl({
  value,
  onChange,
  showLabel = true,
}: {
  value: 'left' | 'center' | 'right'
  onChange: (value: 'left' | 'center' | 'right') => void
  /** Off when the control sits in a row under its own field label. */
  showLabel?: boolean
}) {
  return (
    <div className={showLabel ? 'space-y-1.5' : 'contents'}>
      {showLabel ? (
        <span className={panelStyles.fieldLabel}>Text alignment</span>
      ) : null}
      <TooltipProvider delayDuration={300}>
        <div
          role="group"
          aria-label="Text alignment"
          className="inline-flex rounded-md border border-[var(--border)] p-0.5"
        >
          {(
            [
              ['left', 'Align left', TextalignLeft],
              ['center', 'Align center', TextalignCenter],
              ['right', 'Align right', TextalignRight],
            ] as const
          ).map(([textAlign, label, Icon]) => (
            <Tooltip key={textAlign}>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={label}
                  aria-pressed={value === textAlign}
                  className={`size-8 rounded ${value === textAlign ? 'bg-[var(--surface-muted)] text-[var(--foreground)]' : 'text-[var(--foreground-muted)]'}`}
                  onClick={() => onChange(textAlign)}
                >
                  <Icon size={16} weight="Outline" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="top">{label}</TooltipContent>
            </Tooltip>
          ))}
        </div>
      </TooltipProvider>
    </div>
  )
}

export type ArrangePosition = 'front' | 'forward' | 'backward' | 'back'

/** The arrange actions, their shortcuts and icons, shared by the panel and the context menu. */
export const ARRANGE_ACTIONS = [
  {
    position: 'front',
    label: 'Bring to front',
    hotkey: 'Mod+Alt+]',
    Icon: UploadSquare,
  },
  { position: 'forward', label: 'Bring forward', hotkey: 'Mod+]', Icon: ArrowUp },
  { position: 'backward', label: 'Send backward', hotkey: 'Mod+[', Icon: ArrowDown },
  {
    position: 'back',
    label: 'Send to back',
    hotkey: 'Mod+Alt+[',
    Icon: DownloadSquare,
  },
] as const satisfies readonly {
  position: ArrangePosition
  label: string
  hotkey: HotkeyChord
  Icon: typeof ArrowUp
}[]

/** Layer order (front, forward, backward, back) and Group, for any element's panel. */
export function ArrangeControls({
  onArrange,
  onGroup,
  canGroup,
}: {
  onArrange: (position: ArrangePosition) => void
  onGroup: () => void
  canGroup: boolean
}) {
  const item =
    'flex h-8 items-center justify-center gap-1.5 rounded-[5px] px-2 text-[11px] font-medium text-[var(--foreground-muted)] transition-colors hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] disabled:pointer-events-none disabled:opacity-40'
  return (
    <div className="flex items-center gap-2">
      <div
        role="group"
        aria-label="Layer order"
        className="flex flex-1 items-center justify-between rounded-md border border-[var(--border)] p-0.5"
      >
        {ARRANGE_ACTIONS.map(({ position, label, hotkey, Icon }) => (
          <ShortcutTip key={position} label={label} hotkey={hotkey}>
            <button
              type="button"
              aria-label={label}
              className={`${item} w-9 px-0`}
              onClick={() => onArrange(position)}
            >
              <Icon size={15} weight="Outline" aria-hidden />
            </button>
          </ShortcutTip>
        ))}
      </div>
      <button
        type="button"
        className={`${item} border border-[var(--border)]`}
        onClick={onGroup}
        disabled={!canGroup}
      >
        <Group size={14} weight="Outline" aria-hidden />
        Group
      </button>
    </div>
  )
}

function colorValue(value: string, fallback: string) {
  return /^#[\da-f]{6}(?:[\da-f]{2})?$/i.test(value) ? value : fallback
}
