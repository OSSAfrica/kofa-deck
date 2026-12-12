import type { TextStyle } from './index.ts'

export type TextLayout = {
  lines: string[]
  lineHeight: number
  baselineOffset: number
  contentHeight: number
  overflowsWidth: boolean
  overflowsHeight: boolean
}

export type MeasureText = (text: string) => number
export type FontMetrics = { ascent: number; descent: number }

export function layoutText(
  text: string,
  width: number,
  height: number,
  style: TextStyle,
  measure: MeasureText,
  metrics: FontMetrics = {
    ascent: style.fontSize * 0.8,
    descent: style.fontSize * 0.2,
  },
): TextLayout {
  const measureLine = (line: string) =>
    measure(line) + Math.max(0, Array.from(line).length - 1) * style.letterSpacing
  const paragraphs = text.replace(/\r\n?/g, '\n').split('\n')
  const lines = paragraphs.flatMap((paragraph) => {
    if (!style.wrap || paragraph.length === 0) return [paragraph]

    const words = paragraph.trim().split(/\s+/).filter(Boolean)
    if (words.length === 0) return ['']

    const wrapped: string[] = []
    let line = ''

    for (const word of words) {
      if (measureLine(word) > width) {
        if (line) wrapped.push(line)
        line = ''

        for (const character of Array.from(word)) {
          if (line && measureLine(line + character) > width) {
            wrapped.push(line)
            line = character
          } else {
            line += character
          }
        }

        continue
      }

      const candidate = line ? `${line} ${word}` : word
      if (line && measureLine(candidate) > width) {
        wrapped.push(line)
        line = word
      } else {
        line = candidate
      }
    }

    if (line) wrapped.push(line)
    return wrapped
  })

  const lineHeight = style.fontSize * style.lineHeight
  const contentHeight = lines.length * lineHeight
  const baselineOffset =
    metrics.ascent + (lineHeight - metrics.ascent - metrics.descent) / 2

  return {
    lines,
    lineHeight,
    baselineOffset,
    contentHeight,
    overflowsWidth: lines.some((line) => measureLine(line) > width),
    overflowsHeight: contentHeight > height,
  }
}
