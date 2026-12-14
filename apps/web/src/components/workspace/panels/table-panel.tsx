import {
  TABLE_LIMITS,
  fontRegistry,
  resizeTableGrid,
  type TableNode,
  type TableTextStyle,
} from '@kofa/engine'
import { ColorPicker } from '@/components/ui/color-picker'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { loadCatalogueFont } from '@/lib/fonts/load-fonts'
import { Field, InlineField, OpacityField, PanelSection } from './panel-parts'
import {
  ArrangeControls,
  TextAlignmentControl,
  type ArrangePosition,
} from './shape-panel'

const COLOR_FIELD = 'w-[9.5rem]'

const WEIGHTS = [
  [300, 'Light'],
  [400, 'Regular'],
  [500, 'Medium'],
  [600, 'Semibold'],
  [700, 'Bold'],
] as const

const hex = (value: string, fallback: string) =>
  /^#[\da-f]{6}(?:[\da-f]{2})?$/i.test(value) ? value : fallback

const counts = (max: number) => Array.from({ length: max }, (_, index) => index + 1)

/** The Design panel for a table (ADR 0020), after Pitch's. */
export function TablePanel({
  node,
  onChange,
  onArrange,
  onGroup,
  canGroup,
}: {
  node: TableNode
  onChange: (node: TableNode) => void
  onArrange: (position: ArrangePosition) => void
  onGroup: () => void
  canGroup: boolean
}) {
  const text = (patch: Partial<TableTextStyle>) =>
    onChange({ ...node, textStyle: { ...node.textStyle, ...patch } })
  const rows = node.cells.length
  const columns = node.columnWidths.length
  const knownFont = fontRegistry.some(
    (font) => font.stack === node.textStyle.fontFamily,
  )

  return (
    <PanelSection title="Table">
      <ArrangeControls onArrange={onArrange} onGroup={onGroup} canGroup={canGroup} />

      <div className="grid grid-cols-2 gap-2">
        {(
          [
            ['Rows', rows, TABLE_LIMITS.maxRows],
            ['Columns', columns, TABLE_LIMITS.maxColumns],
          ] as const
        ).map(([label, value, max]) => (
          <Field key={label} label={label}>
            <Select
              value={String(value)}
              onValueChange={(next) => {
                if (!next) return
                const count = Number(next)
                onChange(
                  label === 'Rows'
                    ? resizeTableGrid(node, count, columns)
                    : resizeTableGrid(node, rows, count),
                )
              }}
            >
              <SelectTrigger aria-label={label} className="h-9 w-full text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {counts(max).map((count) => (
                  <SelectItem key={count} value={String(count)}>
                    {count}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        ))}
      </div>

      <InlineField label="Background">
        <ColorPicker
          className={COLOR_FIELD}
          label="Table background color"
          value={hex(node.fill, '#ffffff')}
          onChange={(fill) => onChange({ ...node, fill })}
        />
      </InlineField>

      <Field label="Font">
        <Select
          value={node.textStyle.fontFamily}
          onValueChange={(fontFamily) => {
            if (!fontFamily) return
            const font = fontRegistry.find((item) => item.stack === fontFamily)
            if (font?.source === 'catalogue')
              void loadCatalogueFont(font.id).catch(() => {})
            text({ fontFamily })
          }}
        >
          <SelectTrigger aria-label="Table font" className="h-9 w-full text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {!knownFont ? (
              <SelectGroup>
                <SelectLabel>Current</SelectLabel>
                <SelectItem value={node.textStyle.fontFamily}>
                  {node.textStyle.fontFamily.split(',')[0]?.replace(/['"]/g, '')}
                </SelectItem>
              </SelectGroup>
            ) : null}
            {(
              [
                ['bundled', 'Core'],
                ['catalogue', 'Catalogue'],
                ['system', 'System'],
              ] as const
            ).map(([source, label]) => (
              <SelectGroup key={source}>
                <SelectLabel>{label}</SelectLabel>
                {fontRegistry
                  .filter((font) => font.source === source)
                  .map((font) => (
                    <SelectItem
                      key={font.id}
                      value={font.stack}
                      style={{ fontFamily: font.stack }}
                    >
                      {font.label}
                    </SelectItem>
                  ))}
              </SelectGroup>
            ))}
          </SelectContent>
        </Select>
        <div className="flex items-center gap-2">
          <ColorPicker
            compact
            label="Table text color"
            value={hex(node.textStyle.color, '#1f2128')}
            onChange={(color) => text({ color })}
          />
          <Input
            type="number"
            min={8}
            max={200}
            aria-label="Table font size"
            value={node.textStyle.fontSize}
            onChange={(event) => {
              const fontSize = Number(event.currentTarget.value)
              if (Number.isFinite(fontSize) && fontSize >= 8)
                text({ fontSize: Math.min(200, fontSize) })
            }}
            className="h-9 w-16 text-right text-xs tabular-nums"
          />
          <Select
            value={String(node.textStyle.fontWeight)}
            onValueChange={(weight) => weight && text({ fontWeight: Number(weight) })}
          >
            <SelectTrigger
              aria-label="Table font weight"
              className="h-9 min-w-0 flex-1 text-xs"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {WEIGHTS.map(([weight, label]) => (
                <SelectItem key={weight} value={String(weight)}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </Field>

      <Field label="Text alignment">
        <div className="flex items-center gap-2">
          <TextAlignmentControl
            showLabel={false}
            value={node.textStyle.textAlign}
            onChange={(textAlign) => text({ textAlign })}
          />
          <Select
            value={node.textStyle.verticalAlign}
            onValueChange={(value) =>
              value && text({ verticalAlign: value as TableTextStyle['verticalAlign'] })
            }
          >
            <SelectTrigger
              aria-label="Table vertical alignment"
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

      <InlineField label="Header">
        <Switch
          aria-label="Header row"
          checked={node.header}
          onCheckedChange={(header) => onChange({ ...node, header })}
        />
      </InlineField>
      <InlineField label="Alternating rows">
        <Switch
          aria-label="Alternating rows"
          checked={node.banded}
          onCheckedChange={(banded) => onChange({ ...node, banded })}
        />
      </InlineField>
      {node.banded ? (
        <InlineField label="Row color">
          <ColorPicker
            className={COLOR_FIELD}
            label="Alternating row color"
            // Until a colour is chosen, rows show a light tint of the text colour.
            value={hex(node.bandFill ?? '', '#f4f4f3')}
            onChange={(bandFill) => onChange({ ...node, bandFill })}
          />
        </InlineField>
      ) : null}
      <InlineField label="Borders">
        <Switch
          aria-label="Borders"
          checked={node.borders.visible}
          onCheckedChange={(visible) =>
            onChange({ ...node, borders: { ...node.borders, visible } })
          }
        />
      </InlineField>
      {node.borders.visible ? (
        <InlineField label="Border color">
          <ColorPicker
            className={COLOR_FIELD}
            label="Table border color"
            value={hex(node.borders.color, '#d9dbe1')}
            onChange={(color) =>
              onChange({ ...node, borders: { ...node.borders, color } })
            }
          />
        </InlineField>
      ) : null}

      <OpacityField
        value={node.transform.opacity}
        onChange={(opacity) =>
          onChange({ ...node, transform: { ...node.transform, opacity } })
        }
      />
    </PanelSection>
  )
}
