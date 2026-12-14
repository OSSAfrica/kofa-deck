'use client'

import type { ChartNode, ChartType } from '@kofa/engine'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogBackdrop,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@ui-sdk/react/dialog'
import { Chart as ChartIcon, ClipboardImport } from 'reicon-react'
import { useRef, useState } from 'react'
import {
  CATEGORY_COLORS,
  DEFAULT_CHART_CATEGORIES,
  DEFAULT_CHART_SERIES,
  parseChartCsv,
} from '@/lib/charts/chart-definition'

type ChartSelection = Pick<
  ChartNode,
  | 'chartType'
  | 'title'
  | 'categories'
  | 'series'
  | 'categoryLabel'
  | 'valueLabel'
  | 'layout'
  | 'showPoints'
  | 'categoryColors'
>

const OPTIONS: {
  type: ChartType
  name: string
  family: 'Column & bar charts' | 'Line & area charts' | 'Pie & donut charts'
  preview: number
  layout?: 'grouped' | 'stacked'
  showPoints?: boolean
  seriesCount: 1 | 2
}[] = [
  {
    type: 'column',
    name: 'Column chart',
    family: 'Column & bar charts',
    preview: 0,
    seriesCount: 1,
  },
  {
    type: 'column',
    name: 'Grouped columns',
    family: 'Column & bar charts',
    preview: 1,
    layout: 'grouped',
    seriesCount: 2,
  },
  {
    type: 'column',
    name: 'Stacked columns',
    family: 'Column & bar charts',
    preview: 2,
    layout: 'stacked',
    seriesCount: 2,
  },
  {
    type: 'bar',
    name: 'Bar chart',
    family: 'Column & bar charts',
    preview: 3,
    seriesCount: 1,
  },
  {
    type: 'bar',
    name: 'Grouped bars',
    family: 'Column & bar charts',
    preview: 4,
    layout: 'grouped',
    seriesCount: 2,
  },
  {
    type: 'bar',
    name: 'Stacked bars',
    family: 'Column & bar charts',
    preview: 5,
    layout: 'stacked',
    seriesCount: 2,
  },
  {
    type: 'line',
    name: 'Line chart',
    family: 'Line & area charts',
    preview: 6,
    showPoints: false,
    seriesCount: 1,
  },
  {
    type: 'line',
    name: 'Line with points',
    family: 'Line & area charts',
    preview: 7,
    showPoints: true,
    seriesCount: 1,
  },
  {
    type: 'line',
    name: 'Multiple lines',
    family: 'Line & area charts',
    preview: 8,
    showPoints: false,
    seriesCount: 2,
  },
  {
    type: 'line',
    name: 'Multiple lines with points',
    family: 'Line & area charts',
    preview: 9,
    showPoints: true,
    seriesCount: 2,
  },
  {
    type: 'area',
    name: 'Area chart',
    family: 'Line & area charts',
    preview: 10,
    layout: 'grouped',
    seriesCount: 1,
  },
  {
    type: 'area',
    name: 'Stacked area',
    family: 'Line & area charts',
    preview: 11,
    layout: 'stacked',
    seriesCount: 2,
  },
  {
    type: 'pie',
    name: 'Pie chart',
    family: 'Pie & donut charts',
    preview: 12,
    seriesCount: 1,
  },
  {
    type: 'donut',
    name: 'Donut chart',
    family: 'Pie & donut charts',
    preview: 13,
    seriesCount: 1,
  },
]

