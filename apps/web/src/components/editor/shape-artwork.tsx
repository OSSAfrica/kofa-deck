import type { ShapeNode, ShapeStyle } from '@kofa/engine'
import { SvgFillDefinition, svgFillId, svgFillValue } from '@/lib/fills'

export function shadowFilter(shadow: ShapeStyle['shadow']) {
  if (!shadow || shadow.preset === 'none' || shadow.strength <= 0) return undefined
  const strength = shadow.strength / 100
  const blur = shadow.preset === 'soft' ? 12 : shadow.preset === 'retro' ? 0 : 6
  const offset = shadow.preset === 'retro' ? 6 : 2
  return `drop-shadow(${offset}px ${offset}px ${blur}px rgb(20 22 28 / ${0.28 * strength}))`
}

/** Shared SVG geometry keeps the canvas, previews and Present visually aligned. */
export function ShapeArtwork({
  node,
  fillValue,
}: {
  node: ShapeNode
  fillValue?: string
}) {
  const geometry = node.geometry ?? 'rectangle'
  const fill = fillValue ?? svgFillValue(node.fill, svgFillId(node.id))
  const stroke = node.style?.stroke
  const strokeColor = stroke?.color ?? (fill === 'none' ? '#3f4350' : 'none')
  const strokeWidth = stroke?.width ?? (fill === 'none' ? 3 : 0)
  const dash = dashArray(stroke?.style, strokeWidth || 3)
  const filter = shadowFilter(node.style?.shadow)
  const box = node.transform
  // Rectangles and pills are drawn in real pixels (see shapeViewBox), so
  // their corners are true circular arcs, whatever the box's proportions.
  const inset = strokeWidth > 0 ? strokeWidth / 2 : 0
  const pixelRect = {
    x: inset,
    y: inset,
    width: Math.max(0, box.width - inset * 2),
    height: Math.max(0, box.height - inset * 2),
  }
  const common = {
    fill,
    stroke: strokeWidth > 0 ? strokeColor : undefined,
    strokeWidth: strokeWidth > 0 ? strokeWidth : undefined,
    strokeDasharray: dash,
    strokeLinejoin: 'round' as const,
    strokeLinecap: 'round' as const,
    vectorEffect: 'non-scaling-stroke' as const,
    style: filter ? { filter } : undefined,
  }

  switch (geometry) {
    case 'ellipse':
      return <ellipse cx="50" cy="50" rx="47" ry="47" {...common} />
    case 'pill': {
      // A capsule 70% of the box's height, centred, with round ends.
      const height = Math.max(0, box.height * 0.7 - inset * 2)
      return (
        <rect
          x={inset}
          y={(box.height - height) / 2}
          width={pixelRect.width}
          height={height}
          rx={height / 2}
          ry={height / 2}
          {...common}
        />
      )
    }
    case 'tag':
      return <polygon points="3,15 76,15 97,50 76,85 3,85" {...common} />
    case 'right-arrow':
      return <polygon points="3,15 68,15 97,50 68,85 3,85" {...common} />
    case 'chevron':
      return <polygon points="3,15 67,15 97,50 67,85 3,85 32,50" {...common} />
    case 'hexagon':
      return <polygon points="25,3 75,3 97,50 75,97 25,97 3,50" {...common} />
    case 'parallelogram':
      return <polygon points="30,5 97,5 70,95 3,95" {...common} />
    case 'trapezoid':
      return <polygon points="20,5 80,5 97,95 3,95" {...common} />
    case 'triangle':
      return <polygon points="50,3 97,96 3,96" {...common} />
    case 'diamond':
      return <polygon points="50,2 98,50 50,98 2,50" {...common} />
    case 'star': {
      const points = Array.from({ length: 10 }, (_, index) => {
        const angle = -Math.PI / 2 + (index * Math.PI) / 5
        const radius = index % 2 === 0 ? 48 : 21
        return `${50 + Math.cos(angle) * radius},${50 + Math.sin(angle) * radius}`
      }).join(' ')
      return <polygon points={points} {...common} />
    }
    case 'line':
      return (
        <LineArtwork
          width={box.width}
          height={box.height}
          color={stroke?.color ?? '#3f4350'}
          strokeWidth={stroke?.width ?? 3}
          lineStyle={stroke?.style ?? 'solid'}
          start={node.style?.line?.start ?? 'none'}
          end={node.style?.line?.end ?? 'none'}
          filter={filter}
        />
      )
    case 'rounded-rectangle':
    case 'rectangle': {
      const radius = Math.max(0, shapeCornerRadius(node) - inset)
      return <rect {...pixelRect} rx={radius} ry={radius} {...common} />
    }
    default:
      return <rect x="3" y="3" width="94" height="94" {...common} />
  }
}

export function ShapeSvg({ node }: { node: ShapeNode }) {
  const id = svgFillId(node.id)
  return (
    <svg
      aria-hidden="true"
      viewBox={shapeViewBox(node)}
      width="100%"
      height="100%"
      preserveAspectRatio="none"
      overflow="visible"
    >
      {typeof node.fill === 'string' ? null : (
        <defs>
          <SvgFillDefinition fill={node.fill} id={id} />
        </defs>
      )}
      <ShapeArtwork node={node} fillValue={svgFillValue(node.fill, id)} />
    </svg>
  )
}

