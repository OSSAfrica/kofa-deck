'use client'

import { useEffect, useMemo, useState } from 'react'
import {
  cssFont,
  layoutRichText,
  layoutText,
  resolveTextStyle,
  type ResolvedTextStyle,
  type TextNode,
  type TextLayout,
  type RichTextLayout,
  type ImageNode,
  type SceneNode,
} from '@kofa/engine'
import { useAssetUrl } from '@/lib/assets/asset-context'

type TextLayoutResult =
  | { kind: 'plain'; layout: TextLayout }
  | { kind: 'rich'; layout: RichTextLayout }

export function useTextLayout(node: TextNode) {
  const [browserReady, setBrowserReady] = useState(false)
  // Bumped whenever the browser finishes loading fonts, so text first measured
  // with a fallback re-wraps once the real font arrives (ADR 0010).
  const [fontEpoch, setFontEpoch] = useState(0)
  const { width, height } = node.transform
  const typography = node.typography

  useEffect(() => {
    let active = true

    document.fonts.ready.then(() => {
      if (active) setBrowserReady(true)
    })
    const onFontsLoaded = () => {
      if (active) setFontEpoch((epoch) => epoch + 1)
    }
    document.fonts.addEventListener('loadingdone', onFontsLoaded)

    return () => {
      active = false
      document.fonts.removeEventListener('loadingdone', onFontsLoaded)
    }
  }, [])

  return useMemo(() => {
    const context = browserReady
      ? document.createElement('canvas').getContext('2d')
      : null

    if (!node.runs?.length && !node.paragraphs?.length) {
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
        ? (text: string) => {
            context.font = `${typography.fontWeight} ${typography.fontSize}px ${typography.fontFamily}`
            return context.measureText(text).width
          }
        : (text: string) => Array.from(text).length * typography.fontSize * 0.56

      return {
        kind: 'plain',
        layout: layoutText(node.text, width, height, typography, measure, metrics),
      } satisfies TextLayoutResult
    }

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

    return {
      kind: 'rich',
      layout: layoutRichText(
        node.text,
        node.runs ?? [],
        { width, height },
        typography,
        node.fill,
        measure,
        metrics,
        { paragraphs: node.paragraphs },
      ),
    } satisfies TextLayoutResult
  }, [
    browserReady,
    fontEpoch,
    height,
    node.fill,
    node.paragraphs,
    node.runs,
    node.text,
    typography,
    width,
  ])
}

export function DomText({ node }: { node: TextNode }) {
  const result = useTextLayout(node)

  if (result.kind === 'plain') {
    const { layout } = result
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

  const { layout } = result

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
          style={{
            position: 'relative',
            height: `${line.lineHeight}px`,
            whiteSpace: 'pre',
          }}
        >
          {line.marker ? (
            <span
              aria-hidden="true"
              style={{
                ...domStyle(line.marker.style, line.lineHeight),
                position: 'absolute',
                top: 0,
                left: `${line.marker.x}px`,
                width: `${line.marker.width}px`,
                textAlign: 'right',
                whiteSpace: 'pre',
              }}
            >
              {line.marker.text}
            </span>
          ) : null}
          {line.segments.length > 0
            ? line.segments.map((segment, segmentIndex) => (
                <span
                  key={segmentIndex}
                  style={{
                    ...domStyle(segment.style, line.lineHeight),
                    position: 'absolute',
                    top: 0,
                    left: `${segment.x}px`,
                    whiteSpace: 'pre',
                  }}
                >
                  {segment.text}
                </span>
              ))
            : !line.marker && (
                <span
                  style={{
                    ...domStyle(
                      resolveTextStyle(node.typography, node.fill),
                      line.lineHeight,
                    ),
                    position: 'absolute',
                    top: 0,
                    left: `${line.x}px`,
                  }}
                >
                  {'\u00a0'}
                </span>
              )}
        </div>
      ))}
    </div>
  )
}

