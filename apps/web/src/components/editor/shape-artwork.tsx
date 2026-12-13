import type { ShapeNode, ShapeStyle } from '@kofa/engine'

export function shadowFilter(shadow: ShapeStyle['shadow']) {
  if (!shadow || shadow.preset === 'none' || shadow.strength <= 0) return undefined
  const strength = shadow.strength / 100
  const blur = shadow.preset === 'soft' ? 12 : shadow.preset === 'retro' ? 0 : 6
  const offset = shadow.preset === 'retro' ? 6 : 2
  return `drop-shadow(${offset}px ${offset}px ${blur}px rgb(20 22 28 / ${0.28 * strength}))`
}

/** Shared SVG geometry keeps the canvas, previews and Present visually aligned. */
export function ShapeArtwork({ node }: { node: ShapeNode }) {
  const geometry = node.geometry ?? 'rectangle'
  const fill = node.fill === 'transparent' ? 'none' : node.fill
  const stroke = node.style?.stroke
  const strokeColor = stroke?.color ?? (fill === 'none' ? '#3f4350' : 'none')
  const strokeWidth = stroke?.width ?? (fill === 'none' ? 3 : 0)
  const dash = stroke?.style === 'dashed' ? '8 6' : undefined
  const filter = shadowFilter(node.style?.shadow)
  const box = node.transform
  const authoredRadius = node.style?.borderRadius
  const parsedRadius = authoredRadius ? Number.parseFloat(authoredRadius) : 0
  const radius = authoredRadius?.trim().endsWith('%')
    ? parsedRadius
    : (parsedRadius / Math.max(1, Math.min(box.width, box.height))) * 100
  const cornerRadius = Math.min(
    47,
    Math.max(0, geometry === 'rounded-rectangle' ? radius || 16 : radius),
  )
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
    case 'line': {
      const markerId = (kind: string) =>
        `shape-${node.id}-${kind}`.replace(/[^\w-]/g, '')
      const marker = (kind: string) => {
        if (kind === 'none') return undefined
        const id = markerId(kind)
        return (
          <marker
            id={id}
            key={id}
            markerWidth="8"
            markerHeight="8"
            refX={kind === 'arrow' ? 7 : 4}
            refY="4"
            orient="auto-start-reverse"
            markerUnits="strokeWidth"
          >
            {kind === 'arrow' ? (
              <path d="M0 0 L8 4 L0 8 Z" fill={strokeColor} />
            ) : kind === 'circle' ? (
              <circle cx="4" cy="4" r="3" fill={strokeColor} />
            ) : (
              <path d="M4 0 V8" stroke={strokeColor} strokeWidth="1.5" />
            )}
          </marker>
        )
      }
      const start = node.style?.line?.start ?? 'none'
      const end = node.style?.line?.end ?? 'none'
      return (
        <>
          <defs>
            {marker(start)}
            {marker(end)}
          </defs>
          <line
            x1="4"
            y1="50"
            x2="96"
            y2="50"
            fill="none"
            stroke={strokeColor}
            strokeWidth={strokeWidth || 3}
            strokeDasharray={dash}
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
            markerStart={start === 'none' ? undefined : `url(#${markerId(start)})`}
            markerEnd={end === 'none' ? undefined : `url(#${markerId(end)})`}
          />
        </>
      )
    }
    case 'rounded-rectangle':
      return <rect x="3" y="3" width="94" height="94" rx={cornerRadius} {...common} />
    case 'rectangle':
    default:
      return <rect x="3" y="3" width="94" height="94" rx={cornerRadius} {...common} />
  }
}

export function ShapeSvg({ node }: { node: ShapeNode }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 100 100"
      width="100%"
      height="100%"
      preserveAspectRatio="none"
      overflow="visible"
    >
      <ShapeArtwork node={node} />
    </svg>
  )
}
