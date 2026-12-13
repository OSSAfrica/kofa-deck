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
  /** The list marker, on the first line of a list paragraph only (ADR 0011). */
  marker?: RichTextMarker
}

export type RichTextMarker = {
  /** The bullet or number as drawn, e.g. "•" or "2.". */
  text: string
  style: ResolvedTextStyle
  /** From the left edge of the text box. */
  x: number
  width: number
}

export type RichTextLayoutOptions = {
  /** Paragraph styles (lists). Without them the layout is unchanged. */
  paragraphs?: readonly ParagraphRun[]
}

/** A list level's indent, in ems of the paragraph's first character. */
export const LIST_INDENT_EM = 1.5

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
  options: RichTextLayoutOptions = {},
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

  type RawLine = {
    pieces: Piece[]
    emptyStyle: ResolvedTextStyle
    /** Left edge of the text area for this line (list indent). */
    offset: number
    available: number
    marker?: { text: string; style: ResolvedTextStyle; indent: number }
  }
  const markers = options.paragraphs?.length
    ? listMarkers(text, options.paragraphs)
    : []
  const rawLines: RawLine[] = []
  paragraphs(text).forEach((paragraph, paragraphIndex) => {
    const { start, end } = paragraph
    const emptyStyle = styleOfIndex(start > 0 && start === end ? start - 1 : start)
    const listMarker = markers[paragraphIndex]
    const indent = listMarker ? emptyStyle.fontSize * LIST_INDENT_EM : 0
    const offset = listMarker ? (listMarker.level + 1) * indent : 0
    const available = Math.max(0, box.width - offset)
    let marker: RawLine['marker'] = listMarker
      ? { text: listMarker.label, style: { ...emptyStyle, underline: false }, indent }
      : undefined
    const pushLine = (pieces: Piece[]) => {
      rawLines.push({ pieces, emptyStyle, offset, available, marker })
      marker = undefined
    }
    if (!typography.wrap || start === end) {
      pushLine(piecesOf(start, end))
      return
    }
    const words = wordsOf(text, start, end)
    if (words.length === 0) {
      pushLine([])
      return
    }
    let line: Piece[] = []
    const flush = () => {
      if (line.length) pushLine(line)
      line = []
    }
    for (const word of words) {
      const wordPieces = piecesOf(word.start, word.end)
      if (measurePieces(wordPieces) > available) {
        flush()
        for (let index = word.start; index < word.end;) {
          const codePoint = text.codePointAt(index)!
          const size = codePoint > 0xffff ? 2 : 1
          const character = piecesOf(index, index + size)
          if (line.length && measurePieces([...line, ...character]) > available) {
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
      if (line.length && measurePieces(candidate) > available) {
        flush()
        line = wordPieces
      } else {
        line = candidate
      }
    }
    flush()
  })

  let top = 0
  let overflows = false
  const lines = rawLines.map(({ pieces, emptyStyle, offset, available, marker }) => {
    const merged = mergePieces(pieces)
    const styles = [
      ...(merged.length ? merged.map((piece) => piece.style) : [emptyStyle]),
      ...(marker ? [marker.style] : []),
    ]
    const lineHeight = Math.max(
      ...styles.map((style) => style.fontSize * style.lineHeight),
    )
    const fontMetrics = styles.map(metrics)
    const ascent = Math.max(...fontMetrics.map((item) => item.ascent))
    const descent = Math.max(...fontMetrics.map((item) => item.descent))
    const width = measurePieces(merged)
    const x =
      offset +
      (typography.textAlign === 'center'
        ? (available - width) / 2
        : typography.textAlign === 'right'
          ? available - width
          : 0)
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
    if (marker) {
      // The marker hangs one indent before the text, so wrapped lines align
      // under the text and not under the marker.
      line.marker = {
        text: marker.text,
        style: marker.style,
        x: x - marker.indent,
        width: measurePieces([{ text: marker.text, style: marker.style }]),
      }
    }
    top += lineHeight
    overflows ||= width > available
    return line
  })

  return {
    lines,
    contentHeight: top,
    overflowsWidth: overflows,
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

// ---------------------------------------------------------------------------
// Lists: paragraph styles (ADR 0011)

export type ListKind = 'bullet' | 'number'
export type ParagraphStyle = { list?: ListKind; level?: number }
/** A paragraph style over whole paragraphs, in string indices like `TextRun`. */
export type ParagraphRun = { start: number; end: number; style: ParagraphStyle }
export type ParagraphStylePatch = {
  [K in keyof ParagraphStyle]?: ParagraphStyle[K] | null
}

export const MAX_LIST_LEVEL = 4
const BULLETS = ['•', '–', '◦', '▪', '‣'] as const

const clampLevel = (level: number | undefined) =>
  Math.min(MAX_LIST_LEVEL, Math.max(0, Math.round(level ?? 0)))

function cleanParagraphStyle(style: ParagraphStyle | undefined): ParagraphStyle {
  if (!style?.list) return {}
  const level = clampLevel(style.level)
  return level === 0 ? { list: style.list } : { list: style.list, level }
}

const sameParagraphStyle = (a: ParagraphStyle, b: ParagraphStyle) =>
  a.list === b.list && (a.level ?? 0) === (b.level ?? 0)

/** The style of each paragraph of `text`, in order. A run applies to the paragraphs it fully covers. */
export function paragraphStyles(
  text: string,
  runs: readonly ParagraphRun[] = [],
): ParagraphStyle[] {
  return paragraphs(text).map((paragraph) => {
    let style: ParagraphStyle = {}
    for (const run of runs) {
      if (run.start <= paragraph.start && paragraph.end <= run.end) {
        style = cleanParagraphStyle(run.style)
      }
    }
    return style
  })
}

/** Builds canonical runs from one style per paragraph: equal neighbours merged, plain paragraphs omitted. */
function runsFromParagraphStyles(
  text: string,
  styles: readonly ParagraphStyle[],
): ParagraphRun[] {
  const spans = paragraphs(text)
  const runs: ParagraphRun[] = []
  spans.forEach((span, index) => {
    const style = cleanParagraphStyle(styles[index])
    if (!style.list) return
    const previous = runs.at(-1)
    const previousIndex = previous
      ? spans.findIndex((item) => item.end === previous.end)
      : -1
    if (
      previous &&
      previousIndex === index - 1 &&
      sameParagraphStyle(previous.style, style)
    ) {
      previous.end = span.end
    } else {
      runs.push({ start: span.start, end: span.end, style })
    }
  })
  return runs
}

/** Canonical paragraph runs: snapped to whole paragraphs, merged, plain paragraphs dropped. */
export function normalizeParagraphs(
  text: string,
  runs: readonly ParagraphRun[] = [],
): ParagraphRun[] {
  return runsFromParagraphStyles(text, paragraphStyles(text, runs))
}

/** Paragraph indexes touched by [start, end] (a collapsed range touches its caret's paragraph). */
function paragraphsInRange(text: string, start: number, end: number): number[] {
  const from = Math.min(start, end)
  const to = Math.max(start, end)
  return paragraphs(text).flatMap((paragraph, index) =>
    paragraph.start <= to && from <= paragraph.end ? [index] : [],
  )
}

/** Sets or clears (`null`) list style on every paragraph the range touches. */
export function applyParagraphStyle(
  text: string,
  runs: readonly ParagraphRun[],
  start: number,
  end: number,
  patch: ParagraphStylePatch,
): ParagraphRun[] {
  const styles = paragraphStyles(text, runs)
  for (const index of paragraphsInRange(text, start, end)) {
    const next: ParagraphStyle = { ...styles[index] }
    for (const key of ['list', 'level'] as const) {
      if (!(key in patch)) continue
      const value = patch[key]
      if (value === null) delete next[key]
      else if (value !== undefined) (next as Record<string, unknown>)[key] = value
    }
    styles[index] = next
  }
  return runsFromParagraphStyles(text, styles)
}

/** Tab / Shift+Tab: moves list paragraphs in the range one level deeper (+1) or shallower (-1). */
export function indentParagraphs(
  text: string,
  runs: readonly ParagraphRun[],
  start: number,
  end: number,
  delta: 1 | -1,
): ParagraphRun[] {
  const styles = paragraphStyles(text, runs)
  for (const index of paragraphsInRange(text, start, end)) {
    const style = styles[index]!
    if (style.list)
      styles[index] = { ...style, level: clampLevel((style.level ?? 0) + delta) }
  }
  return runsFromParagraphStyles(text, styles)
}

/**
 * Keeps paragraph styles in step with a text edit (the same arguments as
 * `spliceRichText`). Paragraphs before and after the edit keep their styles.
 * New paragraphs created by inserted line breaks continue the style of the
 * paragraph where typing happened (Enter continues a list), and deleting a
 * paragraph break keeps the first paragraph's style.
 */
export function spliceParagraphs(
  text: string,
  runs: readonly ParagraphRun[],
  index: number,
  deleteCount: number,
  insert = '',
): ParagraphRun[] {
  const at = clamp(index, 0, text.length)
  const removed = clamp(deleteCount, 0, text.length - at)
  const nextText = text.slice(0, at) + insert + text.slice(at + removed)
  const oldSpans = paragraphs(text)
  const oldStyles = paragraphStyles(text, runs)
  const first = oldSpans.findIndex((span) => at <= span.end)
  const last = oldSpans.findIndex((span) => at + removed <= span.end)
  const before = oldStyles.slice(0, first)
  const after = oldStyles.slice(last + 1)
  const breaksInserted = paragraphs(insert).length - 1
  const middle = Array.from({ length: breaksInserted + 1 }, () => ({
    ...oldStyles[first],
  }))
  return runsFromParagraphStyles(nextText, [...before, ...middle, ...after])
}

/**
 * Enter at `index`. In an empty list item it steps the item out one level,
 * or ends the list at level 0, instead of adding another empty bullet; that
 * is reported with `handled: true` and the text unchanged. Otherwise it
 * inserts a line break, and the new paragraph continues the list.
 */
export function insertParagraphBreak(
  text: string,
  runs: readonly TextRun[],
  paragraphRuns: readonly ParagraphRun[],
  index: number,
): { text: string; runs: TextRun[]; paragraphs: ParagraphRun[]; handled: boolean } {
  const spans = paragraphs(text)
  const styles = paragraphStyles(text, paragraphRuns)
  const current = spans.findIndex((span) => span.start <= index && index <= span.end)
  const style = styles[current]
  const span = spans[current]
  if (style?.list && span && span.start === span.end) {
    styles[current] =
      (style.level ?? 0) > 0 ? { ...style, level: (style.level ?? 0) - 1 } : {}
    return {
      text,
      runs: normalizeRuns(text, runs),
      paragraphs: runsFromParagraphStyles(text, styles),
      handled: true,
    }
  }
  const next = spliceRichText(text, runs, index, 0, '\n')
  return {
    ...next,
    paragraphs: spliceParagraphs(text, paragraphRuns, index, 0, '\n'),
    handled: false,
  }
}

export type ListMarker = { label: string; kind: ListKind; level: number }

const toLetters = (n: number) => {
  let s = ''
  for (let value = n; value > 0; value = Math.floor((value - 1) / 26)) {
    s = String.fromCharCode(97 + ((value - 1) % 26)) + s
  }
  return s
}

const toRoman = (n: number) => {
  const table: [number, string][] = [
    [1000, 'm'],
    [900, 'cm'],
    [500, 'd'],
    [400, 'cd'],
    [100, 'c'],
    [90, 'xc'],
    [50, 'l'],
    [40, 'xl'],
    [10, 'x'],
    [9, 'ix'],
    [5, 'v'],
    [4, 'iv'],
    [1, 'i'],
  ]
  let out = ''
  let value = n
  for (const [size, glyph] of table) {
    while (value >= size) {
      out += glyph
      value -= size
    }
  }
  return out
}

function numberLabel(n: number, level: number) {
  const format = level % 3
  return `${format === 0 ? n : format === 1 ? toLetters(n) : toRoman(n)}.`
}

/**
 * The marker for every paragraph (null for plain ones). Numbering is derived:
 * consecutive numbered paragraphs at a level count 1, 2, 3; a deeper level
 * nests and restarts; a plain paragraph ends every sequence; a bullet at a
 * level ends the numbering at that level and deeper.
 */
export function listMarkers(
  text: string,
  runs: readonly ParagraphRun[] = [],
): (ListMarker | null)[] {
  const counters: number[] = []
  return paragraphStyles(text, runs).map((style) => {
    if (!style.list) {
      counters.length = 0
      return null
    }
    const level = clampLevel(style.level)
    // Dropping deeper counters restarts their numbering next time.
    counters.length = Math.min(counters.length, level + 1)
    if (style.list === 'bullet') {
      counters[level] = 0
      return { label: BULLETS[level]!, kind: 'bullet', level }
    }
    counters[level] = (counters[level] ?? 0) + 1
    return { label: numberLabel(counters[level]!, level), kind: 'number', level }
  })
}
