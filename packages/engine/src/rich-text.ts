import type { TextStyle } from './index.ts'
import type { FontMetrics } from './text-layout.ts'

/**
 * Styled runs inside one text node. A run overrides parts of the node's base
 * typography and fill over a character range. Positions are JavaScript string
 * indices (UTF-16 code units), the same units as a textarea selection.
 * Everything here is pure: no fonts, DOM or measurement of its own.
 */

export type FontStyle = 'normal' | 'italic'

export type TextRunStyle = {
  fontFamily?: string
  fontSize?: number
  fontWeight?: number
  fontStyle?: FontStyle
  fill?: string
  underline?: boolean
  letterSpacing?: number
}

export type TextRunStyleKey = keyof TextRunStyle

export type TextRun = { start: number; end: number; style: TextRunStyle }

/** A fully resolved style for drawing or measuring one segment. */
export type ResolvedTextStyle = {
  fontFamily: string
  fontSize: number
  fontWeight: number
  fontStyle: FontStyle
  fill: string
  underline: boolean
  letterSpacing: number
  /** Multiplier, from the node's base typography. */
  lineHeight: number
}

/** `null` clears a key so the base typography shows through again. */
export type TextRunStylePatch = { [K in TextRunStyleKey]?: TextRunStyle[K] | null }

const STYLE_KEYS: readonly TextRunStyleKey[] = [
  'fontFamily',
  'fontSize',
  'fontWeight',
  'fontStyle',
  'fill',
  'underline',
  'letterSpacing',
]

// ---------------------------------------------------------------------------
// Styles

export function resolveTextStyle(
  typography: TextStyle,
  fill: string,
  run: TextRunStyle = {},
): ResolvedTextStyle {
  return {
    fontFamily: run.fontFamily ?? typography.fontFamily,
    fontSize: run.fontSize ?? typography.fontSize,
    fontWeight: run.fontWeight ?? typography.fontWeight,
    fontStyle: run.fontStyle ?? 'normal',
    fill: run.fill ?? fill,
    underline: run.underline ?? false,
    letterSpacing: run.letterSpacing ?? typography.letterSpacing,
    lineHeight: typography.lineHeight,
  }
}

/** CSS `font` shorthand, for canvas measurement and DOM or SVG styling. */
export function cssFont(
  style: Pick<
    ResolvedTextStyle,
    'fontStyle' | 'fontWeight' | 'fontSize' | 'fontFamily'
  >,
) {
  return `${style.fontStyle === 'italic' ? 'italic ' : ''}${style.fontWeight} ${style.fontSize}px ${style.fontFamily}`
}

function cleanStyle(style: TextRunStyle): TextRunStyle {
  const clean: TextRunStyle = {}
  for (const key of STYLE_KEYS) {
    const value = style[key]
    if (value !== undefined && value !== null)
      (clean as Record<string, unknown>)[key] = value
  }
  return clean
}

function sameStyle(a: TextRunStyle, b: TextRunStyle) {
  return STYLE_KEYS.every((key) => a[key] === b[key])
}

const isEmptyStyle = (style: TextRunStyle) =>
  STYLE_KEYS.every((key) => style[key] === undefined)

// ---------------------------------------------------------------------------
// Normalising and editing runs

/**
 * Returns sorted, non-overlapping, non-empty runs within the text, with equal
 * neighbours merged. Where runs overlap, later runs win for the keys they set.
 */
export function normalizeRuns(text: string, runs: readonly TextRun[] = []): TextRun[] {
  const length = text.length
  const valid = runs
    .map((run) => ({
      start: clamp(Math.round(run.start), 0, length),
      end: clamp(Math.round(run.end), 0, length),
      style: cleanStyle(run.style ?? {}),
    }))
    .filter((run) => run.end > run.start && !isEmptyStyle(run.style))
  if (valid.length === 0) return []

  const edges = [...new Set(valid.flatMap((run) => [run.start, run.end]))].sort(
    (a, b) => a - b,
  )
  const pieces: TextRun[] = []
  for (let index = 0; index < edges.length - 1; index += 1) {
    const start = edges[index]!
    const end = edges[index + 1]!
    let style: TextRunStyle = {}
    for (const run of valid) {
      if (run.start <= start && run.end >= end) style = { ...style, ...run.style }
    }
    if (!isEmptyStyle(style)) pieces.push({ start, end, style })
  }
  return mergeAdjacent(pieces)
}

