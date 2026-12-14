'use client'

import { Chart } from '@tanstack/charts/react'
import { Chart as RendererChart } from '@tanstack/charts/react/core'
import type {
  ChartValue,
  DomChartDefinition,
  StaticChartDefinition,
} from '@tanstack/charts'
import { motion } from '@tanstack/charts/motion'
import type { ChartNode } from '@kofa/engine'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  defineAreaChart,
  defineBarChart,
  defineColumnChart,
  defineLineChart,
  definePieChart,
} from '@/lib/charts/chart-definition'

const useClientLayoutEffect =
  typeof window === 'undefined' ? useEffect : useLayoutEffect

export function ChartNodeView({
  node,
  animated = false,
}: {
  node: ChartNode
  animated?: boolean
}) {
  if (node.chartType === 'column') return <ColumnView node={node} animated={animated} />
  if (node.chartType === 'bar') return <BarView node={node} animated={animated} />
  if (node.chartType === 'line') return <LineView node={node} animated={animated} />
  if (node.chartType === 'pie' || node.chartType === 'donut')
    return <PieView node={node} animated={animated} />
  return <AreaView node={node} animated={animated} />
}

function ColumnView({ node, animated }: { node: ChartNode; animated: boolean }) {
  const definition = useMemo(
    () => defineColumnChart(node),
    [
      node.title,
      node.chartType,
      node.layout,
      node.valueFormat,
      node.categoryLabel,
      node.valueLabel,
      node.categories,
      node.series,
      node.reveal,
    ],
  )
  return <ChartSurface node={node} definition={definition} animated={animated} />
}

function BarView({ node, animated }: { node: ChartNode; animated: boolean }) {
  const definition = useMemo(
    () => defineBarChart(node),
    [
      node.title,
      node.chartType,
      node.layout,
      node.valueFormat,
      node.categoryLabel,
      node.valueLabel,
      node.categories,
      node.series,
      node.reveal,
    ],
  )
  return <ChartSurface node={node} definition={definition} animated={animated} />
}

function LineView({ node, animated }: { node: ChartNode; animated: boolean }) {
  const definition = useMemo(
    () => defineLineChart(node),
    [
      node.title,
      node.chartType,
      node.showPoints,
      node.valueFormat,
      node.categoryLabel,
      node.valueLabel,
      node.categories,
      node.series,
      node.reveal,
    ],
  )
  return <ChartSurface node={node} definition={definition} animated={animated} />
}

function AreaView({ node, animated }: { node: ChartNode; animated: boolean }) {
  const definition = useMemo(
    () => defineAreaChart(node),
    [
      node.title,
      node.chartType,
      node.layout,
      node.valueFormat,
      node.categoryLabel,
      node.valueLabel,
      node.categories,
      node.series,
      node.reveal,
    ],
  )
  return <ChartSurface node={node} definition={definition} animated={animated} />
}

function PieView({ node, animated }: { node: ChartNode; animated: boolean }) {
  const definition = useMemo(
    () => definePieChart(node),
    [
      node.title,
      node.chartType,
      node.categoryColors,
      node.categories,
      node.series,
      node.reveal,
    ],
  )
  return <ChartSurface node={node} definition={definition} animated={animated} />
}

function ChartSurface<TDatum, TXValue extends ChartValue, TYValue extends ChartValue>({
  node,
  definition,
  animated,
}: {
  node: ChartNode
  definition: StaticChartDefinition<TDatum, TXValue, TYValue>
  animated: boolean
}) {
  const renderer = useMemo(
    () =>
      motion({
        initial: 'always',
        transition: { type: 'tween', duration: 600, easing: 'ease-out' },
      }),
    [],
  )
  // The React adapter server-renders a finished SVG. With `initial: 'always'`
  // that finished SVG would be visible before the client replays the reveal.
  // Mount the animated renderer only after hydration so its first paint is the
  // actual reveal frame. Static editor and export charts render immediately.
  const [motionReady, setMotionReady] = useState(!animated)
  const plotRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (animated) setMotionReady(true)
  }, [animated])
  // TanStack starts its mark tracks on the next animation frame. Cover the
  // plot until that first frame has applied its starting geometry, preventing
  // a one-frame flash of the finished chart.
  useClientLayoutEffect(() => {
    const plot = plotRef.current
    if (!animated) {
      if (plot) plot.style.visibility = 'visible'
      return
    }
    if (!motionReady || !plot) return
    const frame = window.requestAnimationFrame(() => {
      if (plotRef.current === plot) plot.style.visibility = 'visible'
    })
    return () => window.cancelAnimationFrame(frame)
  }, [animated, motionReady])
  const domDefinition = definition as unknown as DomChartDefinition<
    TDatum,
    TXValue,
    TYValue
  >
  const chartProps = {
    definition: domDefinition,
    width: node.transform.width,
    height: Math.max(40, node.transform.height - 26),
    ariaLabel: node.title || 'Chart',
  }
  return (
    <div className="relative size-full overflow-hidden" style={{ color: '#282925' }}>
      <div className="absolute inset-x-3 top-1.5 h-5 truncate text-[14px] font-semibold leading-5 text-[#282925]">
        {node.title}
      </div>
      <div
        ref={plotRef}
        className="absolute inset-x-0 bottom-0 top-[26px]"
        style={{ visibility: animated ? 'hidden' : undefined }}
      >
        {animated ? (
          motionReady ? (
            <RendererChart {...chartProps} renderer={renderer} />
          ) : null
        ) : (
          <Chart {...chartProps} />
        )}
      </div>
    </div>
  )
}
