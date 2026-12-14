import type { ChartNode, ChartType } from '@kofa/engine'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Field, PanelSection } from './panel-parts'
import { ArrangeControls, type ArrangePosition } from './shape-panel'

const CHART_TYPES: { value: ChartType; label: string }[] = [
  { value: 'column', label: 'Column' },
  { value: 'bar', label: 'Bar' },
  { value: 'line', label: 'Line' },
  { value: 'area', label: 'Area' },
]

export function ChartPanel({
  node,
  onChange,
  onArrange,
  onGroup,
  canGroup,
  onEditData,
}: {
  node: ChartNode
  onChange: (node: ChartNode) => void
  onArrange: (position: ArrangePosition) => void
  onGroup: () => void
  canGroup: boolean
  onEditData: () => void
}) {
  const update = (patch: Partial<ChartNode>) =>
    onChange({
      ...node,
      ...patch,
      ...(patch.title === undefined ? {} : { name: patch.title || 'Chart' }),
    })

  return (
    <div className="space-y-5">
      <PanelSection title="Chart">
        <ArrangeControls onArrange={onArrange} onGroup={onGroup} canGroup={canGroup} />
        <Field label="Chart type">
          <Select
            value={node.chartType}
            onValueChange={(value) => update({ chartType: value as ChartType })}
          >
            <SelectTrigger aria-label="Chart type" className="h-9 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {CHART_TYPES.map((type) => (
                <SelectItem key={type.value} value={type.value}>
                  {type.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field label="Title">
          <Input
            value={node.title}
            onChange={(event) => update({ title: event.currentTarget.value })}
          />
        </Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Category label">
            <Input
              value={node.categoryLabel}
              onChange={(event) => update({ categoryLabel: event.currentTarget.value })}
            />
          </Field>
          <Field label="Value label">
            <Input
              value={node.valueLabel}
              onChange={(event) => update({ valueLabel: event.currentTarget.value })}
            />
          </Field>
        </div>
      </PanelSection>

      <PanelSection title="Data">
        <p className="text-xs leading-relaxed text-[var(--foreground-muted)]">
          Edit category names, values, colors and number format in the data table.
        </p>
        <Button type="button" variant="outline" size="sm" onClick={onEditData}>
          Edit data
        </Button>
      </PanelSection>
    </div>
  )
}