function mergeAdjacent(runs: TextRun[]): TextRun[] {
  const merged: TextRun[] = []
  for (const run of runs) {
    const previous = merged.at(-1)
    if (
      previous &&
      previous.end === run.start &&
      sameStyle(previous.style, run.style)
    ) {
      previous.end = run.end
    } else {
      merged.push({ ...run, style: { ...run.style } })
    }
  }
  return merged
}

/** The run style covering the character at `index`, or `{}`. */
export function styleAt(runs: readonly TextRun[], index: number): TextRunStyle {
  return runs.find((run) => run.start <= index && index < run.end)?.style ?? {}
}

/**
 * Applies a style patch to [start, end). A `null` value clears that key; other
 * keys and other ranges keep their styles.
 */
export function applyRunStyle(
  text: string,
  runs: readonly TextRun[],
  start: number,
  end: number,
  patch: TextRunStylePatch,
): TextRun[] {
  const from = clamp(Math.min(start, end), 0, text.length)
  const to = clamp(Math.max(start, end), 0, text.length)
  const current = normalizeRuns(text, runs)
  if (from === to) return current

  const edges = [
    ...new Set([
      0,
      text.length,
      from,
      to,
      ...current.flatMap((run) => [run.start, run.end]),
    ]),
  ].sort((a, b) => a - b)
  const pieces: TextRun[] = []
  for (let index = 0; index < edges.length - 1; index += 1) {
    const pieceStart = edges[index]!
    const pieceEnd = edges[index + 1]!
    let style = styleAt(current, pieceStart)
    if (pieceStart >= from && pieceEnd <= to) {
      style = { ...style }
      for (const key of STYLE_KEYS) {
        if (!(key in patch)) continue
        const value = patch[key]
        if (value === null) delete style[key]
        else if (value !== undefined) (style as Record<string, unknown>)[key] = value
      }
    }
    if (!isEmptyStyle(style))
      pieces.push({ start: pieceStart, end: pieceEnd, style: cleanStyle(style) })
  }
  return mergeAdjacent(pieces)
}

/**
 * Replaces `deleteCount` characters at `index` with `insert`, keeping runs on
 * the characters they styled. Inserted text continues the style of the
 * character before it (at index 0, the first character's), like typing in a
 * word processor. Pass `insertStyle` to type with a pending style, for example
 * after pressing Bold with an empty selection.
 */
export function spliceRichText(
  text: string,
  runs: readonly TextRun[],
  index: number,
  deleteCount: number,
  insert = '',
  insertStyle?: TextRunStylePatch,
): { text: string; runs: TextRun[] } {
  const at = clamp(index, 0, text.length)
  const removed = clamp(deleteCount, 0, text.length - at)
  const nextText = text.slice(0, at) + insert + text.slice(at + removed)
  const added = insert.length

  const deleteMap = (position: number) =>
    position <= at ? position : position >= at + removed ? position - removed : at
  const afterDelete = normalizeRuns(text, runs)
    .map((run) => ({ ...run, start: deleteMap(run.start), end: deleteMap(run.end) }))
    .filter((run) => run.end > run.start)

  const shifted = afterDelete.map((run) => ({
    ...run,
    start:
      run.start > at || (run.start === at && at > 0) ? run.start + added : run.start,
    end: run.end >= at ? run.end + added : run.end,
  }))

  let nextRuns = normalizeRuns(nextText, shifted)
  if (insertStyle && added > 0)
    nextRuns = applyRunStyle(nextText, nextRuns, at, at + added, insertStyle)
  return { text: nextText, runs: nextRuns }
}

/**
 * The resolved value of `key` across [start, end): the value if uniform,
 * `'mixed'` if it varies. For a collapsed range, the style that typing at that
 * point would use. Drives toolbar states such as a half-bold selection.
 */
export function rangeStyleValue<K extends keyof ResolvedTextStyle>(
  text: string,
  runs: readonly TextRun[],
  typography: TextStyle,
  fill: string,
  start: number,
  end: number,
  key: K,
): ResolvedTextStyle[K] | 'mixed' {
  const normalized = normalizeRuns(text, runs)
  const from = clamp(Math.min(start, end), 0, text.length)
  const to = clamp(Math.max(start, end), 0, text.length)
  if (from === to) {
    const probe = from > 0 ? from - 1 : 0
    return resolveTextStyle(typography, fill, styleAt(normalized, probe))[key]
  }
  let value: ResolvedTextStyle[K] | undefined
  for (const segment of richTextSegments(
    text.slice(0, to),
    normalized,
    typography,
    fill,
  )) {
    if (segment.end <= from) continue
    const next = segment.style[key]
    if (value === undefined) value = next
    else if (value !== next) return 'mixed'
  }
  return value as ResolvedTextStyle[K]
}