function MiniChart({ index }: { index: number }) {
  const purple = '#7055ff'
  const violet = '#b66bf4'
  const orange = '#ffb353'
  const columnBaseline = (
    <path
      d="M10 76H110"
      stroke="#e3e4e9"
      strokeWidth="7"
      strokeDasharray="1 21"
      strokeLinecap="round"
    />
  )
  if (index >= 12) {
    const segments = [
      { start: -90, end: 30, color: purple },
      { start: 30, end: 135, color: orange },
      { start: 135, end: 225, color: violet },
      { start: 225, end: 270, color: '#4ab8a4' },
    ]
    const arc = (start: number, end: number) => {
      const point = (angle: number) => {
        const radians = (angle * Math.PI) / 180
        return [60 + Math.cos(radians) * 30, 44 + Math.sin(radians) * 30]
      }
      const [sx, sy] = point(start)
      const [ex, ey] = point(end)
      return `M60 44 L${sx} ${sy} A30 30 0 0 1 ${ex} ${ey} Z`
    }
    return (
      <svg viewBox="0 0 120 88" aria-hidden="true" className="size-full">
        {segments.map((segment) => (
          <path
            key={segment.start}
            d={arc(segment.start, segment.end)}
            fill={segment.color}
          />
        ))}
        {index === 13 ? <circle cx="60" cy="44" r="13" fill="white" /> : null}
      </svg>
    )
  }
  if (index <= 5) {
    const horizontal = index >= 3
    const grouped = index === 1 || index === 4
    const stacked = index === 2 || index === 5
    return (
      <svg viewBox="0 0 120 88" aria-hidden="true" className="size-full">
        {horizontal ? null : columnBaseline}
        {[0, 1, 2, 3].map((item) => {
          const length = horizontal ? [48, 66, 82, 40][item] : [32, 58, 44, 62][item]
          const start = 12 + item * 27
          return horizontal ? (
            <g key={item}>
              <rect
                x="10"
                y={13 + item * 18}
                width="6"
                height="6"
                rx="1.5"
                fill="#dfe1e7"
              />
              <rect
                x="22"
                y={11 + item * 18}
                width={stacked ? length * 0.62 : length}
                height="5"
                rx="2"
                fill={purple}
              />
              {(grouped || stacked) && (
                <rect
                  x={stacked ? 22 + length * 0.62 : 22}
                  y={grouped ? 18 + item * 18 : 11 + item * 18}
                  width={stacked ? length * 0.38 : length * 0.72}
                  height="5"
                  rx="2"
                  fill={stacked ? orange : violet}
                />
              )}
            </g>
          ) : (
            <g key={item}>
              <rect
                x={start}
                y={stacked ? 68 - length * 0.58 : 68 - length}
                width={grouped ? 5 : 8}
                height={stacked ? length * 0.58 : length}
                rx="2"
                fill={purple}
              />
              {(grouped || stacked) && (
                <rect
                  x={stacked ? start : start + 8}
                  y={stacked ? 68 - length : 68 - length * 0.72}
                  width={grouped ? 5 : 8}
                  height={stacked ? length * 0.42 : length * 0.72}
                  rx="2"
                  fill={stacked ? orange : violet}
                />
              )}
            </g>
          )
        })}
      </svg>
    )
  }
  const paths = [
    'M8 62 C24 46 30 24 48 34 S72 50 108 22',
    'M8 62 L34 34 L60 43 L100 22',
    'M8 62 C24 46 30 24 48 34 S72 50 108 22',
    'M8 62 L34 34 L60 43 L100 22',
  ]
  if (index >= 10) {
    return (
      <svg viewBox="0 0 120 88" aria-hidden="true" className="size-full">
        <path
          d="M8 68 C26 48 28 25 52 37 S78 48 108 18 V70 H8Z"
          fill={index === 10 ? violet : purple}
          opacity=".72"
        />
        {index === 11 && (
          <path
            d="M8 55 C30 45 34 30 55 40 S82 54 108 35 V70 H8Z"
            fill={orange}
            opacity=".76"
          />
        )}
        {columnBaseline}
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 120 88" aria-hidden="true" className="size-full">
      {columnBaseline}
      <path
        d={paths[index % paths.length]}
        fill="none"
        stroke={purple}
        strokeWidth="3"
        strokeLinecap="round"
      />
      {(index === 7 || index === 9) &&
        [8, 34, 60, 100].map((x, i) => (
          <circle key={x} cx={x} cy={[62, 34, 43, 22][i]} r="3.5" fill={purple} />
        ))}
      {index === 8 && (
        <path
          d="M8 46 C24 52 30 28 48 42 S72 56 108 34"
          fill="none"
          stroke={orange}
          strokeWidth="2.5"
        />
      )}
      {index === 9 &&
        [8, 34, 60, 100].map((x, i) => (
          <circle key={x} cx={x} cy={[46, 50, 56, 34][i]} r="3.5" fill={orange} />
        ))}
    </svg>
  )
}

export function ChartPicker({
  onSelect,
}: {
  onSelect: (chart: ChartSelection) => void
}) {
  const [open, setOpen] = useState(false)
  const [message, setMessage] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  const select = (option: (typeof OPTIONS)[number]) => {
    onSelect({
      chartType: option.type,
      title: option.name,
      categoryLabel: 'Category',
      valueLabel: 'Value',
      categories: [...DEFAULT_CHART_CATEGORIES],
      layout: option.layout ?? 'grouped',
      ...(option.type === 'pie' || option.type === 'donut'
        ? {
            categoryColors: [
              ...CATEGORY_COLORS.slice(0, DEFAULT_CHART_CATEGORIES.length),
            ],
          }
        : {}),
      ...(option.showPoints === undefined ? {} : { showPoints: option.showPoints }),
      series: DEFAULT_CHART_SERIES.slice(0, option.seriesCount).map((series) => ({
        ...series,
        values: [...series.values],
      })),
    })
    setOpen(false)
  }

  const importCsv = async (file?: File) => {
    if (!file) return
    try {
      const imported = parseChartCsv(await file.text(), file.name)
      onSelect({
        chartType: 'column',
        categoryLabel: 'Category',
        valueLabel: 'Value',
        ...imported,
      })
      setMessage('')
      setOpen(false)
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : 'Could not read this CSV file.',
      )
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button
            variant="ghost"
            size="sm"
            className="font-medium text-[var(--foreground-muted)] hover:text-[var(--foreground)]"
          />
        }
      >
        <ChartIcon size={16} weight="Outline" />
        Chart
      </DialogTrigger>
      <DialogBackdrop className="kd-backdrop fixed inset-0 z-[80] bg-black/25 backdrop-blur-[2px]" />
      <DialogContent className="kd-dialog fixed left-1/2 top-1/2 z-[81] grid h-[min(780px,calc(100dvh-36px))] w-[min(1120px,calc(100vw-32px))] -translate-x-1/2 -translate-y-1/2 grid-cols-[232px_minmax(0,1fr)] overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] text-[var(--foreground)] shadow-2xl outline-none">
        <DialogTitle className="sr-only">Add a chart</DialogTitle>
        <DialogDescription className="sr-only">
          Choose a chart style or import chart data from a CSV file.
        </DialogDescription>
        <aside className="flex min-h-0 flex-col border-r border-[var(--border)] p-3">
          <p className="px-2 py-2 text-xs font-medium text-[var(--foreground-muted)]">
            Charts
          </p>
          <Button
            variant="ghost"
            className="justify-start gap-2.5 bg-[var(--surface-muted)] font-medium"
          >
            <ChartIcon size={17} weight="Outline" /> Chart types
          </Button>
          <p className="mt-4 px-2 py-2 text-xs font-medium text-[var(--foreground-muted)]">
            Integrations
          </p>
          <Button
            variant="ghost"
            className="justify-start gap-2.5"
            onClick={() => fileRef.current?.click()}
          >
            <ClipboardImport size={18} weight="Outline" /> Import a CSV
          </Button>
          {['Google Sheets', 'Google Analytics', 'ChartMogul'].map((source) => (
            <div
              key={source}
              className="flex h-10 items-center justify-between px-3 text-sm text-[var(--foreground-muted)]"
            >
              <span>{source}</span>
              <span className="text-[10px] text-[var(--foreground-faint)]">Soon</span>
            </div>
          ))}
          <input
            ref={fileRef}
            type="file"
            accept=".csv,text/csv"
            className="sr-only"
            onChange={(event) => void importCsv(event.currentTarget.files?.[0])}
          />
          {message ? (
            <p role="alert" className="mt-3 px-2 text-xs text-destructive">
              {message}
            </p>
          ) : null}
          <p className="mt-auto rounded-lg bg-[var(--surface-muted)] p-3 text-xs leading-relaxed text-[var(--foreground-muted)]">
            Charts stay editable. Add a CSV now; spreadsheet connections can come later.
          </p>
        </aside>
        <div className="min-h-0 overflow-y-auto p-6">
          <section aria-labelledby="chart-bar-heading" className="space-y-4">
            <h2 id="chart-bar-heading" className="text-sm font-semibold">
              Column &amp; bar charts
            </h2>
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
              {OPTIONS.filter((option) => option.family === 'Column & bar charts').map(
                (option) => (
                  <button
                    key={`${option.preview}`}
                    type="button"
                    onClick={() => select(option)}
                    className="group rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 text-left transition hover:border-[var(--ring)] hover:bg-[var(--surface-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                  >
                    <span className="block aspect-[1.35]">
                      <MiniChart index={option.preview} />
                    </span>
                    <span className="mt-2 block text-xs font-medium">
                      {option.name}
                    </span>
                  </button>
                ),
              )}
            </div>
          </section>
          <section aria-labelledby="chart-line-heading" className="mt-8 space-y-4">
            <h2 id="chart-line-heading" className="text-sm font-semibold">
              Line &amp; area charts
            </h2>
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              {OPTIONS.filter((option) => option.family === 'Line & area charts').map(
                (option) => (
                  <button
                    key={`${option.preview}`}
                    type="button"
                    onClick={() => select(option)}
                    className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 text-left transition hover:border-[var(--ring)] hover:bg-[var(--surface-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                  >
                    <span className="block aspect-[1.35]">
                      <MiniChart index={option.preview} />
                    </span>
                    <span className="mt-2 block text-xs font-medium">
                      {option.name}
                    </span>
                  </button>
                ),
              )}
            </div>
          </section>
          <section aria-labelledby="chart-pie-heading" className="mt-8 space-y-4">
            <h2 id="chart-pie-heading" className="text-sm font-semibold">
              Pie &amp; donut charts
            </h2>
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              {OPTIONS.filter((option) => option.family === 'Pie & donut charts').map(
                (option) => (
                  <button
                    key={option.preview}
                    type="button"
                    onClick={() => select(option)}
                    className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 text-left transition hover:border-[var(--ring)] hover:bg-[var(--surface-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                  >
                    <span className="block aspect-[1.35]">
                      <MiniChart index={option.preview} />
                    </span>
                    <span className="mt-2 block text-xs font-medium">
                      {option.name}
                    </span>
                  </button>
                ),
              )}
            </div>
          </section>
        </div>
      </DialogContent>
    </Dialog>
  )
}
