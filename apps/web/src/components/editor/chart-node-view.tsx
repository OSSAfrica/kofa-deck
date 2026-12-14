'use client'

import { Chart } from '@tanstack/charts/react'
import type { ChartNode } from '@kofa/engine'
import { useMemo, type ReactNode } from 'react'
import {
  defineAreaChart,
  defineBarChart,
  defineColumnChart,
  defineLineChart,
} from '@/lib/charts/chart-definition'

export function ChartNodeView({ node }: { node: ChartNode }) {
  if (node.chartType === 'column') return <ColumnView node={node} />
  if (node.chartType === 'bar') return <BarView node={node} />
  if (node.chartType === 'line') return <LineView node={node} />
  return <AreaView node={node} />
}

function ColumnView({ node }: { node: ChartNode }) {
  const definition = useMemo(() => defineColumnChart(node), [node])
  return (
    <ChartSurface node={node}>
      <Chart
        definition={definition}
        width={node.transform.width}
        height={Math.max(40, node.transform.height - 26)}
        ariaLabel={node.title || 'Chart'}
      />
    </ChartSurface>
  )
}

function BarView({ node }: { node: ChartNode }) {
  const definition = useMemo(() => defineBarChart(node), [node])
  return (
    <ChartSurface node={node}>
      <Chart
        definition={definition}
        width={node.transform.width}
        height={Math.max(40, node.transform.height - 26)}
        ariaLabel={node.title || 'Chart'}
      />
    </ChartSurface>
  )
}

function LineView({ node }: { node: ChartNode }) {
  const definition = useMemo(() => defineLineChart(node), [node])
  return (
    <ChartSurface node={node}>
      <Chart
        definition={definition}
        width={node.transform.width}
        height={Math.max(40, node.transform.height - 26)}
        ariaLabel={node.title || 'Chart'}
      />
    </ChartSurface>
  )
}

function AreaView({ node }: { node: ChartNode }) {
  const definition = useMemo(() => defineAreaChart(node), [node])
  return (
    <ChartSurface node={node}>
      <Chart
        definition={definition}
        width={node.transform.width}
        height={Math.max(40, node.transform.height - 26)}
        ariaLabel={node.title || 'Chart'}
      />
    </ChartSurface>
  )
}

function ChartSurface({ node, children }: { node: ChartNode; children: ReactNode }) {
  return (
    <div className="relative size-full overflow-hidden">
      <div className="absolute inset-x-3 top-1.5 h-5 truncate text-[14px] font-semibold leading-5 text-[#282925]">
        {node.title}
      </div>
      <div className="absolute inset-x-0 bottom-0 top-[26px]">{children}</div>
    </div>
  )
}
