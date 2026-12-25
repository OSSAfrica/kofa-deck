import type {
  AnimationTrack,
  SceneNode,
  ShapeNode,
  ShapeStyle,
  Slide,
  TextNode,
} from '@kofa/engine'

/** Short constructors shared by the sample decks. */
export const INK = '#202b2a'
export const SANS =
  "'Instrument Sans Variable', system-ui, -apple-system, 'Segoe UI', sans-serif"

export function text(
  id: string,
  name: string,
  value: string,
  x: number,
  y: number,
  width: number,
  height: number,
  options: Partial<Pick<TextNode, 'fill' | 'runs' | 'paragraphs' | 'shrinkToFit'>> & {
    size?: number
    weight?: number
    family?: string
    align?: TextNode['typography']['textAlign']
    rotation?: number
  } = {},
): TextNode {
  const {
    size = 24,
    weight = 400,
    family = SANS,
    align = 'left',
    rotation = 0,
    ...rest
  } = options
  return {
    id,
    type: 'text',
    name,
    visible: true,
    locked: false,
    text: value,
    fill: options.fill ?? INK,
    typography: {
      fontFamily: family,
      fontSize: size,
      fontWeight: weight,
      lineHeight: 1.18,
      letterSpacing: 0,
      textAlign: align,
      wrap: true,
    },
    ...rest,
    transform: { x, y, width, height, rotation, opacity: 1, zIndex: 0 },
  }
}

export function shape(
  id: string,
  name: string,
  geometry: ShapeNode['geometry'],
  x: number,
  y: number,
  width: number,
  height: number,
  fill: string,
  options: { rotation?: number; style?: ShapeStyle } = {},
): ShapeNode {
  return {
    id,
    type: 'shape',
    name,
    geometry,
    visible: true,
    locked: false,
    fill,
    ...(options.style ? { style: options.style } : {}),
    transform: {
      x,
      y,
      width,
      height,
      rotation: options.rotation ?? 0,
      opacity: 1,
      zIndex: 0,
    },
  }
}

export function slide(
  id: string,
  title: string,
  background: Slide['background'],
  root: SceneNode[],
  tracks: AnimationTrack[] = [],
  transition: Slide['transition'] = { type: 'fade', durationMs: 520 },
): Slide {
  return { id, title, background, root, timeline: { tracks }, transition }
}
