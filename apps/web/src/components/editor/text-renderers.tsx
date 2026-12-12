'use client'

import { useEffect, useMemo, useState } from 'react'
import { layoutText, type TextNode } from '@kofa/engine'

export function useTextLayout(node: TextNode) {
  const [browserReady, setBrowserReady] = useState(false)
  const { width, height } = node.transform
  const typography = node.typography

  useEffect(() => {
    let active = true

    document.fonts.ready.then(() => {
      if (active) setBrowserReady(true)
    })

    return () => {
      active = false
    }
  }, [])

  return useMemo(() => {
    const fallbackMeasure = (text: string) =>
      Array.from(text).length * typography.fontSize * 0.56

    const context = browserReady
      ? document.createElement('canvas').getContext('2d')
      : null
    let metrics = {
      ascent: typography.fontSize * 0.8,
      descent: typography.fontSize * 0.2,
    }
    if (context) {
      context.font = `${typography.fontWeight} ${typography.fontSize}px ${typography.fontFamily}`
      const fontMetrics = context.measureText('Hg')
      metrics = {
        ascent: fontMetrics.fontBoundingBoxAscent,
        descent: fontMetrics.fontBoundingBoxDescent,
      }
    }
    const measure = context
      ? (text: string) => context.measureText(text).width
      : fallbackMeasure

    return layoutText(node.text, width, height, typography, measure, metrics)
  }, [browserReady, height, node.text, typography, width])
}

export function DomText({ node }: { node: TextNode }) {
  const layout = useTextLayout(node)

  return (
    <div
      style={{
        color: node.fill,
        fontFamily: node.typography.fontFamily,
        fontSize: `${node.typography.fontSize}px`,
        fontWeight: node.typography.fontWeight,
        letterSpacing: `${node.typography.letterSpacing}px`,
        lineHeight: `${layout.lineHeight}px`,
        textAlign: node.typography.textAlign,
      }}
    >
      {layout.lines.map((line, index) => (
        <div key={index} style={{ height: `${layout.lineHeight}px` }}>
          {line || '\u00a0'}
        </div>
      ))}
    </div>
  )
}

export function SvgText({ node }: { node: TextNode }) {
  const layout = useTextLayout(node)
  const anchors = {
    left: 'start',
    center: 'middle',
    right: 'end',
  } as const
  const positions = {
    left: node.transform.x,
    center: node.transform.x + node.transform.width / 2,
    right: node.transform.x + node.transform.width,
  }
  const anchor = anchors[node.typography.textAlign]
  const x = positions[node.typography.textAlign]

  return (
    <text
      x={x}
      y={node.transform.y + layout.baselineOffset}
      fill={node.fill}
      fontFamily={node.typography.fontFamily}
      fontSize={node.typography.fontSize}
      fontWeight={node.typography.fontWeight}
      letterSpacing={`${node.typography.letterSpacing}px`}
      dominantBaseline="alphabetic"
      textAnchor={anchor}
    >
      {layout.lines.map((line, index) => (
        <tspan key={index} x={x} dy={index === 0 ? 0 : layout.lineHeight}>
          {line || '\u00a0'}
        </tspan>
      ))}
    </text>
  )
}

export function TextLayoutSummary({ node }: { node: TextNode }) {
  const layout = useTextLayout(node)

  return (
    <div className="mt-4 rounded-md bg-[var(--surface-muted)] p-3 text-[10px] leading-5 text-[var(--foreground-muted)]">
      <p>
        {layout.lines.length} lines · {Math.round(layout.contentHeight)} px high
      </p>
      <p>
        {layout.overflowsWidth || layout.overflowsHeight
          ? `Text exceeds the box ${[
              layout.overflowsWidth ? 'width' : '',
              layout.overflowsHeight ? 'height' : '',
            ]
              .filter(Boolean)
              .join(' and ')}`
          : 'Text fits the box'}
      </p>
      <p className="mt-2 font-mono text-[9px] text-[var(--foreground-faint)]">
        Both renderers use the same calculated lines.
      </p>
    </div>
  )
}