export function DomScene({ nodes }: { nodes: readonly SceneNode[] }) {
  const ordered = nodes
    .map((node, index) => ({ node, index }))
    .sort(
      (a, b) => a.node.transform.zIndex - b.node.transform.zIndex || a.index - b.index,
    )

  return (
    <>
      {ordered.map(({ node }) => {
        if (!node.visible) return null
        const { x, y, width, height, rotation, opacity, zIndex } = node.transform
        const scale = node.transform.scale ?? 1
        const style = {
          position: 'absolute' as const,
          left: x,
          top: y,
          width,
          height,
          transform: `rotate(${rotation}deg)`,
          transformOrigin: 'center center',
          opacity,
          zIndex,
          pointerEvents: 'none' as const,
          userSelect: 'none' as const,
        }
        // Scale only rendered pixels. The positioned node and CanvasBox keep
        // the authored geometry used for selection and pointer input.
        const visualStyle = {
          position: 'absolute' as const,
          inset: 0,
          transform: scale === 1 ? undefined : `scale(${scale})`,
          transformOrigin: 'center center',
        }

        if (node.type === 'group') {
          return (
            <div key={node.id} aria-hidden="true" style={style}>
              <div style={visualStyle}>
                <DomScene nodes={node.children} />
              </div>
            </div>
          )
        }

        if (node.type === 'text') {
          return (
            <div key={node.id} aria-hidden="true" style={style}>
              <div style={visualStyle}>
                <DomText node={node} />
              </div>
            </div>
          )
        }

        if (node.type === 'image') {
          return <DomImage key={node.id} node={node} />
        }

        return (
          <div key={node.id} aria-hidden="true" style={style}>
            <div
              style={{
                ...visualStyle,
                background: node.fill,
                borderRadius: node.style?.borderRadius,
              }}
            />
          </div>
        )
      })}
    </>
  )
}

function DomImage({ node }: { node: ImageNode }) {
  const asset = useAssetUrl(node.assetId)
  const { x, y, width, height, rotation, opacity, zIndex } = node.transform
  const scale = node.transform.scale ?? 1

  return (
    <div
      style={{
        position: 'absolute',
        left: x,
        top: y,
        width,
        height,
        transform: `rotate(${rotation}deg)`,
        transformOrigin: 'center center',
        opacity,
        zIndex,
        pointerEvents: 'none',
        userSelect: 'none',
      }}
    >
      {asset.state === 'ready' ? (
        <img
          src={asset.url}
          alt={node.alt}
          draggable={false}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: node.fit,
            transform: scale === 1 ? undefined : `scale(${scale})`,
            transformOrigin: 'center center',
          }}
        />
      ) : (
        <div
          role={node.alt ? 'img' : undefined}
          aria-label={node.alt || 'Image unavailable'}
          aria-hidden={node.alt ? undefined : true}
          style={{
            position: 'absolute',
            inset: 0,
            display: 'grid',
            placeItems: 'center',
            overflow: 'hidden',
            border: '1px dashed var(--border)',
            background: 'var(--muted)',
            color: 'var(--muted-foreground)',
            fontSize: 12,
            transform: scale === 1 ? undefined : `scale(${scale})`,
            transformOrigin: 'center center',
          }}
        >
          {asset.state === 'missing' ? 'Image unavailable' : 'Loading image…'}
        </div>
      )}
    </div>
  )
}

export function SvgText({ node }: { node: TextNode }) {
  const result = useTextLayout(node)

  if (result.kind === 'plain') {
    const { layout } = result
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

  const { layout } = result

  return (
    <g>
      {layout.lines.map((line, index) => (
        <text
          key={index}
          y={node.transform.y + line.baseline}
          dominantBaseline="alphabetic"
          xmlSpace="preserve"
        >
          {line.marker ? (
            <tspan
              x={node.transform.x + line.marker.x + line.marker.width}
              textAnchor="end"
              fill={line.marker.style.fill}
              fontFamily={line.marker.style.fontFamily}
              fontSize={line.marker.style.fontSize}
              fontWeight={line.marker.style.fontWeight}
              fontStyle={line.marker.style.fontStyle}
              letterSpacing={`${line.marker.style.letterSpacing}px`}
              textDecoration={line.marker.style.underline ? 'underline' : 'none'}
            >
              {line.marker.text}
            </tspan>
          ) : null}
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
  const { layout } = useTextLayout(node)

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
