/**
 * Alignment guides and snapping (ADR 0015). Pure: given the box being moved
 * or resized, the slide and the other elements, it returns where the box
 * snaps and the guide lines to draw. All values are in slide units.
 */
export type Box = { x: number; y: number; width: number; height: number }
export type Guide = { x1: number; y1: number; x2: number; y2: number }
/** Which edges a gesture moves: `move` moves them all. */
export type SnapHandle = 'move' | 'n' | 'e' | 's' | 'w' | 'ne' | 'nw' | 'se' | 'sw'

/** How close, in screen pixels, a box must come to a line to snap to it. */
export const SNAP_DISTANCE_PX = 6

type Axis = 'x' | 'y'
/** A line something can snap to: where it is, and the boxes that have it. */
type Line = { value: number; boxes: Box[]; page: boolean }

const anchors = (box: Box, axis: Axis) =>
  axis === 'x'
    ? [box.x, box.x + box.width / 2, box.x + box.width]
    : [box.y, box.y + box.height / 2, box.y + box.height]

function linesOf(page: Box, others: readonly Box[], axis: Axis): Line[] {
  const lines = new Map<number, Line>()
  const add = (value: number, box: Box | null) => {
    const line = lines.get(value) ?? { value, boxes: [], page: false }
    if (box) line.boxes.push(box)
    else line.page = true
    lines.set(value, line)
  }
  for (const value of anchors(page, axis)) add(value, null)
  for (const box of others) for (const value of anchors(box, axis)) add(value, box)
  return [...lines.values()]
}

/** Which of the box's three anchors on an axis the handle moves. */
function movingAnchors(handle: SnapHandle, axis: Axis): ('start' | 'centre' | 'end')[] {
  if (handle === 'move') return ['start', 'centre', 'end']
  const start = axis === 'x' ? 'w' : 'n'
  const end = axis === 'x' ? 'e' : 's'
  if (handle.includes(start)) return ['start']
  if (handle.includes(end)) return ['end']
  return []
}

function bestSnap(
  box: Box,
  handle: SnapHandle,
  lines: Line[],
  axis: Axis,
  threshold: number,
) {
  const [start, centre, end] = anchors(box, axis)
  const values = { start: start!, centre: centre!, end: end! }
  let best: { anchor: 'start' | 'centre' | 'end'; line: Line; delta: number } | null =
    null
  for (const anchor of movingAnchors(handle, axis)) {
    for (const line of lines) {
      const delta = line.value - values[anchor]
      const distance = Math.abs(delta)
      if (distance > threshold) continue
      const better =
        !best ||
        distance < Math.abs(best.delta) ||
        (distance === Math.abs(best.delta) && line.page && !best.line.page)
      if (better) best = { anchor, line, delta }
    }
  }
  return best
}

function shift(
  box: Box,
  axis: Axis,
  anchor: 'start' | 'centre' | 'end',
  delta: number,
  handle: SnapHandle,
): Box {
  const position = axis === 'x' ? 'x' : 'y'
  const size = axis === 'x' ? 'width' : 'height'
  if (handle === 'move') return { ...box, [position]: box[position] + delta }
  // Resizing: move only the dragged edge.
  if (anchor === 'start')
    return { ...box, [position]: box[position] + delta, [size]: box[size] - delta }
  return { ...box, [size]: box[size] + delta }
}

/** The guide for a snapped line, spanning the box and everything that lines up with it. */
function guideFor(line: Line, box: Box, page: Box, axis: Axis): Guide {
  const span = [box, ...line.boxes]
  if (axis === 'x') {
    const y1 = line.page ? page.y : Math.min(...span.map((item) => item.y))
    const y2 = line.page
      ? page.y + page.height
      : Math.max(...span.map((item) => item.y + item.height))
    return { x1: line.value, y1, x2: line.value, y2 }
  }
  const x1 = line.page ? page.x : Math.min(...span.map((item) => item.x))
  const x2 = line.page
    ? page.x + page.width
    : Math.max(...span.map((item) => item.x + item.width))
  return { x1, y1: line.value, x2, y2: line.value }
}

/**
 * Snaps a moving or resizing box to the slide and to other elements, each
 * axis on its own, within SNAP_DISTANCE_PX on screen at this zoom.
 */
export function snapBox(
  box: Box,
  options: { handle: SnapHandle; page: Box; others: readonly Box[]; zoom: number },
): { box: Box; guides: Guide[] } {
  const threshold = SNAP_DISTANCE_PX / Math.max(options.zoom, 0.01)
  let snapped = box
  const guides: Guide[] = []
  for (const axis of ['x', 'y'] as const) {
    const lines = linesOf(options.page, options.others, axis)
    const best = bestSnap(snapped, options.handle, lines, axis, threshold)
    if (!best) continue
    snapped = shift(snapped, axis, best.anchor, best.delta, options.handle)
    guides.push(guideFor(best.line, snapped, options.page, axis))
  }
  return { box: snapped, guides }
}
