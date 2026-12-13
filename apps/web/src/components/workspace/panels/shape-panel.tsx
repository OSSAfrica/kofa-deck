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
import { Slider } from '@/components/ui/slider'
import { Textarea } from '@/components/ui/textarea'
import { ColorPicker } from '@/components/ui/color-picker'
import { Switch } from '@/components/ui/switch'
import { panelStyles } from './panel-styles'
import { Group, TextalignCenter, TextalignLeft, TextalignRight } from 'reicon-react'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'

const SHADOWS = [
  { id: 'none', label: 'None' },
  { id: 'soft', label: 'Soft' },
  { id: 'regular', label: 'Regular' },
  { id: 'retro', label: 'Retro' },
] as const

export function ShapePanel({
  node,
  onChange,
  onArrange,
  onGroup,
  canGroup,
}: {
  node: ShapeNode
  onChange: (node: ShapeNode) => void
  onArrange: (position: 'front' | 'back') => void
  onGroup: () => void
  canGroup: boolean
}) {
  const stroke = node.style?.stroke
  const transparent = node.fill === 'transparent'
  const shadow = node.style?.shadow ?? { preset: 'none' as const, strength: 35 }
  const updateStyle = (style: NonNullable<ShapeNode['style']>) =>
    onChange({ ...node, style })

  return (
    <section className={panelStyles.section}>
      <h3 className={panelStyles.sectionTitle}>Shape</h3>

      <ArrangeControls onArrange={onArrange} onGroup={onGroup} canGroup={canGroup} />

      <div className={panelStyles.fieldRow}>
        <span>{node.geometry === 'line' ? 'Line color' : 'Fill color'}</span>
        <ColorPicker
          label={node.geometry === 'line' ? 'Line color' : 'Shape fill color'}
          value={colorValue(
            node.geometry === 'line' ? (stroke?.color ?? '#3f4350') : node.fill,
            '#c66a4e',
          )}
          onChange={(color) => {
            if (node.geometry === 'line') {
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
      </div>

      {node.geometry !== 'line' ? (
        <label className={panelStyles.fieldRow}>
          <span>Outline only</span>
          <Switch
            aria-label="Outline only"
            checked={transparent}
            onCheckedChange={(checked) =>
              onChange({ ...node, fill: checked ? 'transparent' : '#c66a4e' })
            }
          />
        </label>
      ) : null}

      {node.geometry === 'line' ? (
        <div className="grid grid-cols-2 gap-2">
          {(['start', 'end'] as const).map((end) => (
            <label key={end} className={panelStyles.field}>
              <span>{end === 'start' ? 'Start marker' : 'End marker'}</span>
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
                <SelectTrigger aria-label={`${end} marker`} className="h-8">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None</SelectItem>
                  <SelectItem value="arrow">Arrow</SelectItem>
                  <SelectItem value="circle">Circle</SelectItem>
                  <SelectItem value="bar">Bar</SelectItem>
                </SelectContent>
              </Select>
            </label>
          ))}
          <label className={`col-span-2 ${panelStyles.fieldRow}`}>
            <span>Dashed line</span>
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
          </label>
        </div>
      ) : null}

      {node.geometry !== 'line' ? (
        <div className="grid grid-cols-[1fr_auto] items-center gap-2">
          <span className={panelStyles.fieldLabel}>Border</span>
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
          {stroke ? (
            <>
              <div className={`col-span-2 ${panelStyles.fieldRow}`}>
                <span>Border color</span>
                <ColorPicker
                  label="Border color"
                  value={colorValue(stroke.color, '#3f4350')}
                  onChange={(color) =>
                    updateStyle({ ...node.style, stroke: { ...stroke, color } })
                  }
                />
              </div>
              <span className={panelStyles.fieldLabel}>Border style</span>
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
                <SelectTrigger aria-label="Border style" className="h-8">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="solid">Solid</SelectItem>
                  <SelectItem value="dashed">Dashed</SelectItem>
                </SelectContent>
              </Select>
            </>
          ) : null}
        </div>
      ) : null}

      {node.geometry === 'rectangle' ||
      node.geometry === 'rounded-rectangle' ||
      !node.geometry ? (
        <label
          className={`grid grid-cols-[1fr_auto] items-center gap-3 ${panelStyles.fieldRow}`}
        >
          <span>Rounded corners</span>
          <Input
            type="number"
            min={0}
            max={120}
            aria-label="Rounded corners"
            value={Number.parseFloat(node.style?.borderRadius ?? '0') || 0}
            onChange={(event) =>
              updateStyle({
                ...node.style,
                borderRadius: `${Math.max(0, Number(event.currentTarget.value) || 0)}px`,
              })
            }
            className="h-9 w-24"
          />
        </label>
      ) : null}

      <div className="space-y-2">
        <label className="text-xs font-medium text-[var(--foreground)]">
          Opacity · {Math.round(node.transform.opacity * 100)}%
        </label>
        <Slider
          aria-label="Shape opacity"
          min={0}
          max={100}
          step={1}
          value={[Math.round(node.transform.opacity * 100)]}
          onValueChange={([value]) =>
            onChange({
              ...node,
              transform: { ...node.transform, opacity: value! / 100 },
            })
          }
        />
      </div>

      <div className="space-y-2">
        <span className={panelStyles.fieldLabel}>Shadow</span>
        <div className="grid grid-cols-4 gap-1">
          {SHADOWS.map(({ id, label }) => (
            <Button
              key={id}
              type="button"
              variant={shadow.preset === id ? 'default' : 'ghost'}
              className="h-14 flex-col gap-1 px-1 text-xs"
              aria-pressed={shadow.preset === id}
              onClick={() =>
                updateStyle({
                  ...node.style,
                  shadow: { preset: id, strength: shadow.strength },
                })
              }
            >
              <span className="size-5 rounded bg-white shadow-[0_2px_7px_rgba(0,0,0,.18)]" />
              {label}
            </Button>
          ))}
        </div>
        {shadow.preset !== 'none' ? (
          <Slider
            aria-label="Shadow strength"
            min={0}
            max={100}
            value={[shadow.strength]}
            onValueChange={([value]) =>
              updateStyle({ ...node.style, shadow: { ...shadow, strength: value! } })
            }
          />
        ) : null}
      </div>
    </section>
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
  onArrange: (position: 'front' | 'back') => void
  onGroup: () => void
  canGroup: boolean
}) {
  const shadow = node.shadow ?? { preset: 'none' as const, strength: 35 }
  return (
    <section className={panelStyles.section}>
      <h3 className={panelStyles.sectionTitle}>Sticky note</h3>
      <ArrangeControls onArrange={onArrange} onGroup={onGroup} canGroup={canGroup} />
      <label className={panelStyles.field}>
        <span>Content</span>
        <Textarea
          className="min-h-20 w-full resize-y p-2 text-xs"
          value={node.text}
          onChange={(event) => onChange({ ...node, text: event.currentTarget.value })}
        />
      </label>
      <div className={panelStyles.fieldRow}>
        <span>Note color</span>
        <ColorPicker
          label="Note color"
          value={colorValue(node.fill, '#fff099')}
          onChange={(fill) => onChange({ ...node, fill })}
        />
      </div>
      <div className={panelStyles.fieldRow}>
        <span>Text color</span>
        <ColorPicker
          label="Note text color"
          value={colorValue(node.textColor, '#282925')}
          onChange={(textColor) => onChange({ ...node, textColor })}
        />
      </div>
      <label
        className={`grid grid-cols-[1fr_auto] items-center gap-3 ${panelStyles.fieldRow}`}
      >
        <span>Font size</span>
        <Input
          type="number"
          min={8}
          max={120}
          value={node.typography.fontSize}
          onChange={(event) =>
            onChange({
              ...node,
              typography: {
                ...node.typography,
                fontSize: Math.max(8, Number(event.currentTarget.value) || 8),
              },
            })
          }
          className="h-9 w-24"
        />
      </label>
      <label className={panelStyles.field}>
        <span>Font family</span>
        <Input
          value={node.typography.fontFamily}
          onChange={(event) =>
            onChange({
              ...node,
              typography: { ...node.typography, fontFamily: event.currentTarget.value },
            })
          }
        />
      </label>
      <label className={panelStyles.field}>
        <span>Font weight</span>
        <Select
          value={String(node.typography.fontWeight)}
          onValueChange={(value) =>
            value &&
            onChange({
              ...node,
              typography: { ...node.typography, fontWeight: Number(value) },
            })
          }
        >
          <SelectTrigger aria-label="Font weight">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="400">Regular</SelectItem>
            <SelectItem value="500">Medium</SelectItem>
            <SelectItem value="600">Semibold</SelectItem>
            <SelectItem value="700">Bold</SelectItem>
          </SelectContent>
        </Select>
      </label>
      <label className={panelStyles.fieldRow}>
        <span>Shrink text to fit</span>
        <Switch
          aria-label="Shrink text to fit"
          checked={node.shrinkToFit}
          onCheckedChange={(checked) => onChange({ ...node, shrinkToFit: checked })}
        />
      </label>
      <TextAlignmentControl
        value={node.typography.textAlign}
        onChange={(textAlign) =>
          onChange({ ...node, typography: { ...node.typography, textAlign } })
        }
      />
      <label className={panelStyles.field}>
        <span>Vertical alignment</span>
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
          <SelectTrigger aria-label="Vertical alignment">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="top">Top</SelectItem>
            <SelectItem value="middle">Middle</SelectItem>
            <SelectItem value="bottom">Bottom</SelectItem>
          </SelectContent>
        </Select>
      </label>
      <div className="space-y-2">
        <label className="text-xs font-medium text-[var(--foreground)]">
          Opacity · {Math.round(node.transform.opacity * 100)}%
        </label>
        <Slider
          aria-label="Note opacity"
          min={0}
          max={100}
          value={[Math.round(node.transform.opacity * 100)]}
          onValueChange={([value]) =>
            onChange({
              ...node,
              transform: { ...node.transform, opacity: value! / 100 },
            })
          }
        />
      </div>
      <div className="space-y-2">
        <span className={panelStyles.fieldLabel}>Shadow</span>
        <div className="grid grid-cols-4 gap-1">
          {SHADOWS.map(({ id, label }) => (
            <Button
              key={id}
              type="button"
              variant={shadow.preset === id ? 'default' : 'ghost'}
              className="h-12 px-1 text-xs"
              aria-pressed={shadow.preset === id}
              onClick={() =>
                onChange({ ...node, shadow: { preset: id, strength: shadow.strength } })
              }
            >
              {label}
            </Button>
          ))}
        </div>
        {shadow.preset !== 'none' ? (
          <Slider
            aria-label="Note shadow strength"
            min={0}
            max={100}
            value={[shadow.strength]}
            onValueChange={([value]) =>
              onChange({ ...node, shadow: { ...shadow, strength: value! } })
            }
          />
        ) : null}
      </div>
    </section>
  )
}

export function TextAlignmentControl({
  value,
  onChange,
}: {
  value: 'left' | 'center' | 'right'
  onChange: (value: 'left' | 'center' | 'right') => void
}) {
  return (
    <div className="space-y-2">
      <span className={panelStyles.fieldLabel}>Text alignment</span>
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
                  className={`size-9 rounded ${value === textAlign ? 'bg-[var(--surface-muted)] text-[var(--foreground)]' : 'text-[var(--foreground-muted)]'}`}
                  onClick={() => onChange(textAlign)}
                >
                  <Icon size={17} weight="Outline" />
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

function ArrangeControls({
  onArrange,
  onGroup,
  canGroup,
}: {
  onArrange: (position: 'front' | 'back') => void
  onGroup: () => void
  canGroup: boolean
}) {
  return (
    <div className="grid grid-cols-3 gap-1">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={() => onArrange('front')}
        className="h-12 flex-col gap-1 px-1 text-xs"
      >
        <span aria-hidden="true">↟</span>
        To front
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={() => onArrange('back')}
        className="h-12 flex-col gap-1 px-1 text-xs"
      >
        <span aria-hidden="true">↡</span>
        To back
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={onGroup}
        disabled={!canGroup}
        className="h-12 flex-col gap-1 px-1 text-xs"
      >
        <Group size={14} weight="Outline" />
        Group
      </Button>
    </div>
  )
}

function colorValue(value: string, fallback: string) {
  return /^#[\da-f]{6}(?:[\da-f]{2})?$/i.test(value) ? value : fallback
}
