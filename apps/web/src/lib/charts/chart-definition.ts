import {
  areaY,
  barX,
  barY,
  colorLegend,
  colorLegendItems,
  createChartScene,
  defineChart,
  group,
  lineY,
  renderChartSvg,
  stack,
} from '@tanstack/charts'
import type {
  ChartMotionContext,
  ChartMotionDefinition,
  ChartValue,
  StaticChartDefinition,
} from '@tanstack/charts'
import { scaleBand } from '@tanstack/charts/scales/band'
import { scaleLinear } from '@tanstack/charts/scales/linear'
import { scalePoint } from '@tanstack/charts/scales/point'
import { scaleOrdinal } from '@tanstack/charts/scales/ordinal'
import { pie, polar, radialArc } from '@tanstack/charts/polar'
import type { ChartNode, ChartSeries } from '@kofa/engine'

export type ChartRow = {
  category: string
  series: string
  value: number
  color: string
}

export const DEFAULT_CHART_SERIES: ChartSeries[] = [
  { id: 'revenue', name: 'Revenue', color: '#6a50ff', values: [32, 54, 44, 72] },
  { id: 'profit', name: 'Profit', color: '#ffb35b', values: [14, 28, 20, 45] },
]

export const DEFAULT_CHART_CATEGORIES = ['Q1', 'Q2', 'Q3', 'Q4']
export const CATEGORY_COLORS = [
  '#6a50ff',
  '#ffb35b',
  '#4ab8a4',
  '#ec6c8b',
  '#5488e8',
  '#8b94a3',
  '#b66bf4',
  '#c9a23f',
]

export function chartRows(node: ChartNode): ChartRow[] {
  return node.categories.flatMap((category, index) =>
    node.series.map((series) => ({
      category,
      series: series.id,
      value: series.values[index] ?? 0,
      color: series.color,
    })),
  )
}

function chartMotion<TDatum>(node: ChartNode): ChartMotionDefinition<TDatum> {
  if (node.reveal === 'none') return false
  return (context: ChartMotionContext<TDatum>) =>
    context.phase === 'enter'
      ? {
          path: 'morph' as const,
          delay:
            context.role === 'bar' || context.role === 'arc'
              ? Math.min(context.datumIndex, 14) * 32
              : context.seriesIndex * 72,
        }
      : undefined
}

function numberFormat(node: ChartNode) {
  const format = node.valueFormat ?? 'none'
  if (format === 'currency') {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 2,
    }).format
  }
  if (format === 'percentage') {
    return new Intl.NumberFormat('en-US', {
      style: 'percent',
      maximumFractionDigits: 1,
    }).format
  }
  if (format === 'number') {
    return new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format
  }
  return (value: number) => String(value)
}

function chartColor(node: ChartNode) {
  return {
    scale: scaleOrdinal<string, string>(
      node.series.map((series) => series.id),
      node.series.map((series) => series.color),
    ),
    legend: colorLegend({
      label: 'Series',
      placement: 'bottom',
      items: colorLegendItems<string>({
        label: {
          format: (id) => node.series.find((series) => series.id === id)?.name ?? id,
        },
      }),
    }),
  }
}

export function defineColumnChart(node: ChartNode) {
  const rows = chartRows(node)
  const format = numberFormat(node)
  return defineChart({
    title: node.title,
    motion: chartMotion(node),
    marks: [
      barY(rows, {
        x: 'category',
        y: 'value',
        z: 'series',
        color: 'series',
        layout: node.layout === 'stacked' ? stack() : group({ padding: 0.12 }),
        radius: 3,
      }),
    ],
    scales: {
      x: {
        scale: () => scaleBand<string>().domain(node.categories).padding(0.2),
        axis: { label: node.categoryLabel },
      },
      y: {
        scale: scaleLinear,
        nice: true,
        grid: true,
        axis: { label: node.valueLabel, ticks: { format } },
      },
    },
    color: chartColor(node),
  })
}

