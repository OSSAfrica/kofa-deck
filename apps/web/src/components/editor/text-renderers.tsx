'use client'

import { useEffect, useMemo, useState } from 'react'
import {
  cssFont,
  layoutRichText,
  type ResolvedTextStyle,
  type TextNode,
} from '@kofa/engine'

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
    const context = browserReady
      ? document.createElement('canvas').getContext('2d')
      : null
    const measure = context
      ? (text: string, style: ResolvedTextStyle) => {
          context.font = cssFont(style)
          return context.measureText(text).width
        }
      : (text: string, style: ResolvedTextStyle) =>
          Array.from(text).length * style.fontSize * 0.56
    const metrics = context
      ? (style: ResolvedTextStyle) => {
          context.font = cssFont(style)
          const measured = context.measureText('Hg')
          return {
            ascent: measured.fontBoundingBoxAscent,
            descent: measured.fontBoundingBoxDescent,
          }
        }
      : undefined

    return layoutRichText(
      node.text,
      node.runs ?? [],
      { width, height },
      typography,
      node.fill,
      measure,
      metrics,
    )
  }, [browserReady, height, node.fill, node.runs, node.text, typography, width])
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
        lineHeight: `${node.typography.fontSize * node.typography.lineHeight}px`,
        textAlign: node.typography.textAlign,
      }}
    >
      {layout.lines.map((line, index) => (
        <div
          key={index}
          style={{ height: `${line.lineHeight}px`, whiteSpace: 'nowrap' }}
        >
          {line.segments.length > 0
            ? line.segments.map((segment, segmentIndex) => (
                <span
                  key={segmentIndex}
                  style={domStyle(segment.style, line.lineHeight)}
                >
                  {segment.text}
                </span>
              ))
            : '\u00a0'}
        </div>
      ))}
    </div>
  )
}

export function SvgText({ node }: { node: TextNode }) {
  const layout = useTextLayout(node)

  return (
    <g>
      {layout.lines.map((line, index) => (
        <text
          key={index}
          y={node.transform.y + line.baseline}
          dominantBaseline="alphabetic"
        >
          {line.segments.length > 0 ? (
            line.segments.map((segment, segmentIndex) => (
              <tspan
                key={segmentIndex}
                x={node.transform.x + segment.x}
                fill={segment.style.fill}
                fontFamily={segment.style.fontFamily}
                fontSize={segment.style.fontSize}
                fontWeight={segment.style.fontWeight}
                fontStyle={segment.style.fontStyle}
                letterSpacing={`${segment.style.letterSpacing}px`}
                textDecoration={segment.style.underline ? 'underline' : 'none'}
              >
                {segment.text}
              </tspan>
            ))
          ) : (
            <tspan
              x={node.transform.x + line.x}
              fill={node.fill}
              fontFamily={node.typography.fontFamily}
              fontSize={node.typography.fontSize}
              fontWeight={node.typography.fontWeight}
              letterSpacing={`${node.typography.letterSpacing}px`}
            >
              {'\u00a0'}
            </tspan>
          )}
        </text>
      ))}
    </g>
  )
}

function domStyle(style: ResolvedTextStyle, lineHeight: number) {
  return {
    color: style.fill,
    fontFamily: style.fontFamily,
    fontSize: `${style.fontSize}px`,
    fontWeight: style.fontWeight,
    fontStyle: style.fontStyle,
    letterSpacing: `${style.letterSpacing}px`,
    lineHeight: `${lineHeight}px`,
    textDecoration: style.underline ? 'underline' : 'none',
  } as const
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
