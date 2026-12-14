import type { Fill, GradientFill } from './index.ts'

export function isGradientFill(fill: Fill): fill is GradientFill {
  return typeof fill !== 'string'
}

export function compatibleGradients(a: Fill, b: Fill): a is GradientFill {
  return (
    isGradientFill(a) &&
    isGradientFill(b) &&
    a.type === b.type &&
    a.stops.length === b.stops.length
  )
}

export function isSameFill(a: Fill, b: Fill) {
  return JSON.stringify(a) === JSON.stringify(b)
}