export function defineBarChart(node: ChartNode) {
  const rows = chartRows(node)
  const format = numberFormat(node)
  return defineChart({
    title: node.title,
    motion: chartMotion(node),
    marks: [
      barX(rows, {
        x: 'value',
        y: 'category',
        z: 'series',
        color: 'series',
        layout: node.layout === 'stacked' ? stack() : group({ padding: 0.12 }),
        radius: 3,
      }),
    ],
    scales: {
      x: {
        scale: scaleLinear,
        nice: true,
        grid: true,
        axis: { label: node.valueLabel, ticks: { format } },
      },
      y: {
        scale: () => scaleBand<string>().domain(node.categories).padding(0.2),
        axis: { label: node.categoryLabel },
      },
    },
    color: chartColor(node),
  })
}

export function defineLineChart(node: ChartNode) {
  const rows = chartRows(node)
  const format = numberFormat(node)
  return defineChart({
    title: node.title,
    motion: chartMotion(node),
    marks: [
      lineY(rows, {
        x: 'category',
        y: 'value',
        z: 'series',
        color: 'series',
        strokeWidth: 3,
        points: node.showPoints ?? true,
      }),
    ],
    scales: {
      x: {
        scale: () => scalePoint<string>().domain(node.categories).padding(0.15),
        axis: { label: node.categoryLabel },
      },
      y: {
        scale: scaleLinear,
        nice: true,
        grid: true,
        axis: { label: node.valueLabel, ticks: { format } },
      },
    },
    color: chartColor(node),
  })
}

export function defineAreaChart(node: ChartNode) {
  const rows = chartRows(node)
  const format = numberFormat(node)
  return defineChart({
    title: node.title,
    motion: chartMotion(node),
    marks: [
      areaY(rows, {
        x: 'category',
        y: 'value',
        z: 'series',
        color: 'series',
        ...(node.layout === 'stacked' ? { layout: stack() } : {}),
        fillOpacity: 0.42,
      }),
    ],
    scales: {
      x: {
        scale: () => scalePoint<string>().domain(node.categories).padding(0.15),
        axis: { label: node.categoryLabel },
      },
      y: {
        scale: scaleLinear,
        nice: true,
        grid: true,
        axis: { label: node.valueLabel, ticks: { format } },
      },
    },
    color: chartColor(node),
  })
}

export function definePieChart(node: ChartNode) {
  const values = node.series[0]!.values
  const rows = node.categories.map((category, index) => ({
    category,
    value: values[index] ?? 0,
  }))
  const colors =
    node.categoryColors ??
    node.categories.map((_, index) => CATEGORY_COLORS[index % CATEGORY_COLORS.length]!)
  const slices = pie(rows, { value: 'value' })
  return defineChart({
    title: node.title,
    motion: chartMotion(node),
    marks: [
      polar({
        inset: 8,
        radiusRatio: 0.84,
        marks: [
          radialArc(slices, {
            color: 'category',
            key: 'category',
            innerRadius: node.chartType === 'donut' ? ({ radius }) => radius * 0.58 : 0,
            cornerRadius: 3,
          }),
        ],
        scales: { angle: null, radius: null },
      }),
    ],
    scales: { x: null, y: null },
    color: {
      scale: scaleOrdinal<string, string>(node.categories, colors),
      legend: colorLegend({
        label: 'Category',
        placement: 'bottom',
        items: colorLegendItems<string>({
          label: { format: (category) => category },
        }),
      }),
    },
  })
}

export function renderNodeChartSvg(
  node: ChartNode,
  width = node.transform.width,
  height = node.transform.height,
) {
  const exportDefinition = <TX extends ChartValue, TY extends ChartValue>(
    definition: StaticChartDefinition<ChartRow, TX, TY>,
  ) =>
    renderChartSvg(createChartScene(definition, { width, height }), {
      ariaLabel: node.title || 'Chart',
      idPrefix: `kofa-chart-${node.id.replace(/[^a-zA-Z0-9_-]/g, '-')}`,
    })
  if (node.chartType === 'pie' || node.chartType === 'donut') {
    const definition = definePieChart(node)
    return renderChartSvg(createChartScene(definition, { width, height }), {
      ariaLabel: node.title || 'Chart',
      idPrefix: `kofa-chart-${node.id.replace(/[^a-zA-Z0-9_-]/g, '-')}`,
    })
  }
  if (node.chartType === 'column') return exportDefinition(defineColumnChart(node))
  if (node.chartType === 'bar') return exportDefinition(defineBarChart(node))
  if (node.chartType === 'line') return exportDefinition(defineLineChart(node))
  return exportDefinition(defineAreaChart(node))
}

