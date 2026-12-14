import type { MeasureText, TextStyle } from '@kofa/engine'

let context: CanvasRenderingContext2D | null | undefined

/**
 * A text measurer for table layout (ADR 0020). It uses one shared canvas, and
 * falls back to an estimate where there is no DOM, such as during SSR.
 */
export function tableMeasureFor(style: TextStyle): MeasureText {
  if (context === undefined) {
    context =
      typeof document === 'undefined'
        ? null
        : document.createElement('canvas').getContext('2d')
  }
  const canvas = context
  if (!canvas) return (text) => Array.from(text).length * style.fontSize * 0.56
  const font = `${style.fontWeight} ${style.fontSize}px ${style.fontFamily}`
  return (text) => {
    canvas.font = font
    return canvas.measureText(text).width
  }
}
