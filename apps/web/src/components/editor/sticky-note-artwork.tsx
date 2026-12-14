import type { Fill, StickyNoteNode } from '@kofa/engine'
import { SvgFillDefinition, svgFillId, svgFillValue } from '@/lib/fills'

export function stickyNoteInsets(style: StickyNoteNode['style'] = 'plain') {
  return {
    top: style === 'pinned' || style === 'taped' ? 28 : 12,
    right: style === 'peeled' ? 30 : 16,
    bottom: 12,
    left: 16,
  }
}

/** Shared note body and decorations for canvas, SVG, thumbnails and exports. */
export function StickyNoteArtwork({
  fill,
  fillValue,
  fillKey = 'sticky',
  style = 'plain',
  x = 0,
  y = 0,
  width,
  height,
}: {
  fill: Fill
  fillValue?: string
  fillKey?: string
  style?: StickyNoteNode['style']
  x?: number
  y?: number
  width: number
  height: number
}) {
  const center = x + width / 2

  return (
    <>
      {typeof fill === 'string' ? null : (
        <defs>
          <SvgFillDefinition fill={fill} id={svgFillId(fillKey)} />
        </defs>
      )}
      <rect
        x={x}
        y={y}
        width={width}
        height={height}
        fill={fillValue ?? svgFillValue(fill, svgFillId(fillKey))}
      />

      {style === 'pinned' ? (
        <g aria-hidden="true">
          <ellipse
            cx={center}
            cy={y + 15}
            rx="3"
            ry="5"
            fill="#862f32"
            opacity="0.35"
          />
          <path
            d={`M ${center - 2.5} ${y + 8} L ${center + 2.5} ${y + 8} L ${center} ${y + 19} Z`}
            fill="#a83c3d"
          />
          <circle cx={center} cy={y + 7} r="6" fill="#bc4b47" />
          <circle cx={center - 1.7} cy={y + 5.2} r="1.8" fill="#f3b6a1" />
        </g>
      ) : null}

      {style === 'peeled' ? (
        <g aria-hidden="true">
          <path
            d={`M ${x + width - 42} ${y + 2} C ${x + width - 24} ${y + 10}, ${x + width - 10} ${y + 25}, ${x + width} ${y + 42} L ${x + width} ${y + 4} Z`}
            fill="rgba(40,41,37,0.18)"
          />
          <path
            d={`M ${x + width - 42} ${y + 1} C ${x + width - 25} ${y - 13}, ${x + width - 7} ${y - 8}, ${x + width - 1} ${y + 23}`}
            fill="none"
            stroke="rgba(40,41,37,0.2)"
            strokeLinejoin="round"
            style={{ filter: 'drop-shadow(0 2px 2px rgba(40,41,37,0.18))' }}
          />
          <path
            d={`M ${x + width - 39} ${y + 2} C ${x + width - 24} ${y - 7}, ${x + width - 9} ${y - 3}, ${x + width - 3} ${y + 19}`}
            fill="none"
            stroke="rgba(255,255,255,0.92)"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </g>
      ) : null}

      {style === 'taped' ? (
        <g
          aria-hidden="true"
          style={{ filter: 'drop-shadow(0 1.5px 2px rgba(40,41,37,0.2))' }}
        >
          <path
            d={`M ${center - 23} ${y - 7} L ${center + 23} ${y - 8} L ${center + 25} ${y + 16} L ${center - 21} ${y + 17} Z`}
            fill="rgba(244,229,184,0.54)"
            stroke="rgba(114,96,54,0.14)"
            strokeWidth="0.8"
          />
          <path
            d={`M ${center - 19} ${y - 4} Q ${center} ${y - 5} ${center + 20} ${y - 5}`}
            fill="none"
            stroke="rgba(255,255,255,0.38)"
            strokeWidth="1"
          />
        </g>
      ) : null}
    </>
  )
}
