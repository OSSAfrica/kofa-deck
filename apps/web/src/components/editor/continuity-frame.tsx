import { useEffect, useState } from 'react'
import {
  cssFont,
  layoutRichText,
  layoutText,
  type ContinuityFrame,
  type TextNode,
} from '@kofa/engine'
import { SvgImage, SvgSceneNode } from '@/components/editor/svg-scene'
import { SvgText } from '@/components/editor/text-renderers'
import {
  ShapeArtwork,
  shadowFilter,
  shapeViewBox,
} from '@/components/editor/shape-artwork'
import {
  StickyNoteArtwork,
  stickyNoteInsets,
} from '@/components/editor/sticky-note-artwork'
import { renderNodeChartSvg } from '@/lib/charts/chart-definition'
import { SvgTableNode } from '@/components/editor/table-node-view'
import { SvgFillRect, SvgFillDefinition, svgFillId } from '@/lib/fills'

/**
 * Draws one continuity frame (ADR 0005): the frame's layers are world-space
 * leaves, back to front, so no group nesting is needed here. Shared by the
 * continuity lab and Present mode.
 */
export function ContinuityLayers({ frame }: { frame: ContinuityFrame }) {
  return (
    <>
      {frame.layers.map(({ key, node: item }) => {
        if (item.type === 'group')
          return item.frame ? <SvgSceneNode key={key} node={item} /> : null
        const { x, y, width, height, rotation, opacity } = item.transform
        const transformParts: string[] = []
        if (rotation)
          transformParts.push(`rotate(${rotation} ${x + width / 2} ${y + height / 2})`)
        const scale = item.transform.scale ?? 1
        if (scale !== 1) {
          transformParts.push(
            `translate(${x + width / 2} ${y + height / 2}) scale(${scale}) translate(${-x - width / 2} ${-y - height / 2})`,
          )
        }
        const transform = transformParts.length ? transformParts.join(' ') : undefined
        return (
          <g
            key={key}
            opacity={opacity}
            transform={transform}
            style={
              item.type === 'sticky' ? { filter: shadowFilter(item.shadow) } : undefined
            }
          >
            {item.type === 'text' ? (
              <SvgText node={item} />
            ) : item.type === 'image' ? (
              <SvgImage node={item} />
            ) : item.type === 'sticky' ? (
              <StickyNoteLayer
                item={item}
                x={x}
                y={y}
                width={width}
                height={height}
                fillKey={key}
              />
            ) : item.type === 'table' ? (
              <SvgTableNode node={item} x={x} y={y} opacity={1} />
            ) : item.type === 'chart' ? (
              <svg
                x={x}
                y={y}
                width={width}
                height={height}
                viewBox={`0 0 ${width} ${height}`}
                overflow="hidden"
                style={{ color: '#282925' }}
              >
                <text
                  x={12}
                  y={19}
                  fontFamily="Instrument Sans, sans-serif"
                  fontSize={14}
                  fontWeight={600}
                  fill="#282925"
                >
                  {item.title}
                </text>
                <g
                  transform="translate(0 26)"
                  dangerouslySetInnerHTML={{
                    __html: renderNodeChartSvg(item, width, Math.max(40, height - 26)),
                  }}
                />
              </svg>
            ) : (
              <svg
                x={x}
                y={y}
                width={width}
                height={height}
                viewBox={shapeViewBox(item)}
                preserveAspectRatio="none"
              >
                {typeof item.fill === 'string' ? null : (
                  <defs>
                    <SvgFillDefinition fill={item.fill} id={svgFillId(key)} />
                  </defs>
                )}
                <ShapeArtwork node={item} />
              </svg>
            )}
          </g>
        )
      })}
    </>
  )
}

function StickyNoteLayer({
  item,
  x,
  y,
  width,
  height,
  fillKey,
}: {
  item: Extract<ContinuityFrame['layers'][number]['node'], { type: 'sticky' }>
  x: number
  y: number
  width: number
  height: number
  fillKey: string
}) {
  const insets = stickyNoteInsets(item.style)
  return (
    <>
      <StickyNoteArtwork
        fill={item.fill}
        fillKey={fillKey}
        style={item.style}
        x={x}
        y={y}
        width={width}
        height={height}
      />
      <SvgText
        node={{
          ...item,
          type: 'text',
          fill: item.textColor,
          transform: {
            ...item.transform,
            x: x + insets.left,
            y:
              y +
              (item.verticalAlign === 'middle'
                ? Math.max(insets.top, height * 0.2)
                : insets.top),
            width: Math.max(1, width - insets.left - insets.right),
            height: Math.max(1, height - insets.top - insets.bottom),
          },
        }}
      />
    </>
  )
}

export function ContinuityFrameView({
  frame,
  width = 960,
  height = 540,
  className = 'block aspect-video w-full',
}: {
  frame: ContinuityFrame
  width?: number
  height?: number
  className?: string
}) {
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className={className}
      style={{ background: undefined }}
    >
      {frame.backgroundLayers.map(({ fill, opacity }, index) => (
        <SvgFillRect
          key={`continuity-background-${index}`}
          fill={fill}
          id={`continuity-background-${index}`}
          width={width}
          height={height}
          opacity={opacity}
        />
      ))}
      <ContinuityLayers frame={frame} />
    </svg>
  )
}

/**
 * Line layout with real font measurement, matching `SvgText` (rich text
 * included), for `planContinuity`'s `textLines` option. Only available after
 * mount and font loading, so the server render and hydration agree.
 */
export function useCanvasTextLines() {
  const [measurer, setMeasurer] = useState<((node: TextNode) => string[]) | undefined>()
  useEffect(() => {
    let active = true
    void document.fonts.ready.then(() => {
      const context = document.createElement('canvas').getContext('2d')
      if (!active || !context) return
      setMeasurer(() => (node: TextNode) => {
        const { width, height } = node.transform
        if (node.runs?.length || node.paragraphs?.length) {
          return layoutRichText(
            node.text,
            node.runs ?? [],
            { width, height },
            node.typography,
            node.fill,
            (text, style) => {
              context.font = cssFont(style)
              return context.measureText(text).width
            },
            undefined,
            { paragraphs: node.paragraphs },
          ).lines.map((line) => line.text)
        }
        const { fontWeight, fontSize, fontFamily } = node.typography
        context.font = `${fontWeight} ${fontSize}px ${fontFamily}`
        return layoutText(
          node.text,
          width,
          height,
          node.typography,
          (text) => context.measureText(text).width,
        ).lines
      })
    })
    return () => {
      active = false
    }
  }, [])
  return measurer
}
