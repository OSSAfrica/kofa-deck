'use client'

import { useEffect, useRef, useState } from 'react'
import type { ChartNode, ChartValueFormat } from '@kofa/engine'
import { Maximize, Minimize, Trash } from 'reicon-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { ColorPicker } from '@/components/ui/color-picker'
import { CATEGORY_COLORS, parseChartCsv } from '@/lib/charts/chart-definition'
import { useBottomDock } from '@/hooks/use-bottom-dock'

const FORMATS: { value: ChartValueFormat; label: string }[] = [
  { value: 'none', label: 'None' },
  { value: 'number', label: 'Number' },
  { value: 'currency', label: 'Currency (USD)' },
  { value: 'percentage', label: 'Percentage' },
]

export function ChartDataPanel({
  node,
  onChange,
  onClose,
  onToggleMaximize,
  closing,
}: {
  node: ChartNode
  onChange: (node: ChartNode) => void
  onClose: () => void
  onToggleMaximize: (maximized: boolean) => void
  closing: boolean
}) {
  const fileRef = useRef<HTMLInputElement>(null)
  const dockRef = useRef<HTMLElement>(null)
  const [maximized, setMaximized] = useState(false)
  const [message, setMessage] = useState('')
  const update = (patch: Partial<ChartNode>) => onChange({ ...node, ...patch })
  useBottomDock(dockRef)

  const replaceCsv = async (file?: File) => {
    if (!file) return
    try {
      const imported = parseChartCsv(await file.text(), file.name)
      update({
        categories: imported.categories,
        series: imported.series,
        categoryColors: imported.categories.map(
          (_, index) => CATEGORY_COLORS[index % CATEGORY_COLORS.length]!,
        ),
      })
      setMessage('')
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : 'Could not read this CSV file.',
      )
    }
    if (fileRef.current) fileRef.current.value = ''
  }

  return (
    <section
      ref={dockRef}
      aria-label="Chart data editor"
      aria-hidden={closing}
      inert={closing}
      data-dock-closing={closing ? '' : undefined}
      className="kd-dock-surface flex h-full min-h-0 flex-col bg-surface"
    >
      <header className="flex h-14 shrink-0 items-center gap-3 border-b border-border px-4">
        <h2 className="text-sm font-semibold">Edit data</h2>
        <div className="ml-auto flex items-center gap-2">
          <input
            ref={fileRef}
            type="file"
            accept=".csv,text/csv"
            className="sr-only"
            onChange={(event) => void replaceCsv(event.currentTarget.files?.[0])}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => fileRef.current?.click()}
          >
            Replace data
          </Button>
          <label className="flex items-center gap-2 text-xs text-foreground-muted">
            Format
            <Select
              value={node.valueFormat ?? 'none'}
              onValueChange={(value) =>
                update({ valueFormat: value as ChartValueFormat })
              }
            >
              <SelectTrigger aria-label="Number format" className="h-9 w-36 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {FORMATS.map((format) => (
                  <SelectItem key={format.value} value={format.value}>
                    {format.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </label>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={maximized ? 'Restore chart data height' : 'Expand chart data'}
            title={maximized ? 'Restore chart data height' : 'Expand chart data'}
            aria-pressed={maximized}
            onClick={() => {
              const next = !maximized
              setMaximized(next)
              onToggleMaximize(next)
            }}
            className="size-8 text-foreground-muted"
          >
            {maximized ? (
              <Minimize size={15} aria-hidden />
            ) : (
              <Maximize size={15} aria-hidden />
            )}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Close chart data"
            title="Close chart data"
            onClick={onClose}
            className="size-8 rounded-full text-foreground-muted"
          >
            ×
          </Button>
        </div>
      </header>
      <div
        role="region"
        aria-label="Chart data table"
        tabIndex={0}
        onKeyDown={(event) => {
          if (event.target !== event.currentTarget) return

          const scrollDeltas: Record<string, [number, number]> = {
            ArrowDown: [0, 40],
            ArrowLeft: [-40, 0],
            ArrowRight: [40, 0],
            ArrowUp: [0, -40],
          }
          const delta = scrollDeltas[event.key]
          if (!delta) return

          event.preventDefault()
          event.stopPropagation()
          event.currentTarget.scrollBy({ left: delta[0], top: delta[1] })
        }}
        className="min-h-0 flex-1 overflow-auto"
      >
        <table className="w-full min-w-170 border-collapse text-left text-xs">
          <caption className="sr-only">
            {node.title ? `${node.title} chart data` : 'Chart data'}
          </caption>
          <thead className="sticky top-0 z-10 bg-surface-muted text-foreground-muted">
            <tr>
              <th
                scope="col"
                className="w-10 border-b border-r border-border px-2 py-2 text-center font-normal"
              >
                #
              </th>
              <th
                scope="col"
                className="min-w-48 border-b border-r border-border px-3 py-2 font-medium"
              >
                Categories
              </th>
              {node.series.map((series) => (
                <th
                  key={series.id}
                  scope="col"
                  className="min-w-52 border-b border-r border-border px-3 py-1.5 font-medium"
                >
                  <div className="flex items-center justify-between gap-2">
                    <Input
                      aria-label="Series name"
                      value={series.name}
                      className="h-7 border-transparent bg-transparent px-1 text-xs shadow-none"
                      onChange={(event) =>
                        update({
                          series: node.series.map((item) =>
                            item.id === series.id
                              ? { ...item, name: event.currentTarget.value }
                              : item,
                          ),
                        })
                      }
                    />
                    <ColorPicker
                      compact
                      label={`${series.name} color`}
                      value={series.color}
                      onChange={(color) =>
                        update({
                          series: node.series.map((item) =>
                            item.id === series.id ? { ...item, color } : item,
                          ),
                        })
                      }
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Remove ${series.name} series`}
                      title={
                        node.series.length === 1
                          ? 'A chart needs at least one series'
                          : `Remove ${series.name} series`
                      }
                      disabled={node.series.length === 1}
                      className="size-7 shrink-0 text-foreground-faint hover:text-destructive"
                      onClick={() =>
                        update({
                          series: node.series.filter((item) => item.id !== series.id),
                        })
                      }
                    >
                      <Trash size={14} aria-hidden />
                    </Button>
                  </div>
                </th>
              ))}
              <th scope="col" className="w-12 border-b border-border px-2">
                <span className="sr-only">Series actions</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Add series"
                  title="Add series"
                  disabled={node.series.length >= 8}
                  onClick={() =>
                    update({
                      series: [
                        ...node.series,
                        {
                          id: crypto.randomUUID(),
                          name: `Series ${node.series.length + 1}`,
                          color: '#b66bf4',
                          values: node.categories.map(() => 0),
                        },
                      ],
                    })
                  }
                  className="size-8"
                >
                  +
                </Button>
              </th>
            </tr>
          </thead>
          <tbody>
            {node.categories.map((category, index) => (
              <tr key={`${index}-${category}`} className="group border-b border-border">
                <th
                  scope="row"
                  className="border-r border-border px-2 py-1 text-center font-normal text-foreground-muted"
                >
                  {index + 1}
                </th>
                <td className="border-r border-border p-1">
                  <div className="flex items-center gap-1">
                    {node.chartType === 'pie' || node.chartType === 'donut' ? (
                      <ColorPicker
                        compact
                        label={`${category} slice color`}
                        value={
                          node.categoryColors?.[index] ??
                          CATEGORY_COLORS[index % CATEGORY_COLORS.length]!
                        }
                        onChange={(color) =>
                          update({
                            categoryColors: node.categories.map((_, at) =>
                              at === index
                                ? color
                                : (node.categoryColors?.[at] ??
                                  CATEGORY_COLORS[at % CATEGORY_COLORS.length]!),
                            ),
                          })
                        }
                      />
                    ) : null}
                    <CategoryInput
                      index={index}
                      value={category}
                      categories={node.categories}
                      onCommit={(next) =>
                        update({
                          categories: node.categories.map((item, at) =>
                            at === index ? next : item,
                          ),
                        })
                      }
                    />
                  </div>
                </td>
                {node.series.map((series) => (
                  <td key={series.id} className="border-r border-border p-1">
                    <NumberInput
                      aria-label={`${series.name}, ${category}`}
                      value={series.values[index] ?? 0}
                      onCommit={(value) =>
                        update({
                          series: node.series.map((item) =>
                            item.id === series.id
                              ? {
                                  ...item,
                                  values: item.values.map((current, at) =>
                                    at === index ? value : current,
                                  ),
                                }
                              : item,
                          ),
                        })
                      }
                    />
                  </td>
                ))}
                <td className="px-1 text-center">
                  <button
                    type="button"
                    aria-label={`Remove ${category}`}
                    title={`Remove ${category}`}
                    className="text-foreground-faint opacity-0 hover:text-destructive focus:opacity-100 group-hover:opacity-100"
                    onClick={() =>
                      update({
                        categories: node.categories.filter((_, at) => at !== index),
                        categoryColors: node.categoryColors?.filter(
                          (_, at) => at !== index,
                        ),
                        series: node.series.map((series) => ({
                          ...series,
                          values: series.values.filter((_, at) => at !== index),
                        })),
                      })
                    }
                  >
                    ×
                  </button>
                </td>
              </tr>
            ))}
            {node.categories.length < 100 ? (
              <tr>
                <td colSpan={node.series.length + 3} className="p-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="w-full justify-start text-xs text-foreground-muted"
                    onClick={() =>
                      update({
                        categories: [
                          ...node.categories,
                          `Item ${node.categories.length + 1}`,
                        ],
                        categoryColors: [
                          ...(node.categoryColors ??
                            node.categories.map(
                              (_, index) =>
                                CATEGORY_COLORS[index % CATEGORY_COLORS.length]!,
                            )),
                          CATEGORY_COLORS[
                            node.categories.length % CATEGORY_COLORS.length
                          ]!,
                        ],
                        series: node.series.map((series) => ({
                          ...series,
                          values: [...series.values, 0],
                        })),
                      })
                    }
                  >
                    + Add category
                  </Button>
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
        {message ? (
          <p role="alert" className="px-4 py-2 text-xs text-destructive">
            {message}
          </p>
        ) : null}
      </div>
    </section>
  )
}

function CategoryInput({
  index,
  value,
  categories,
  onCommit,
}: {
  index: number
  value: string
  categories: string[]
  onCommit: (value: string) => void
}) {
  const [draft, setDraft] = useState(value)
  useEffect(() => setDraft(value), [value])
  const commit = () => {
    const next = draft.trim()
    if (!next || categories.some((category, at) => at !== index && category === next)) {
      setDraft(value)
      return
    }
    if (next !== value) onCommit(next)
  }
  return (
    <Input
      aria-label={`Category ${index + 1}`}
      value={draft}
      className="h-9 rounded-none border-transparent bg-transparent px-2 shadow-none focus-visible:border-ring"
      onChange={(event) => setDraft(event.currentTarget.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === 'Enter') event.currentTarget.blur()
        if (event.key === 'Escape') setDraft(value)
      }}
    />
  )
}

function NumberInput({
  value,
  onCommit,
  ...props
}: {
  value: number
  onCommit: (value: number) => void
  'aria-label': string
}) {
  const [draft, setDraft] = useState(String(value))
  useEffect(() => setDraft(String(value)), [value])
  return (
    <Input
      {...props}
      type="number"
      step="any"
      value={draft}
      className="h-9 rounded-none border-transparent bg-transparent px-2 shadow-none focus-visible:border-ring"
      onChange={(event) => {
        const next = event.currentTarget.value
        setDraft(next)
        if (!next.trim()) return
        const number = Number(next)
        if (Number.isFinite(number)) onCommit(number)
      }}
      onBlur={() => {
        const number = Number(draft)
        if (!draft.trim() || !Number.isFinite(number)) setDraft(String(value))
        else onCommit(number)
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') setDraft(String(value))
        if (event.key === 'Enter') event.currentTarget.blur()
      }}
    />
  )
}
