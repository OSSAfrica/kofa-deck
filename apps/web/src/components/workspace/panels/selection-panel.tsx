import { fontRegistry, type SceneNode, type TextNode } from '@kofa/engine'
import {
  Align3Bottom,
  Align3Left,
  Align3Right,
  Align3Top,
  AlignHCenter,
  AlignHSpacing,
  AlignVCenter,
  AlignVSpacing,
  Bold,
  Italic,
  Underline,
} from 'reicon-react'
import { Button } from '@/components/ui/button'
import { ColorPicker } from '@/components/ui/color-picker'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'
import {
  ArrangeControls,
  TextAlignmentControl,
  type ArrangePosition,
} from './shape-panel'
import {
  Field,
  OpacityField,
  PanelSection,
  ShadowField,
  type ShadowPreset,
} from './panel-parts'

export type SelectionAlignment =
  | 'left'
  | 'horizontal-center'
  | 'right'
  | 'top'
  | 'vertical-center'
  | 'bottom'

export type SelectionDistribution = 'horizontal' | 'vertical'

export type TextSelectionStyle = {
  fontFamily: string
  fontSize: number
  fontWeight: number
  fontStyle: 'normal' | 'italic'
  underline: boolean
  fill: string
  textAlign: TextNode['typography']['textAlign']
}

export function MultiSelectionPanel({
  nodes,
  canGroup,
  opacity,
  opacityMixed,
  shadow,
  textStyle,
  mixedText,
  onArrange,
  onGroup,
  onAlign,
  onDistribute,
  onOpacity,
  onShadow,
  onEditStart,
  onTextStyle,
}: {
  nodes: readonly SceneNode[]
  canGroup: boolean
  opacity: number
  opacityMixed: boolean
  shadow: { preset: ShadowPreset; strength: number; mixed: boolean } | null
  textStyle: TextSelectionStyle | null
  mixedText: Partial<Record<keyof TextSelectionStyle, boolean>>
  onArrange: (position: ArrangePosition) => void
  onGroup: () => void
  onAlign: (alignment: SelectionAlignment) => void
  onDistribute: (axis: SelectionDistribution) => void
  onOpacity: (value: number) => void
  onShadow: (value: { preset: ShadowPreset; strength: number }) => void
  onEditStart: () => void
  onTextStyle: (patch: Partial<TextSelectionStyle>) => void
}) {
  const types = new Set(nodes.map((node) => node.type))
  const title =
    types.size > 1
      ? 'Mixed blocks'
      : nodes[0]?.type === 'text'
        ? 'Text'
        : nodes[0]?.type === 'shape'
          ? 'Shapes'
          : nodes[0]?.type === 'sticky'
            ? 'Sticky notes'
            : nodes[0]?.type === 'image'
              ? 'Images'
              : 'Groups'

  return (
    <div className="space-y-4">
      <PanelSection title={title}>
        <ArrangeControls onArrange={onArrange} onGroup={onGroup} canGroup={canGroup} />
        <Field label="Align">
          <div className="flex items-center justify-between rounded-md border border-[var(--border)] p-0.5">
            <AlignmentButton label="Align left" onClick={() => onAlign('left')}>
              <Align3Left size={16} weight="Outline" />
            </AlignmentButton>
            <AlignmentButton
              label="Align horizontal center"
              onClick={() => onAlign('horizontal-center')}
            >
              <AlignHCenter size={16} weight="Outline" />
            </AlignmentButton>
            <AlignmentButton label="Align right" onClick={() => onAlign('right')}>
              <Align3Right size={16} weight="Outline" />
            </AlignmentButton>
            <span className="mx-0.5 h-5 w-px bg-[var(--border)]" />
            <AlignmentButton label="Align top" onClick={() => onAlign('top')}>
              <Align3Top size={16} weight="Outline" />
            </AlignmentButton>
            <AlignmentButton
              label="Align vertical center"
              onClick={() => onAlign('vertical-center')}
            >
              <AlignVCenter size={16} weight="Outline" />
            </AlignmentButton>
            <AlignmentButton label="Align bottom" onClick={() => onAlign('bottom')}>
              <Align3Bottom size={16} weight="Outline" />
            </AlignmentButton>
          </div>
        </Field>
        {nodes.length >= 3 ? (
          <Field label="Spacing">
            <div className="flex items-center gap-1 rounded-md border border-[var(--border)] p-0.5">
              <AlignmentButton
                label="Distribute horizontal spacing"
                onClick={() => onDistribute('horizontal')}
              >
                <AlignHSpacing size={16} weight="Outline" />
              </AlignmentButton>
              <AlignmentButton
                label="Distribute vertical spacing"
                onClick={() => onDistribute('vertical')}
              >
                <AlignVSpacing size={16} weight="Outline" />
              </AlignmentButton>
            </div>
          </Field>
        ) : null}
      </PanelSection>

      {textStyle ? (
        <TextSelectionFields
          value={textStyle}
          mixed={mixedText}
          onChange={onTextStyle}
          onEditStart={onEditStart}
        />
      ) : null}

      <section className="space-y-4 border-t border-[var(--border)] pt-4">
        <OpacityField
          value={opacity}
          mixed={opacityMixed}
          onChange={onOpacity}
          onChangeStart={onEditStart}
        />
        {shadow ? (
          <ShadowField
            preset={shadow.preset}
            mixed={shadow.mixed}
            strength={shadow.strength}
            onChange={onShadow}
            onChangeStart={onEditStart}
          />
        ) : null}
      </section>
    </div>
  )
}

