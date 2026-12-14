import { useEffect, useState } from 'react'
import {
  cssFont,
  layoutRichText,
  layoutText,
  type ContinuityFrame,
  type TextNode,
} from '@kofa/engine'
import { SvgImage } from '@/components/editor/svg-scene'
import { SvgText } from '@/components/editor/text-renderers'
import {
  ShapeArtwork,
  shadowFilter,
  shapeViewBox,
} from '@/components/editor/shape-artwork'

/**
 * Draws one continuity frame (ADR 0005): the frame's layers are world-space
 * leaves, back to front, so no group nesting is needed here. Shared by the
 * continuity lab and Present mode.
 */
export function ContinuityLayers({ frame }: { frame: ContinuityFrame }) {
  return (
    <>
      {frame.layers.map(({ key, node: item }) => {
        const { x, y, width, height, rotation, opacity } = item.transform
        const transform = rotation
          ? `rotate(${rotation} ${x + width / 2} ${y + height / 2})`
          : undefined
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
              <>
                <rect x={x} y={y} width={width} height={height} fill={item.fill} />
                <SvgText
                  node={{
                    ...item,
                    type: 'text',
                    fill: item.textColor,
                    transform: {
                      ...item.transform,
                      x: x + 14,
                      y: y + 12,
                      width: Math.max(1, width - 28),
                      height: Math.max(1, height - 24),
                    },
                  }}
                />
              </>
            ) : (
              <svg
                x={x}
                y={y}
                width={width}
                height={height}
                viewBox={shapeViewBox(item)}
                preserveAspectRatio="none"
              >
                <ShapeArtwork node={item} />
              </svg>
            )}
          </g>
        )
      })}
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
      style={{ background: frame.background }}
    >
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
