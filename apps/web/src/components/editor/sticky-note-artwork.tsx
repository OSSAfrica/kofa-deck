import type { StickyNoteNode } from '@kofa/engine'

export function stickyNoteInsets(style: StickyNoteNode['style'] = 'plain') {
  return {
    top: style === 'pinned' ? 24 : 12,
    right: style === 'peeled' ? 30 : 16,
    bottom: 12,
    left: 16,
  }
}

/** Shared note body and decorations for canvas, SVG, thumbnails and exports. */
export function StickyNoteArtwork({
  fill,
  style = 'plain',
  x = 0,
  y = 0,
  width,
  height,
}: {
  fill: string
  style?: StickyNoteNode['style']
  x?: number
  y?: number
  width: number
  height: number
}) {
  const center = x + width / 2

  return (
    <>
      <rect x={x} y={y} width={width} height={height} fill={fill} />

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
            d={`M ${x + width - 27} ${y} L ${x + width} ${y} L ${x + width} ${y + 27} Z`}
            fill="rgba(255,255,255,0.72)"
            stroke="rgba(40,41,37,0.16)"
            strokeLinejoin="round"
          />
          <path
            d={`M ${x + width - 27} ${y + 1} Q ${x + width - 14} ${y + 12} ${x + width - 1} ${y + 27}`}
            fill="none"
            stroke="rgba(40,41,37,0.18)"
            strokeWidth="1.25"
          />
        </g>
      ) : null}
    </>
  )
}