export type RichTextSegment = {
  start: number
  end: number
  text: string
  style: ResolvedTextStyle
}

/** Splits text into consecutive segments with resolved styles, covering every character. */
export function richTextSegments(
  text: string,
  runs: readonly TextRun[],
  typography: TextStyle,
  fill: string,
): RichTextSegment[] {
  const normalized = normalizeRuns(text, runs)
  const segments: RichTextSegment[] = []
  let cursor = 0
  const push = (start: number, end: number, style: TextRunStyle) => {
    if (end > start) {
      segments.push({
        start,
        end,
        text: text.slice(start, end),
        style: resolveTextStyle(typography, fill, style),
      })
    }
  }
  for (const run of normalized) {
    push(cursor, run.start, {})
    push(run.start, run.end, run.style)
    cursor = run.end
  }
  push(cursor, text.length, {})
  return segments
}

// ---------------------------------------------------------------------------
// Layout

export type MeasureStyledText = (text: string, style: ResolvedTextStyle) => number
export type MeasureFontMetrics = (style: ResolvedTextStyle) => FontMetrics

export type RichTextLineSegment = {
  text: string
  style: ResolvedTextStyle
  /** From the left edge of the text box, alignment included. */
  x: number
  width: number
}

export type RichTextLine = {
  segments: RichTextLineSegment[]
  /** Plain text of the line, as drawn (whitespace between words collapsed when wrapping). */
  text: string
  width: number
  x: number
  /** Top of the line box, from the top of the text box. */
  top: number
  lineHeight: number
  /** Baseline, from the top of the text box. */
  baseline: number
}

export type RichTextLayout = {
  lines: RichTextLine[]
  contentHeight: number
  overflowsWidth: boolean
  overflowsHeight: boolean
}

type Piece = { text: string; style: ResolvedTextStyle }

/**
 * Wraps styled text into lines. Uses the same rules as `layoutText`: paragraphs
 * split on newlines; when wrapping, words split on whitespace and rejoin with
 * one space, and a word wider than the box breaks between characters. Each
 * line is as tall as its largest style. With no runs, the lines are identical
 * to `layoutText`.
 */