function AlignmentButton({
  label,
  onClick,
  children,
}: {
  label: string
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <TooltipProvider delayDuration={300}>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={label}
            className="h-8 min-w-8 gap-1 rounded px-1.5 text-[var(--foreground-muted)] hover:text-[var(--foreground)]"
            onClick={onClick}
          >
            {children}
          </Button>
        </TooltipTrigger>
        <TooltipContent side="top">{label}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}

function TextSelectionFields({
  value,
  mixed,
  onChange,
  onEditStart,
}: {
  value: TextSelectionStyle
  mixed: Partial<Record<keyof TextSelectionStyle, boolean>>
  onChange: (patch: Partial<TextSelectionStyle>) => void
  onEditStart: () => void
}) {
  return (
    <PanelSection title="Text formatting">
      <Field label="Font">
        <Select
          value={mixed.fontFamily ? undefined : value.fontFamily}
          onValueChange={(fontFamily) => fontFamily && onChange({ fontFamily })}
        >
          <SelectTrigger
            aria-label="Font family"
            className="h-9 w-full text-xs"
            onFocus={onEditStart}
          >
            <SelectValue placeholder={mixed.fontFamily ? 'Mixed fonts' : 'Font'} />
          </SelectTrigger>
          <SelectContent>
            {fontRegistry.map((font) => (
              <SelectItem key={font.id} value={font.stack}>
                {font.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1">
            <ColorPicker
              compact
              label={mixed.fill ? 'Mixed text colors' : 'Text color'}
              value={value.fill}
              onFocus={onEditStart}
              onChange={(fill) => onChange({ fill })}
            />
            {mixed.fill ? (
              <span className="text-[10px] text-[var(--foreground-muted)]">Mixed</span>
            ) : null}
          </div>
          <Input
            aria-label="Font size"
            inputMode="numeric"
            placeholder={mixed.fontSize ? 'Mixed' : undefined}
            value={mixed.fontSize ? '' : value.fontSize}
            onFocus={onEditStart}
            onChange={(event) => {
              const fontSize = Number(event.currentTarget.value)
              if (Number.isFinite(fontSize) && fontSize > 0) onChange({ fontSize })
            }}
            className="h-9 w-[4.5rem] text-xs tabular-nums"
          />
          <Select
            value={mixed.fontWeight ? undefined : String(value.fontWeight)}
            onValueChange={(fontWeight) =>
              fontWeight && onChange({ fontWeight: Number(fontWeight) })
            }
          >
            <SelectTrigger
              aria-label="Font weight"
              className="h-9 min-w-0 flex-1 text-xs"
              onFocus={onEditStart}
            >
              <SelectValue placeholder={mixed.fontWeight ? 'Mixed' : 'Weight'} />
            </SelectTrigger>
            <SelectContent>
              {[400, 500, 600, 700].map((weight) => (
                <SelectItem key={weight} value={String(weight)}>
                  {weight === 400
                    ? 'Regular'
                    : weight === 500
                      ? 'Medium'
                      : weight === 600
                        ? 'Semibold'
                        : 'Bold'}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </Field>
      <div className="flex items-center justify-between gap-3">
        <Field label="Text alignment" className="min-w-0">
          <TextAlignmentControl
            showLabel={false}
            value={mixed.textAlign ? 'mixed' : value.textAlign}
            onChange={(textAlign) => onChange({ textAlign })}
            onChangeStart={onEditStart}
          />
        </Field>
        <div
          role="group"
          aria-label="Text style"
          className="flex shrink-0 items-center rounded-md border border-[var(--border)] p-0.5"
        >
          <TextStyleButton
            label="Bold"
            pressed={mixed.fontWeight ? 'mixed' : value.fontWeight >= 600}
            onEditStart={onEditStart}
            onClick={() =>
              onChange({
                fontWeight: mixed.fontWeight || value.fontWeight < 600 ? 700 : 400,
              })
            }
          >
            <Bold size={14} weight="Outline" />
          </TextStyleButton>
          <TextStyleButton
            label="Italic"
            pressed={mixed.fontStyle ? 'mixed' : value.fontStyle === 'italic'}
            onEditStart={onEditStart}
            onClick={() =>
              onChange({
                fontStyle:
                  mixed.fontStyle || value.fontStyle === 'normal' ? 'italic' : 'normal',
              })
            }
          >
            <Italic size={14} weight="Outline" />
          </TextStyleButton>
          <TextStyleButton
            label="Underline"
            pressed={mixed.underline ? 'mixed' : value.underline}
            onEditStart={onEditStart}
            onClick={() =>
              onChange({ underline: mixed.underline ? true : !value.underline })
            }
          >
            <Underline size={14} weight="Outline" />
          </TextStyleButton>
        </div>
      </div>
    </PanelSection>
  )
}

function TextStyleButton({
  label,
  pressed,
  onClick,
  onEditStart,
  children,
}: {
  label: string
  pressed: boolean | 'mixed'
  onClick: () => void
  onEditStart: () => void
  children: React.ReactNode
}) {
  return (
    <TooltipProvider delayDuration={300}>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={label}
            aria-pressed={pressed === 'mixed' ? 'mixed' : pressed}
            onMouseDown={onEditStart}
            className={cn(
              'size-7',
              pressed === true && 'bg-[var(--surface-muted)] text-[var(--foreground)]',
            )}
            onClick={onClick}
          >
            {children}
          </Button>
        </TooltipTrigger>
        <TooltipContent side="top">{label}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}
