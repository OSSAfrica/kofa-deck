'use client'

import { Skeleton } from '@/components/ui/skeleton'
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
  imageCropRect,
  deviceFrameSpec,
} from '@kofa/engine'
import { useAssetUrl } from '@/lib/assets/asset-context'
import { presenterDataUrl } from '@/lib/illustrations/presenter'
import { ShapeSvg, shadowFilter } from './shape-artwork'
import { ImageColorFilter, imageFilterCss } from './image-artwork'
import { StickyNoteArtwork, stickyNoteInsets } from './sticky-note-artwork'
import { ChartNodeView } from './chart-node-view'
import { TableNodeView } from './table-node-view'
import { DeviceFrameArtwork } from './device-frame-artwork'

type TextLayoutResult =
  | {
      kind: 'plain'
      layout: TextLayout
      fontSize: number
      fontMetricsReady: boolean
    }
  | {
      kind: 'rich'
      layout: RichTextLayout
      fontSize: number
      fontMetricsReady: boolean
    }

function canvasFontMetrics(context: CanvasRenderingContext2D, fontSize: number) {
  const measured = context.measureText('Hg')
  const ascent = Number.isFinite(measured.fontBoundingBoxAscent)
    ? measured.fontBoundingBoxAscent
    : measured.actualBoundingBoxAscent
  const descent = Number.isFinite(measured.fontBoundingBoxDescent)
    ? measured.fontBoundingBoxDescent
    : measured.actualBoundingBoxDescent
  return Number.isFinite(ascent) && Number.isFinite(descent) && ascent + descent > 0
    ? { ascent, descent }
    : { ascent: fontSize * 0.8, descent: fontSize * 0.2 }
}

