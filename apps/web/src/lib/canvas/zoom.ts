/**
 * Canvas zoom, Pitch-style: the slide is a page on a pasteboard, and the
 * viewport places that page on screen. A viewport `{ x, y, zoom }` draws the
 * page's origin at screen point (x, y) inside the stage, scaled by `zoom`.
 */
export type Viewport = { x: number; y: number; zoom: number }
export type Size = { width: number; height: number }

export const MIN_ZOOM = 0.1
export const MAX_ZOOM = 4
/** Room left around the slide when it is fitted, in screen pixels. */
export const FIT_PADDING = 40
/** One zoom step (⌘+ or ⌘−), as in Pitch and Figma. */
export const ZOOM_STEP = 1.25
/** Fixed levels offered in the zoom menu. */
export const ZOOM_PRESETS = [0.5, 1, 2] as const

const clampZoom = (zoom: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom))

/** The slide whole and centred in the stage, with padding around it. */
export function fitViewport(stage: Size, page: Size, padding = FIT_PADDING): Viewport {
  const roomX = Math.max(1, stage.width - padding * 2)
  const roomY = Math.max(1, stage.height - padding * 2)
  const zoom = clampZoom(Math.min(roomX / page.width, roomY / page.height))
  return {
    x: (stage.width - page.width * zoom) / 2,
    y: (stage.height - page.height * zoom) / 2,
    zoom,
  }
}

/**
 * Zooms to `zoom`, keeping the page point under the screen point `at` still
 * (the stage's centre unless given).
 */
export function zoomViewportTo(
  viewport: Viewport,
  zoom: number,
  stage: Size,
  at = { x: stage.width / 2, y: stage.height / 2 },
): Viewport {
  const next = clampZoom(zoom)
  const pageX = (at.x - viewport.x) / viewport.zoom
  const pageY = (at.y - viewport.y) / viewport.zoom
  return { x: at.x - pageX * next, y: at.y - pageY * next, zoom: next }
}

/** One step in (+1) or out (-1), about the stage's centre. */
export function stepZoom(viewport: Viewport, direction: 1 | -1, stage: Size): Viewport {
  return zoomViewportTo(viewport, viewport.zoom * ZOOM_STEP ** direction, stage)
}

/** A fixed level (50%, 100%, 200%) with the slide centred, as Pitch does. */
export function centredAt(zoom: number, stage: Size, page: Size): Viewport {
  const next = clampZoom(zoom)
  return {
    x: (stage.width - page.width * next) / 2,
    y: (stage.height - page.height * next) / 2,
    zoom: next,
  }
}