type LineMarker = NonNullable<ShapeStyle['line']>['start']
type StrokeStyle = NonNullable<ShapeStyle['stroke']>['style']

/**
 * The coordinate space a shape is drawn in. Most shapes stretch a 100 × 100
 * drawing to their box. A line is drawn at its real size instead, so making it
 * longer never stretches its stroke or its arrowheads.
 */
/** Geometries drawn at their real pixel size rather than stretched. */
const PIXEL_GEOMETRIES = new Set(['line', 'rectangle', 'rounded-rectangle', 'pill'])

/** A rounded rectangle without a radius of its own uses this share of its shorter side. */
const DEFAULT_ROUNDING = 0.16

/** The largest corner radius a box can show: half its shorter side. */
export function maxCornerRadius(node: Pick<ShapeNode, 'transform'>) {
  return Math.max(0, Math.min(node.transform.width, node.transform.height) / 2)
}

/**
 * A rectangle's corner radius in pixels, as drawn: the authored radius (in
 * pixels, or a percentage of the shorter side), or the rounded rectangle's
 * default, never more than half the shorter side. An authored 0 is square.
 */
export function shapeCornerRadius(
  node: Pick<ShapeNode, 'geometry' | 'style' | 'transform'>,
) {
  const max = maxCornerRadius(node)
  const authored = node.style?.borderRadius?.trim()
  if (authored === undefined || authored === '') {
    return node.geometry === 'rounded-rectangle'
      ? Math.round(Math.min(max * 2 * DEFAULT_ROUNDING, max))
      : 0
  }
  const value = Number.parseFloat(authored)
  if (!Number.isFinite(value) || value <= 0) return 0
  const pixels = authored.endsWith('%') ? (value / 100) * max * 2 : value
  return Math.min(pixels, max)
}

export function shapeViewBox(node: ShapeNode) {
  if (!PIXEL_GEOMETRIES.has(node.geometry ?? 'rectangle')) return '0 0 100 100'
  const { width, height } = node.transform
  return `0 0 ${Math.max(1, width)} ${Math.max(1, height)}`
}

function dashArray(style: StrokeStyle | undefined, width: number) {
  if (style === 'dashed') return `${width * 3} ${width * 2}`
  // Zero-length dashes with round caps draw as dots.
  if (style === 'dotted') return `0 ${width * 2}`
  return undefined
}

/** How far an end's head reaches along the line, so the stroke stops under it. */
function markerSize(kind: LineMarker, width: number) {
  if (kind === 'none') return 0
  return Math.max(8, width * 3.5)
}

/**
 * A horizontal line across its box, in real pixels, with its heads drawn as
 * shapes at each end. Heads grow with the stroke width, never with the length.
 */
function LineArtwork({
  width,
  height,
  color,
  strokeWidth,
  lineStyle,
  start,
  end,
  filter,
}: {
  width: number
  height: number
  color: string
  strokeWidth: number
  lineStyle: StrokeStyle
  start: LineMarker
  end: LineMarker
  filter?: string
}) {
  const y = height / 2
  const inset = strokeWidth / 2
  const left = inset
  const right = Math.max(left, width - inset)
  const startSize = markerSize(start, strokeWidth)
  const endSize = markerSize(end, strokeWidth)
  // An arrow's stroke stops inside its head, so the round cap can't poke past the tip.
  const lineStart = start === 'arrow' ? left + startSize * 0.6 : left
  const lineEnd = end === 'arrow' ? right - endSize * 0.6 : right

  const head = (kind: LineMarker, x: number, direction: 1 | -1, size: number) => {
    if (kind === 'none') return null
    if (kind === 'arrow') {
      const back = x - direction * size
      const half = size * 0.5
      return (
        <polygon
          points={`${x},${y} ${back},${y - half} ${back},${y + half}`}
          fill={color}
          stroke={color}
          strokeWidth={Math.max(1, strokeWidth * 0.4)}
          strokeLinejoin="round"
        />
      )
    }
    if (kind === 'circle') {
      const r = size * 0.36
      return <circle cx={x - direction * r} cy={y} r={r} fill={color} />
    }
    const half = size * 0.5
    return (
      <line
        x1={x}
        y1={y - half}
        x2={x}
        y2={y + half}
        stroke={color}
        strokeWidth={Math.max(1.5, strokeWidth)}
        strokeLinecap="round"
      />
    )
  }

  return (
    <g style={filter ? { filter } : undefined}>
      <line
        x1={lineStart}
        y1={y}
        x2={lineEnd}
        y2={y}
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeDasharray={dashArray(lineStyle, strokeWidth)}
        strokeLinecap="round"
      />
      {head(start, left, -1, startSize)}
      {head(end, right, 1, endSize)}
    </g>
  )
}

/** A small drawing of a line style, for pickers. */
export function LinePreview({
  start,
  end,
  lineStyle,
  width = 44,
}: {
  start: LineMarker
  end: LineMarker
  lineStyle: StrokeStyle
  width?: number
}) {
  return (
    <svg
      aria-hidden="true"
      width={width}
      height="14"
      viewBox={`0 0 ${width} 14`}
      overflow="visible"
      className="text-[var(--foreground)]"
    >
      <LineArtwork
        width={width}
        height={14}
        color="currentColor"
        strokeWidth={2}
        lineStyle={lineStyle}
        start={start}
        end={end}
      />
    </svg>
  )
}