/** Wait until export text has been re-measured with the loaded browser fonts. */
export async function waitForTextLayouts(root: ParentNode, timeoutMs = 3000) {
  const deadline = performance.now() + timeoutMs
  while (root.querySelector('[data-text-layout-ready="false"]')) {
    if (performance.now() >= deadline) return false
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
  }
  return true
}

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
      let fontSize = typography.fontSize
      let metrics = { ascent: fontSize * 0.8, descent: fontSize * 0.2 }
      const measure = context
        ? (text: string) => {
            context.font = `${typography.fontWeight} ${fontSize}px ${typography.fontFamily}`
            return context.measureText(text).width
          }
        : (text: string) => Array.from(text).length * fontSize * 0.56

      const measureMetrics = () => {
        metrics = { ascent: fontSize * 0.8, descent: fontSize * 0.2 }
        if (!context) return
        context.font = `${typography.fontWeight} ${fontSize}px ${typography.fontFamily}`
        metrics = canvasFontMetrics(context, fontSize)
      }
      const layout = () =>
        layoutText(
          node.text,
          width,
          height,
          { ...typography, fontSize },
          measure,
          metrics,
        )
      let result = layout()
      for (
        let attempt = 0;
        node.shrinkToFit &&
        attempt < 20 &&
        (result.overflowsWidth || result.overflowsHeight) &&
        fontSize > 8;
        attempt += 1
      ) {
        fontSize = Math.max(8, fontSize * 0.9)
        measureMetrics()
        result = layout()
      }

      return {
        kind: 'plain',
        layout: result,
        fontSize,
        fontMetricsReady: browserReady,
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
          return canvasFontMetrics(context, style.fontSize)
        }
      : undefined

    let fontSize = typography.fontSize
    let layout = layoutRichText(
      node.text,
      node.runs ?? [],
      { width, height },
      { ...typography, fontSize },
      node.fill,
      measure,
      metrics,
      { paragraphs: node.paragraphs },
    )
    for (
      let attempt = 0;
      node.shrinkToFit &&
      attempt < 20 &&
      (layout.overflowsWidth || layout.overflowsHeight) &&
      fontSize > 8;
      attempt += 1
    ) {
      fontSize = Math.max(8, fontSize * 0.9)
      layout = layoutRichText(
        node.text,
        node.runs ?? [],
        { width, height },
        { ...typography, fontSize },
        node.fill,
        measure,
        metrics,
        { paragraphs: node.paragraphs },
      )
    }

    return {
      kind: 'rich',
      layout,
      fontSize,
      fontMetricsReady: browserReady,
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
  const fontSize = result.fontSize
  const fontScale = fontSize / node.typography.fontSize

  if (result.kind === 'plain') {
    const { layout } = result
    return (
      <div
        data-text-layout-ready={result.fontMetricsReady}
        style={{
          color: node.fill,
          fontFamily: node.typography.fontFamily,
          fontSize: `${fontSize}px`,
          fontWeight: node.typography.fontWeight,
          letterSpacing: `${node.typography.letterSpacing * fontScale}px`,
          lineHeight: `${layout.lineHeight}px`,
          textAlign: node.typography.textAlign,
          whiteSpace: 'pre',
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
      data-text-layout-ready={result.fontMetricsReady}
      style={{
        color: node.fill,
        fontFamily: node.typography.fontFamily,
        fontSize: `${fontSize}px`,
        fontWeight: node.typography.fontWeight,
        letterSpacing: `${node.typography.letterSpacing * fontScale}px`,
        lineHeight: `${fontSize * node.typography.lineHeight}px`,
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
                      resolveTextStyle({ ...node.typography, fontSize }, node.fill),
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

export function DomScene({
  nodes,
  editingTableCell,
  appearingIds,
}: {
  nodes: readonly SceneNode[]
  /** The table cell being edited in place, if any, for a table node id. */
  editingTableCell?: (nodeId: string) => { row: number; column: number } | null
  /** Nodes just inserted, which settle in (kd-appear) so the eye finds them. */
  appearingIds?: ReadonlySet<string>
}) {
  const ordered = nodes
    .map((node, index) => ({ node, index }))
    .sort(
      (a, b) => a.node.transform.zIndex - b.node.transform.zIndex || a.index - b.index,
    )

  return (
    <>
      {ordered.map(({ node }) => {
        if (!node.visible) return null
        const appear = appearingIds?.has(node.id) ? 'kd-appear' : undefined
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
          if (node.frame) {
            const frame = deviceFrameSpec(node.frame.device)
            const scaleX = width / frame.width
            const scaleY = height / frame.height
            const top = frame.screen.y * scaleY
            const right = width - (frame.screen.x + frame.screen.width) * scaleX
            const bottom = height - (frame.screen.y + frame.screen.height) * scaleY
            const left = frame.screen.x * scaleX
            const radius = frame.screen.radius * Math.min(scaleX, scaleY)
            return (
              <div key={node.id} aria-hidden="true" style={style}>
                <div style={visualStyle}>
                  <DeviceFrameArtwork
                    device={node.frame.device}
                    part="back"
                    className="pointer-events-none absolute inset-0 h-full w-full"
                  />
                  <DeviceFrameArtwork
                    device={node.frame.device}
                    part="screen"
                    className="pointer-events-none absolute inset-0 h-full w-full"
                  />
                  <div
                    style={{
                      position: 'absolute',
                      inset: 0,
                      overflow: 'hidden',
                      clipPath: `inset(${top}px ${right}px ${bottom}px ${left}px round ${radius}px)`,
                    }}
                  >
                    <DomScene
                      nodes={node.children}
                      editingTableCell={editingTableCell}
                    />
                  </div>
                  <DeviceFrameArtwork
                    device={node.frame.device}
                    part="front"
                    className="pointer-events-none absolute inset-0 h-full w-full"
                  />
                </div>
              </div>
            )
          }
          return (
            <div key={node.id} aria-hidden="true" style={style}>
              <div style={visualStyle} className={appear}>
                <DomScene nodes={node.children} editingTableCell={editingTableCell} />
              </div>
            </div>
          )
        }

        if (node.type === 'text') {
          return (
            <div key={node.id} aria-hidden="true" style={style}>
              <div style={visualStyle} className={appear}>
                <DomText node={node} />
              </div>
            </div>
          )
        }

        if (node.type === 'image') {
          return <DomImage key={node.id} node={node} className={appear} />
        }

        if (node.type === 'chart') {
          return (
            <div key={node.id} aria-hidden="true" style={style}>
              <div style={visualStyle} className={appear}>
                <ChartNodeView node={node} />
              </div>
            </div>
          )
        }

        if (node.type === 'sticky') {
          return <DomSticky key={node.id} node={node} className={appear} />
        }

        if (node.type === 'table') {
          return (
            <div key={node.id} style={style}>
              <div style={visualStyle} className={appear}>
                <TableNodeView node={node} editingCell={editingTableCell?.(node.id)} />
              </div>
            </div>
          )
        }

        return (
          <div key={node.id} aria-hidden="true" style={style}>
            <div style={visualStyle} className={appear}>
              <ShapeSvg node={node} />
            </div>
          </div>
        )
      })}
    </>
  )
}

function DomSticky({
  node,
  className,
}: {
  node: Extract<SceneNode, { type: 'sticky' }>
  className?: string
}) {
  const scale = node.transform.scale ?? 1
  const insets = stickyNoteInsets(node.style)
  const textNode: TextNode = {
    ...node,
    type: 'text',
    fill: node.textColor,
    transform: {
      ...node.transform,
      x: 0,
      y: 0,
      width: Math.max(1, node.transform.width - insets.left - insets.right),
      height: Math.max(1, node.transform.height - insets.top - insets.bottom),
      zIndex: 0,
      rotation: 0,
      opacity: 1,
      scale: 1,
    },
  }
  return (
    <div
      className={className}
      aria-hidden="true"
      style={{
        position: 'absolute',
        left: node.transform.x,
        top: node.transform.y,
        width: node.transform.width,
        height: node.transform.height,
        transform: `rotate(${node.transform.rotation}deg)`,
        transformOrigin: 'center center',
        opacity: node.transform.opacity,
        zIndex: node.transform.zIndex,
        pointerEvents: 'none',
        userSelect: 'none',
      }}
    >
      <div
        style={{
          position: 'absolute',
          inset: 0,
          filter: shadowFilter(node.shadow),
          transform: scale === 1 ? undefined : `scale(${scale})`,
          transformOrigin: 'center center',
        }}
      >
        <svg
          aria-hidden="true"
          className="absolute inset-0 h-full w-full overflow-visible"
          viewBox={`0 0 ${node.transform.width} ${node.transform.height}`}
          preserveAspectRatio="none"
        >
          <StickyNoteArtwork
            fill={node.fill}
            fillKey={node.id}
            style={node.style}
            width={node.transform.width}
            height={node.transform.height}
          />
        </svg>
        <div
          style={{
            position: 'absolute',
            inset: 0,
            padding: `${insets.top}px ${insets.right}px ${insets.bottom}px ${insets.left}px`,
            display: 'flex',
            alignItems:
              node.verticalAlign === 'middle'
                ? 'center'
                : node.verticalAlign === 'bottom'
                  ? 'end'
                  : 'start',
          }}
        >
          <div style={{ width: '100%', height: '100%' }}>
            <DomText node={textNode} />
          </div>
        </div>
      </div>
    </div>
  )
}

function DomImage({ node, className }: { node: ImageNode; className?: string }) {
  const asset = useAssetUrl(node.assetId)
  const source = node.illustration
    ? presenterDataUrl(node.illustration)
    : asset.state === 'ready'
      ? asset.url
      : null
  const { x, y, width, height, rotation, opacity, zIndex } = node.transform
  const scale = node.transform.scale ?? 1
  const radius = Math.min(
    Math.max(0, node.appearance?.cornerRadius ?? 0),
    width / 2,
    height / 2,
  )
  const filter = imageFilterCss(node)

  return (
    <div
      className={className}
      role={node.alt ? 'img' : undefined}
      aria-label={node.alt || undefined}
      aria-hidden={node.alt ? undefined : true}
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
      {source ? (
        <>
          <svg aria-hidden="true" className="absolute size-0">
            <defs>
              <ImageColorFilter node={node} />
            </defs>
          </svg>
          <div
            style={{
              position: 'absolute',
              inset: 0,
              overflow: 'hidden',
              borderRadius: radius,
              filter: shadowFilter(node.appearance?.shadow),
              transform: scale === 1 ? undefined : `scale(${scale})`,
              transformOrigin: 'center center',
            }}
          >
            {node.fit === 'cover' ? (
              (() => {
                const rect = imageCropRect(node.natural, { width, height }, node.crop)
                return (
                  <img
                    src={source}
                    alt=""
                    draggable={false}
                    style={{
                      position: 'absolute',
                      left: rect.x,
                      top: rect.y,
                      width: rect.width,
                      height: rect.height,
                      maxWidth: 'none',
                      filter,
                    }}
                  />
                )
              })()
            ) : (
              <img
                src={source}
                alt=""
                draggable={false}
                style={{
                  position: 'absolute',
                  inset: 0,
                  width: '100%',
                  height: '100%',
                  objectFit: node.fit,
                  filter,
                }}
              />
            )}
            {node.appearance?.overlay ? (
              <div
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  inset: 0,
                  borderRadius: radius,
                  backgroundColor: node.appearance.fillColor ?? '#282925',
                  opacity: 0.22,
                  mixBlendMode: 'multiply',
                  pointerEvents: 'none',
                }}
              />
            ) : null}
            {node.appearance?.border ? (
              <div
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  inset: 0,
                  boxSizing: 'border-box',
                  border: `${node.appearance.border.width}px solid ${node.appearance.border.color}`,
                  borderRadius: radius,
                  pointerEvents: 'none',
                }}
              />
            ) : null}
          </div>
        </>
      ) : asset.state === 'missing' ? (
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
            background: 'var(--surface-muted)',
            color: 'var(--foreground-muted)',
            fontSize: 12,
            transform: scale === 1 ? undefined : `scale(${scale})`,
            transformOrigin: 'center center',
          }}
        >
          Image unavailable
        </div>
      ) : (
        // Still loading: a skeleton the size of the image's frame.
        <div
          role={node.alt ? 'img' : undefined}
          aria-label={node.alt || undefined}
          aria-hidden={node.alt ? undefined : true}
          aria-busy="true"
          style={{
            position: 'absolute',
            inset: 0,
            transform: scale === 1 ? undefined : `scale(${scale})`,
            transformOrigin: 'center center',
          }}
        >
          <Skeleton className="size-full rounded-none" />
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
        data-text-layout-ready={result.fontMetricsReady}
        x={x}
        y={node.transform.y + layout.baselineOffset}
        fill={node.fill}
        fontFamily={node.typography.fontFamily}
        fontSize={result.fontSize}
        fontWeight={node.typography.fontWeight}
        xmlSpace="preserve"
        letterSpacing={`${node.typography.letterSpacing * (result.fontSize / node.typography.fontSize)}px`}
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
    <g data-text-layout-ready={result.fontMetricsReady}>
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
              fontSize={result.fontSize}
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
    <div className="mt-4 rounded-md bg-surface-muted p-3 text-[10px] leading-5 text-foreground-muted">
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
      <p className="mt-2 font-mono text-[9px] text-foreground-faint">
        Both renderers use the same calculated lines.
      </p>
    </div>
  )
}
