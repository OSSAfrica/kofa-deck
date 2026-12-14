import {
  findFont,
  fontRegistry,
  primaryFamily,
  type ShapeNode,
  type StickyNoteNode,
} from '@kofa/engine'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { ColorPicker } from '@/components/ui/color-picker'
import { FillControl } from './fill-control'
import { Slider } from '@/components/ui/slider'
import { maxCornerRadius, shapeCornerRadius } from '@/components/editor/shape-artwork'
import { Switch } from '@/components/ui/switch'
import type { HotkeyChord } from '@tanstack/react-hotkeys'
import { ShortcutTip } from '@/components/ui/shortcut'
import { cn } from '@/lib/utils'
import { cssFill } from '@/lib/fills'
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
  Layers,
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

      {line ? (
        <InlineField label="Line color">
          <ColorPicker
            className={COLOR_FIELD}
            label={line ? 'Line color' : 'Shape fill color'}
            value={colorValue(stroke?.color ?? '#3f4350', '#3f4350')}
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
      ) : (
        <FillControl
          value={node.fill}
          onChange={(fill) => onChange({ ...node, fill })}
        />
      )}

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
        <LineFields node={node} onStyle={updateStyle} />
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
        <CornerRadiusField
          node={node}
          onChange={(radius) =>
            updateStyle({ ...node.style, borderRadius: `${radius}px` })
          }
        />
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
  const selectedFont = findFont(node.typography.fontFamily)
  const typography = (patch: Partial<StickyNoteNode['typography']>) =>
    onChange({ ...node, typography: { ...node.typography, ...patch } })
  return (
    <PanelSection title="Sticky note">
      <ArrangeControls onArrange={onArrange} onGroup={onGroup} canGroup={canGroup} />
      <Field label="Style">
        <div
          role="radiogroup"
          aria-label="Sticky note style"
          className="grid grid-cols-4 gap-1.5"
        >
          {(
            [
              ['plain', 'Default'],
              ['pinned', 'Pinned'],
              ['peeled', 'Peeled'],
              ['taped', 'Taped'],
            ] as const
          ).map(([style, label]) => (
            <button
              key={style}
              type="button"
              role="radio"
              aria-checked={(node.style ?? 'plain') === style}
              onClick={() => onChange({ ...node, style })}
              className={cn(
                'flex min-w-0 flex-col items-center gap-1.5 rounded-md border px-1 py-2 text-[10px] text-[var(--foreground-muted)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]',
                (node.style ?? 'plain') === style
                  ? 'border-[var(--accent)] bg-[var(--accent)]/[0.06] text-[var(--foreground)]'
                  : 'border-[var(--border)] hover:border-[var(--foreground-faint)]',
              )}
            >
              <span className="relative block h-6 w-8 rounded-[2px] shadow-[0_1px_2px_rgba(0,0,0,0.14)]">
                <span
                  className="absolute inset-0 rounded-[2px]"
                  style={{ background: cssFill(node.fill) }}
                />
                {style === 'pinned' ? (
                  <span className="absolute left-1/2 top-0.5 size-2 -translate-x-1/2 rounded-full border border-[#8b3737] bg-[#c34e49] shadow-sm" />
                ) : null}
                {style === 'peeled' ? (
                  <span className="absolute -right-0.5 -top-1 h-3 w-4 rotate-[-20deg] rounded-[1px_4px_2px_0] border border-black/20 bg-transparent shadow-[1px_2px_2px_rgba(40,41,37,0.2)]" />
                ) : null}
                {style === 'taped' ? (
                  <span className="absolute -top-1 left-1/2 h-2 w-4 -translate-x-1/2 rotate-[-2deg] border border-[#726036]/15 bg-[#f4e5b8]/60 shadow-[0_1px_2px_rgba(40,41,37,0.2)]" />
                ) : null}
              </span>
              <span>{label}</span>
            </button>
          ))}
        </div>
      </Field>
      <Field label="Content">
        <Textarea
          className="min-h-20 w-full resize-y p-2 text-xs"
          value={node.text}
          onChange={(event) => onChange({ ...node, text: event.currentTarget.value })}
        />
      </Field>
      <FillControl
        label="Note color"
        value={node.fill}
        onChange={(fill) => onChange({ ...node, fill })}
      />
      <Field label="Font">
        <Select
          value={node.typography.fontFamily}
          onValueChange={(fontFamily) => fontFamily && typography({ fontFamily })}
        >
          <SelectTrigger aria-label="Font family" className="h-9 w-full text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {!selectedFont ? (
              <>
                <SelectGroup>
                  <SelectLabel>Current</SelectLabel>
                  <SelectItem value={node.typography.fontFamily}>
                    {primaryFamily(node.typography.fontFamily)}
                  </SelectItem>
                </SelectGroup>
                <SelectSeparator />
              </>
            ) : null}
            {(
              [
                ['bundled', 'Core'],
                ['catalogue', 'Catalogue'],
                ['system', 'System'],
              ] as const
            ).map(([source, label]) => {
              const fonts = fontRegistry.filter((font) => font.source === source)
              if (fonts.length === 0) return null

              return (
                <SelectGroup key={source}>
                  <SelectLabel>{label}</SelectLabel>
                  {fonts.map((font) => (
                    <SelectItem
                      key={font.id}
                      value={font.stack}
                      style={{ fontFamily: font.stack }}
                    >
                      {font.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              )
            })}
          </SelectContent>
        </Select>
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
  onChangeStart,
  showLabel = true,
}: {
  value: 'left' | 'center' | 'right' | 'mixed'
  onChange: (value: 'left' | 'center' | 'right') => void
  onChangeStart?: () => void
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
          className="relative isolate inline-flex rounded-md border border-[var(--border)] p-0.5"
        >
          <span
            aria-hidden="true"
            className="segmented-highlight pointer-events-none absolute bottom-0.5 left-0.5 top-0.5 z-0 w-8 rounded bg-[var(--surface-muted)]"
            style={{
              visibility: value === 'mixed' ? 'hidden' : 'visible',
              transform:
                value === 'center'
                  ? 'translateX(100%)'
                  : value === 'right'
                    ? 'translateX(200%)'
                    : 'translateX(0)',
            }}
          />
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
                  aria-pressed={value !== 'mixed' && value === textAlign}
                  className={`relative z-10 size-8 rounded ${value !== 'mixed' && value === textAlign ? 'text-[var(--foreground)]' : 'text-[var(--foreground-muted)]'}`}
                  onMouseDown={onChangeStart}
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
  onUngroup,
}: {
  onArrange: (position: ArrangePosition) => void
  onGroup: () => void
  canGroup: boolean
  /** Given for a selected group: the Group button becomes Ungroup. */
  onUngroup?: () => void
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
      {onUngroup ? (
        <ShortcutTip label="Ungroup" hotkey="Mod+Shift+G">
          <button
            type="button"
            className={`${item} border border-[var(--border)]`}
            onClick={onUngroup}
          >
            <Layers size={14} weight="Outline" aria-hidden />
            Ungroup
          </button>
        </ShortcutTip>
      ) : (
        <ShortcutTip label="Group" hotkey="Mod+G">
          <button
            type="button"
            className={`${item} border border-[var(--border)]`}
            onClick={onGroup}
            disabled={!canGroup}
          >
            <Group size={14} weight="Outline" aria-hidden />
            Group
          </button>
        </ShortcutTip>
      )}
    </div>
  )
}

function colorValue(value: string, fallback: string) {
  return /^#[\da-f]{6}(?:[\da-f]{2})?$/i.test(value) ? value : fallback
}

type LineStyle = NonNullable<ShapeNode['style']>
type LineEnd = NonNullable<LineStyle['line']>['start']
type StrokeKind = NonNullable<LineStyle['stroke']>['style']

const LINE_ENDS: { value: LineEnd; label: string }[] = [
  { value: 'none', label: 'None' },
  { value: 'arrow', label: 'Arrow' },
  { value: 'circle', label: 'Circle' },
  { value: 'bar', label: 'Bar' },
]

const STROKE_KINDS: { value: StrokeKind; label: string }[] = [
  { value: 'solid', label: 'Solid' },
  { value: 'dashed', label: 'Dashed' },
  { value: 'dotted', label: 'Dotted' },
]

/** A small picture of a line end, pointing the way that end faces. */
function LineEndGlyph({ kind, side }: { kind: LineEnd; side: 'start' | 'end' }) {
  const flip = side === 'start' ? 'scale(-1 1) translate(-28 0)' : undefined
  return (
    <svg
      width="28"
      height="12"
      viewBox="0 0 28 12"
      aria-hidden="true"
      className="shrink-0"
    >
      <g
        transform={flip}
        stroke="currentColor"
        fill="currentColor"
        strokeLinecap="round"
      >
        <line
          x1="2"
          y1="6"
          x2={kind === 'arrow' ? 20 : kind === 'circle' ? 20 : 25}
          y2="6"
          strokeWidth="1.5"
        />
        {kind === 'arrow' ? (
          <polygon points="26,6 19,2.5 19,9.5" strokeWidth="1" strokeLinejoin="round" />
        ) : null}
        {kind === 'circle' ? <circle cx="23" cy="6" r="3" stroke="none" /> : null}
        {kind === 'bar' ? (
          <line x1="25" y1="1.5" x2="25" y2="10.5" strokeWidth="1.5" />
        ) : null}
      </g>
    </svg>
  )
}

function StrokeGlyph({ kind }: { kind: StrokeKind }) {
  return (
    <svg
      width="28"
      height="12"
      viewBox="0 0 28 12"
      aria-hidden="true"
      className="shrink-0"
    >
      <line
        x1="3"
        y1="6"
        x2="25"
        y2="6"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeDasharray={
          kind === 'dashed' ? '6 4' : kind === 'dotted' ? '0 4' : undefined
        }
      />
    </svg>
  )
}

/** Width, line style and arrowheads, as in Pitch. */
function LineFields({
  node,
  onStyle,
}: {
  node: ShapeNode
  onStyle: (style: LineStyle) => void
}) {
  const stroke = {
    color: node.style?.stroke?.color ?? '#3f4350',
    width: node.style?.stroke?.width ?? 3,
    style: node.style?.stroke?.style ?? 'solid',
  }
  const ends = {
    start: node.style?.line?.start ?? 'none',
    end: node.style?.line?.end ?? 'none',
  }
  const setStroke = (patch: Partial<typeof stroke>) =>
    onStyle({ ...node.style, stroke: { ...stroke, ...patch } })

  return (
    <>
      <InlineField label="Width">
        <Input
          type="number"
          min={1}
          max={40}
          step={1}
          aria-label="Line width"
          value={stroke.width}
          onChange={(event) => {
            const value = Number(event.currentTarget.value)
            if (Number.isFinite(value) && value > 0)
              setStroke({ width: Math.min(40, value) })
          }}
          className="h-8 w-20 text-right text-xs tabular-nums"
        />
      </InlineField>

      <InlineField label="Line style">
        <Select
          value={stroke.style}
          onValueChange={(value) => value && setStroke({ style: value as StrokeKind })}
        >
          <SelectTrigger aria-label="Line style" className="h-8 w-[7.5rem] text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {STROKE_KINDS.map(({ value, label }) => (
              <SelectItem key={value} value={value}>
                <span className="flex items-center gap-2">
                  <StrokeGlyph kind={value} />
                  {label}
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </InlineField>

      <InlineField label="Arrowheads">
        <div className="flex gap-1.5">
          {(['start', 'end'] as const).map((side) => (
            <Select
              key={side}
              value={ends[side]}
              onValueChange={(value) =>
                value &&
                onStyle({ ...node.style, line: { ...ends, [side]: value as LineEnd } })
              }
            >
              <SelectTrigger
                aria-label={side === 'start' ? 'Start arrowhead' : 'End arrowhead'}
                className="h-8 w-[4.25rem] gap-1 px-2 text-xs"
              >
                <LineEndGlyph kind={ends[side]} side={side} />
                <span className="sr-only">
                  <SelectValue />
                </span>
              </SelectTrigger>
              <SelectContent>
                {LINE_ENDS.map(({ value, label }) => (
                  <SelectItem key={value} value={value}>
                    <span className="flex items-center gap-2">
                      <LineEndGlyph kind={value} side={side} />
                      {label}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ))}
        </div>
      </InlineField>
    </>
  )
}

/**
 * Corner radius in pixels, as drawn: a slider up to half the shorter side
 * (fully round ends) and a number field. Shows the radius the shape really
 * has, including a rounded rectangle's default; 0 is square.
 */
function CornerRadiusField({
  node,
  onChange,
}: {
  node: ShapeNode
  onChange: (radius: number) => void
}) {
  const max = Math.floor(maxCornerRadius(node))
  const value = Math.round(shapeCornerRadius(node))
  const set = (next: number) =>
    onChange(Math.min(max, Math.max(0, Math.round(Number.isFinite(next) ? next : 0))))
  return (
    <Field label="Corner radius">
      <div className="flex items-center gap-3">
        <Slider
          aria-label="Corner radius"
          min={0}
          max={Math.max(1, max)}
          step={1}
          value={[value]}
          onValueChange={([next]) => set(next ?? 0)}
          className="flex-1"
        />
        <label className="relative w-[4.25rem] shrink-0">
          <span className="sr-only">Corner radius in pixels</span>
          <Input
            type="number"
            min={0}
            max={max}
            value={value}
            onChange={(event) => set(Number(event.currentTarget.value))}
            className="h-8 pr-6 text-right text-xs tabular-nums"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-xs text-[var(--foreground-muted)]"
          >
            px
          </span>
        </label>
      </div>
    </Field>
  )
}