/** Parse CSV or tab-separated spreadsheet data, including quoted cells. */
export function parseChartSpreadsheetData(
  source: string,
  title: string,
): Pick<ChartNode, 'title' | 'categories' | 'series'> {
  return parseChartSpreadsheetRows(parseDelimitedRows(source), title)
}

/** Validate spreadsheet rows for a chart without depending on their file format. */
export function parseChartSpreadsheetRows(
  sourceRows: string[][],
  title: string,
): Pick<ChartNode, 'title' | 'categories' | 'series'> {
  const rows = sourceRows
    .map((row) => row.map((cell) => cell.trim()))
    .filter((row) => row.some(Boolean))
  if (rows.length < 2 || rows[0]!.length < 2) {
    throw new Error('Use a header row, category names and at least one numeric column.')
  }
  return chartDataFromRows(rows, title)
}

/** Read quoted CSV or TSV cells into rows for preview and validation. */
export function parseDelimitedRows(source: string): string[][] {
  if (source.length > 1_000_000) {
    throw new Error('Spreadsheet files must be smaller than 1 MB.')
  }
  source = source.replace(/^\uFEFF/, '')
  let commas = 0
  let tabs = 0
  let quotedHeader = false
  for (let index = 0; index < source.length; index++) {
    const char = source[index]
    if (char === '"' && quotedHeader && source[index + 1] === '"') {
      index++
    } else if (char === '"') {
      quotedHeader = !quotedHeader
    } else if (!quotedHeader && (char === '\n' || char === '\r')) {
      break
    } else if (!quotedHeader && char === ',') {
      commas++
    } else if (!quotedHeader && char === '\t') {
      tabs++
    }
  }
  const delimiter = tabs > commas ? '\t' : ','
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  for (let index = 0; index < source.length; index++) {
    const char = source[index]
    if (char === '"' && quoted && source[index + 1] === '"') {
      cell += '"'
      index++
    } else if (char === '"') {
      quoted = !quoted
    } else if (char === delimiter && !quoted) {
      row.push(cell.trim())
      cell = ''
    } else if ((char === '\n' || char === '\r') && !quoted) {
      if (char === '\r' && source[index + 1] === '\n') index++
      row.push(cell.trim())
      if (row.some(Boolean)) rows.push(row)
      row = []
      cell = ''
    } else {
      cell += char
    }
  }
  row.push(cell.trim())
  if (row.some(Boolean)) rows.push(row)
  if (quoted) {
    throw new Error('Close the quoted cell and try importing the spreadsheet again.')
  }
  return rows
}

function chartDataFromRows(
  rows: string[][],
  title: string,
): Pick<ChartNode, 'title' | 'categories' | 'series'> {
  const headers = rows[0]
  const data = rows.slice(1).filter((item) => item[0])
  if (data.length === 0) throw new Error('Add at least one data row below the header.')
  if (data.some((item) => item.length !== headers.length)) {
    throw new Error('Each row must have the same number of columns as the header.')
  }
  if (headers.length > 9) throw new Error('Charts support up to 8 data series.')
  const categories = data.map((item) => item[0])
  if (categories.length > 100 || new Set(categories).size !== categories.length) {
    throw new Error('Charts need up to 100 rows with unique category names.')
  }
  const series = headers.slice(1).map((name, column) => {
    if (data.some((item) => !item[column + 1]?.trim())) {
      throw new Error(
        `The “${name || `Column ${column + 2}`}” column has an empty value.`,
      )
    }
    const values = data.map((item) => Number(item[column + 1]))
    if (values.some((value) => !Number.isFinite(value))) {
      throw new Error(
        `The “${name || `Column ${column + 2}`}” column must contain only numbers.`,
      )
    }
    return {
      id: `series-${column + 1}`,
      name: name || `Series ${column + 1}`,
      color: DEFAULT_CHART_SERIES[column % DEFAULT_CHART_SERIES.length].color,
      values,
    }
  })
  return {
    title: title.replace(/\.(?:csv|tsv)$/i, '') || 'Imported chart',
    categories,
    series,
  }
}
