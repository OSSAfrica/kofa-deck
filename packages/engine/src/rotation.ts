import type { Point } from './index.ts'

/**
 * Rotation editing geometry: pure functions for the editor's rotate and
 * rotated-resize gestures. An element rotates about its centre, so its frame
 * is described by a centre, a size and an angle in degrees, clockwise.
 */

export type RotatedFrame = {
  center: Point
  width: number
  height: number
  /** Degrees, clockwise. */
  rotation: number
}

export type FrameHandle = 'n' | 'e' | 's' | 'w' | 'ne' | 'nw' | 'se' | 'sw'

/** Angles snap to this step with Shift held. */
export const ROTATION_SNAP_STEP = 15
/** Without Shift, angles within this many degrees of a right angle stick to it. */
export const ROTATION_MAGNET = 3

/** An angle in (-180, 180]. */
export function normalizeAngle(degrees: number): number {
  const turned = ((degrees % 360) + 360) % 360
  const angle = turned > 180 ? turned - 360 : turned
  return Object.is(angle, -0) ? 0 : angle
}

/** Rotates a vector clockwise by `degrees` (screen coordinates, y down). */
export function rotateVector(vector: Point, degrees: number): Point {
  const radians = (degrees * Math.PI) / 180
  const cos = Math.cos(radians)
  const sin = Math.sin(radians)
  return { x: vector.x * cos - vector.y * sin, y: vector.x * sin + vector.y * cos }
}

/**
 * Snaps a dragged angle: to 15° steps with Shift, otherwise to a right angle
 * when it is within a few degrees of one, so straightening is easy.
 */
export function snapRotation(degrees: number, { shift = false } = {}): number {
  if (shift)
    return normalizeAngle(Math.round(degrees / ROTATION_SNAP_STEP) * ROTATION_SNAP_STEP)
  const right = Math.round(degrees / 90) * 90
  return normalizeAngle(Math.abs(degrees - right) <= ROTATION_MAGNET ? right : degrees)
}

/**
 * The angle after dragging from `start` to `current` around `center`,
 * starting at `startRotation`. Unsnapped and unbounded.
 */
export function rotationFromDrag(
  center: Point,
  start: Point,
  current: Point,
  startRotation: number,
): number {
  const from = Math.atan2(start.y - center.y, start.x - center.x)
  const to = Math.atan2(current.y - center.y, current.x - center.x)
  return startRotation + ((to - from) * 180) / Math.PI
}

const sides = (handle: FrameHandle) => ({
  x: handle.includes('e') ? 1 : handle.includes('w') ? -1 : 0,
  y: handle.includes('s') ? 1 : handle.includes('n') ? -1 : 0,
})

/**
 * Resizes a rotated frame by dragging one of its handles. `delta` is the
 * pointer's movement in world (slide) pixels; it is measured along the
 * frame's own axes, so dragging the right edge of a tilted box stretches it
 * along its tilt. The opposite edge or corner stays where it is, or with
 * `fromCenter`, the centre does. `lockAspect` keeps the proportions.
 */
export function resizeRotatedFrame(
  frame: RotatedFrame,
  handle: FrameHandle,
  delta: Point,
  { lockAspect = false, fromCenter = false, minSize = 8 } = {},
): RotatedFrame {
  const side = sides(handle)
  const local = rotateVector(delta, -frame.rotation)
  const grow = fromCenter ? 2 : 1
  let width = frame.width + side.x * local.x * grow
  let height = frame.height + side.y * local.y * grow

  if (lockAspect) {
    const ratio = frame.width / Math.max(1e-6, frame.height)
    if (side.x !== 0 && side.y !== 0) {
      // Corners follow whichever side moved further, proportionally.
      const scale = Math.max(width / frame.width, height / frame.height)
      width = frame.width * scale
      height = frame.height * scale
    } else if (side.x !== 0) {
      height = width / ratio
    } else {
      width = height * ratio
    }
  }
  width = Math.max(minSize, width)
  height = Math.max(minSize, height)

  if (fromCenter) return { ...frame, width, height }

  // The anchor (opposite edge or corner, or the middle of an axis that isn't
  // being dragged) keeps its place in the world.
  const anchor = { x: (-side.x * frame.width) / 2, y: (-side.y * frame.height) / 2 }
  const newCenterLocal = {
    x: anchor.x + (side.x * width) / 2,
    y: anchor.y + (side.y * height) / 2,
  }
  // An axis that isn't dragged stays centred on the old centre line, unless the
  // aspect lock resized it; then it grows evenly about that line.
  const offset = rotateVector(
    { x: side.x === 0 ? 0 : newCenterLocal.x, y: side.y === 0 ? 0 : newCenterLocal.y },
    frame.rotation,
  )
  return {
    center: { x: frame.center.x + offset.x, y: frame.center.y + offset.y },
    width,
    height,
    rotation: frame.rotation,
  }
}