export function layoutRichText(
  text: string,
  runs: readonly TextRun[],
  box: { width: number; height: number },
  typography: TextStyle,
  fill: string,
  measure: MeasureStyledText,
  metrics: MeasureFontMetrics = (style) => ({
    ascent: style.fontSize * 0.8,
    descent: style.fontSize * 0.2,
  }),
): RichTextLayout {
  const segments = richTextSegments(text, runs, typography, fill)
  const base = resolveTextStyle(typography, fill)
  const styleOfIndex = (index: number) =>
    segments.find((segment) => segment.start <= index && index < segment.end)?.style ??
    base

  const measurePieces = (pieces: Piece[]) => {
    let width = 0
    for (const piece of mergePieces(pieces)) {
      width +=
        measure(piece.text, piece.style) +
        Array.from(piece.text).length * piece.style.letterSpacing
    }
    const last = pieces.at(-1)
    return last ? width - last.style.letterSpacing : 0
  }
  const piecesOf = (start: number, end: number): Piece[] =>
    segments
      .filter((segment) => segment.end > start && segment.start < end)
      .map((segment) => ({
        text: text.slice(Math.max(segment.start, start), Math.min(segment.end, end)),
        style: segment.style,
      }))

  const rawLines: { pieces: Piece[]; emptyStyle: ResolvedTextStyle }[] = []
  for (const paragraph of paragraphs(text)) {
    const { start, end } = paragraph
    const emptyStyle = styleOfIndex(start > 0 && start === end ? start - 1 : start)
    if (!typography.wrap || start === end) {
      rawLines.push({ pieces: piecesOf(start, end), emptyStyle })
      continue
    }
    const words = wordsOf(text, start, end)
    if (words.length === 0) {
      rawLines.push({ pieces: [], emptyStyle })
      continue
    }
    let line: Piece[] = []
    const flush = () => {
      if (line.length) rawLines.push({ pieces: line, emptyStyle })
      line = []
    }
    for (const word of words) {
      const wordPieces = piecesOf(word.start, word.end)
      if (measurePieces(wordPieces) > box.width) {
        flush()
        for (let index = word.start; index < word.end;) {
          const codePoint = text.codePointAt(index)!
          const size = codePoint > 0xffff ? 2 : 1
          const character = piecesOf(index, index + size)
          if (line.length && measurePieces([...line, ...character]) > box.width) {
            flush()
            line = character
          } else {
            line = [...line, ...character]
          }
          index += size
        }
        continue
      }
      const space: Piece[] = line.length
        ? [{ text: ' ', style: styleOfIndex(word.start - 1) }]
        : []
      const candidate = [...line, ...space, ...wordPieces]
      if (line.length && measurePieces(candidate) > box.width) {
        flush()
        line = wordPieces
      } else {
        line = candidate
      }
    }
    flush()
  }

  let top = 0
  const lines = rawLines.map(({ pieces, emptyStyle }) => {
    const merged = mergePieces(pieces)
    const styles = merged.length ? merged.map((piece) => piece.style) : [emptyStyle]
    const lineHeight = Math.max(
      ...styles.map((style) => style.fontSize * style.lineHeight),
    )
    const fontMetrics = styles.map(metrics)
    const ascent = Math.max(...fontMetrics.map((item) => item.ascent))
    const descent = Math.max(...fontMetrics.map((item) => item.descent))
    const width = measurePieces(merged)
    const x =
      typography.textAlign === 'center'
        ? (box.width - width) / 2
        : typography.textAlign === 'right'
          ? box.width - width
          : 0
    let cursor = x
    const lineSegments = merged.map((piece, index) => {
      const isLast = index === merged.length - 1
      const segmentWidth =
        measure(piece.text, piece.style) +
        Math.max(0, Array.from(piece.text).length - (isLast ? 1 : 0)) *
          piece.style.letterSpacing
      const segment = {
        text: piece.text,
        style: piece.style,
        x: cursor,
        width: segmentWidth,
      }
      cursor += segmentWidth
      return segment
    })
    const line: RichTextLine = {
      segments: lineSegments,
      text: merged.map((piece) => piece.text).join(''),
      width,
      x,
      top,
      lineHeight,
      baseline: top + ascent + (lineHeight - ascent - descent) / 2,
    }
    top += lineHeight
    return line
  })

  return {
    lines,
    contentHeight: top,
    overflowsWidth: lines.some((line) => line.width > box.width),
    overflowsHeight: top > box.height,
  }
}

function mergePieces(pieces: Piece[]): Piece[] {
  const merged: Piece[] = []
  for (const piece of pieces) {
    const previous = merged.at(-1)
    if (previous && sameResolved(previous.style, piece.style)) {
      merged[merged.length - 1] = {
        text: previous.text + piece.text,
        style: previous.style,
      }
    } else if (piece.text) {
      merged.push(piece)
    }
  }
  return merged
}

function sameResolved(a: ResolvedTextStyle, b: ResolvedTextStyle) {
  return (
    a.fontFamily === b.fontFamily &&
    a.fontSize === b.fontSize &&
    a.fontWeight === b.fontWeight &&
    a.fontStyle === b.fontStyle &&
    a.fill === b.fill &&
    a.underline === b.underline &&
    a.letterSpacing === b.letterSpacing &&
    a.lineHeight === b.lineHeight
  )
}

/** Paragraph ranges, splitting on \r\n, \r or \n like `layoutText`. */
function paragraphs(text: string): { start: number; end: number }[] {
  const ranges: { start: number; end: number }[] = []
  const breaks = /\r\n|\r|\n/g
  let start = 0
  for (const match of text.matchAll(breaks)) {
    ranges.push({ start, end: match.index })
    start = match.index + match[0].length
  }
  ranges.push({ start, end: text.length })
  return ranges
}

function wordsOf(
  text: string,
  start: number,
  end: number,
): { start: number; end: number }[] {
  const words: { start: number; end: number }[] = []
  const pattern = /\S+/g
  pattern.lastIndex = start
  for (
    let match = pattern.exec(text);
    match && match.index < end;
    match = pattern.exec(text)
  ) {
    words.push({
      start: match.index,
      end: Math.min(match.index + match[0].length, end),
    })
  }
  return words
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}
