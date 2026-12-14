import { useId } from 'react'
import type { Fill } from '@kofa/engine'
import { isGradientFill } from '@kofa/engine'

export function cssFill(fill: Fill): string {
  if (!isGradientFill(fill)) return fill
  const stops = fill.stops.map(({ color, offset }) => `${color} ${offset}%`).join(', ')
  return fill.type === 'radial'
    ? `radial-gradient(circle, ${stops})`
    : `linear-gradient(${(90 + fill.angle) % 360}deg, ${stops})`
}

export function svgFillId(key: string): string {
  return `kofa-gradient-${encodeURIComponent(key).replaceAll('%', '_')}`
}

export function svgFillValue(fill: Fill, id: string): string {
  return isGradientFill(fill) ? `url(#${id})` : fill === 'transparent' ? 'none' : fill
}

export function SvgFillDefinition({ fill, id }: { fill: Fill; id: string }) {
  if (!isGradientFill(fill)) return null
  const stops = fill.stops.map((stop, index) => (
    <stop
      key={`${stop.offset}-${index}`}
      offset={`${stop.offset}%`}
      stopColor={stop.color}
    />
  ))
  if (fill.type === 'radial') {
    return (
      <radialGradient id={id} cx="50%" cy="50%" r="70.71%">
        {stops}
      </radialGradient>
    )
  }
  const radians = (fill.angle * Math.PI) / 180
  const dx = Math.cos(radians)
  const dy = Math.sin(radians)
  const halfLength = (Math.abs(dx) + Math.abs(dy)) / 2
  const x1 = 50 - dx * halfLength * 100
  const y1 = 50 - dy * halfLength * 100
  const x2 = 50 + dx * halfLength * 100
  const y2 = 50 + dy * halfLength * 100
  return (
    <linearGradient id={id} x1={`${x1}%`} y1={`${y1}%`} x2={`${x2}%`} y2={`${y2}%`}>
      {stops}
    </linearGradient>
  )
}

export function SvgFillRect({
  fill,
  id,
  x = 0,
  y = 0,
  width,
  height,
  opacity,
}: {
  fill: Fill
  id: string
  x?: number
  y?: number
  width: number
  height: number
  opacity?: number
}) {
  const safeId = svgFillId(`${id}-${useId()}`)
  return (
    <>
      {isGradientFill(fill) ? (
        <defs>
          <SvgFillDefinition fill={fill} id={safeId} />
        </defs>
      ) : null}
      <rect
        x={x}
        y={y}
        width={width}
        height={height}
        fill={svgFillValue(fill, safeId)}
        opacity={opacity}
      />
    </>
  )
}
