import type { ImageNode } from '@kofa/engine'
import { imageCropRect } from '@kofa/engine'
import { shadowFilter } from './shape-artwork'

const FILTERS: Record<NonNullable<ImageNode['appearance']>['filter'] & string, string> =
  {
    none: '',
    noir: 'grayscale(1) contrast(1.25)',
    gray: 'grayscale(1)',
    vintage: 'sepia(.38) saturate(.82) contrast(.96)',
    bright: 'brightness(1.18) saturate(1.12)',
    dynamic: 'saturate(1.35) contrast(1.08)',
    faded: 'saturate(.68) brightness(1.08)',
    vibrant: 'saturate(1.65) contrast(1.08)',
  }

export function imageTintId(value: string) {
  return `image-${value.replace(/[^a-zA-Z0-9_-]/g, '-')}`
}

function rgb(color: string) {
  const hex = color.slice(1)
  const full = hex.length === 3 ? [...hex].map((part) => part + part).join('') : hex
  const parts = full.length >= 6 ? full.slice(0, 6) : '282925'
  return [0, 2, 4].map(
    (offset) => Number.parseInt(parts.slice(offset, offset + 2), 16) / 255,
  )
}

export function ImageArtwork({
  node,
  source,
  positioned = false,
}: {
  node: ImageNode
  source: string
  positioned?: boolean
}) {
  const { width, height } = node.transform
  const appearance = node.appearance
  const rect =
    node.fit === 'cover'
      ? imageCropRect(node.natural, { width, height }, node.crop)
      : { x: 0, y: 0, width, height }
  const clipId = imageTintId(`${node.id}-clip`)
  const tintId = imageTintId(`${node.id}-tint`)
  const radius = Math.min(
    Math.max(0, appearance?.cornerRadius ?? 0),
    width / 2,
    height / 2,
  )
  const filter = imageFilterCss(node)
  const outerFilter = shadowFilter(appearance?.shadow)
  const [red, green, blue] = rgb(appearance?.fillColor ?? '#282925')
  const positionedProps = positioned
    ? { x: node.transform.x, y: node.transform.y, width, height }
    : { x: 0, y: 0, width: '100%', height: '100%' }

  return (
    <svg
      {...positionedProps}
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      overflow={outerFilter ? 'visible' : 'hidden'}
      style={outerFilter ? { filter: outerFilter } : undefined}
      aria-hidden="true"
    >
      <defs>
        {radius > 0 ? (
          <clipPath id={clipId}>
            <rect width={width} height={height} rx={radius} />
          </clipPath>
        ) : null}
        <ImageColorFilter node={node} tintId={tintId} color={[red, green, blue]} />
      </defs>
      <g clipPath={radius > 0 ? `url(#${clipId})` : undefined}>
        <image
          href={source}
          x={rect.x}
          y={rect.y}
          width={rect.width}
          height={rect.height}
          preserveAspectRatio={node.fit === 'cover' ? 'none' : 'xMidYMid meet'}
          style={filter ? { filter } : undefined}
        />
        {appearance?.overlay ? (
          <rect
            width={width}
            height={height}
            fill={appearance.fillColor ?? '#282925'}
            opacity=".22"
            style={{ mixBlendMode: 'multiply' }}
          />
        ) : null}
        {appearance?.border ? (
          <rect
            x={appearance.border.width / 2}
            y={appearance.border.width / 2}
            width={Math.max(0, width - appearance.border.width)}
            height={Math.max(0, height - appearance.border.width)}
            rx={radius}
            fill="none"
            stroke={appearance.border.color}
            strokeWidth={appearance.border.width}
            vectorEffect="non-scaling-stroke"
          />
        ) : null}
      </g>
    </svg>
  )
}

export function imageFilterCss(node: ImageNode) {
  const filter: string[] = []
  if (node.icon && node.appearance?.fillColor)
    filter.push(`url(#${imageTintId(`${node.id}-tint`)})`)
  const preset = FILTERS[node.appearance?.filter ?? 'none']
  if (preset) filter.push(preset)
  if (node.appearance?.blur) filter.push(`blur(${node.appearance.blur}px)`)
  return filter.length ? filter.join(' ') : undefined
}

export function ImageColorFilter({
  node,
  tintId = imageTintId(`${node.id}-tint`),
  color = rgb(node.appearance?.fillColor ?? '#282925'),
}: {
  node: ImageNode
  tintId?: string
  color?: number[]
}) {
  if (!node.icon || !node.appearance?.fillColor) return null
  const [red, green, blue] = color
  return (
    <filter id={tintId} colorInterpolationFilters="sRGB">
      <feColorMatrix
        type="matrix"
        values={[
          0,
          0,
          0,
          red,
          0,
          0,
          0,
          0,
          green,
          0,
          0,
          0,
          0,
          blue,
          0,
          0,
          0,
          0,
          1,
          0,
        ].join(' ')}
      />
    </filter>
  )
}
