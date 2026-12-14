import type { TextStyle } from './index.ts'
import { layoutText, type MeasureText } from './text-layout.ts'

/**
 * Tables (ADR 0020): a grid of plain-text cells with one text style, laid out
 * here so every renderer draws the same rows. Everything is pure: renderers
 * supply the text measurer.
 */

export type TableVerticalAlign = 'top' | 'middle' | 'bottom'

export type TableTextStyle = {
  fontFamily: string
  fontSize: number
  fontWeight: number
  color: string
  textAlign: 'left' | 'center' | 'right'
  verticalAlign: TableVerticalAlign
}

export type TableBorders = { visible: boolean; color: string; width: number }

/** The table's own content and style, apart from the shared node fields. */
export type TableData = {
  /** Rows of cells; every row has one cell per column. */
  cells: string[][]
  /** One fraction per column, summing to 1. */
  columnWidths: number[]
  textStyle: TableTextStyle
  /** Cell background, or `transparent`. */
  fill: string
  /** The first row is bold and tinted. */
  header: boolean
  /** Alternate rows are tinted. */
  banded: boolean
  borders: TableBorders
  /**
   * Colour of the alternating rows (schema 11). Without it they are a light
   * tint of the text colour, lighter than the header's.
   */
  bandFill?: string
  /**
   * Minimum height of each row, in pixels (schema 11), once the user has
   * resized a row. Without it, rows share the table's height.
   */
  rowHeights?: number[]
}

/** The smallest a column or a row can be dragged to. */
export const TABLE_MIN_COLUMN_WIDTH = 24
export const TABLE_MIN_ROW_HEIGHT = 16

export const TABLE_LIMITS = {
  maxRows: 20,
  maxColumns: 12,
  maxCellLength: 2000,
  maxTotalLength: 48000,
} as const

export const tableTextLength = (table: Pick<TableData, 'cells'>) =>
  table.cells.reduce(
    (total, row) => total + row.reduce((sum, cell) => sum + cell.length, 0),
    0,
  )

/** Tints drawn over a row's fill, in the table's text colour. */
export const HEADER_TINT = 0.1
export const BAND_TINT = 0.05

export const DEFAULT_TABLE_TEXT_STYLE: TableTextStyle = {
  fontFamily:
    "'Instrument Sans Variable', system-ui, -apple-system, 'Segoe UI', sans-serif",
  fontSize: 20,
  fontWeight: 400,
  color: '#1f2128',
  textAlign: 'left',
  verticalAlign: 'top',
}

const clampCount = (value: number, max: number) =>
  Math.min(max, Math.max(1, Math.round(Number.isFinite(value) ? value : 1)))

const evenWidths = (columns: number) =>
  Array.from({ length: columns }, () => 1 / columns)

/** Rescales widths to sum to 1, falling back to even widths. */
export function normalizeColumnWidths(widths: readonly number[]): number[] {
  const total = widths.reduce((sum, width) => sum + Math.max(0, width), 0)
  if (!(total > 0) || widths.some((width) => !(width > 0)))
    return evenWidths(widths.length)
  return widths.map((width) => width / total)
}

export function createTableData(
  rows: number,
  columns: number,
  overrides: Partial<Omit<TableData, 'cells' | 'columnWidths'>> = {},
): TableData {
  const rowCount = clampCount(rows, TABLE_LIMITS.maxRows)
  const columnCount = clampCount(columns, TABLE_LIMITS.maxColumns)
  return {
    cells: Array.from({ length: rowCount }, () =>
      Array.from({ length: columnCount }, () => ''),
    ),
    columnWidths: evenWidths(columnCount),
    textStyle: { ...DEFAULT_TABLE_TEXT_STYLE },
    fill: '#ffffff',
    header: false,
    banded: false,
    borders: { visible: true, color: '#d9dbe1', width: 1 },
    ...overrides,
  }
}

export const tableRowCount = (table: Pick<TableData, 'cells'>) => table.cells.length
export const tableColumnCount = (table: Pick<TableData, 'columnWidths'>) =>
  table.columnWidths.length

export function setTableCell<T extends TableData>(
  table: T,
  row: number,
  column: number,
  text: string,
): T {
  if (!table.cells[row] || column < 0 || column >= table.columnWidths.length)
    return table
  const current = table.cells[row]![column]!
  const room = TABLE_LIMITS.maxTotalLength - (tableTextLength(table) - current.length)
  const value = text.slice(0, Math.max(0, Math.min(TABLE_LIMITS.maxCellLength, room)))
  if (current === value) return table
  return {
    ...table,
    cells: table.cells.map((cells, r) =>
      r === row ? cells.map((cell, c) => (c === column ? value : cell)) : cells,
    ),
  }
}

/** Inserts an empty row before `index` (use the row count to append). */
export function insertTableRow<T extends TableData>(table: T, index: number): T {
  if (table.cells.length >= TABLE_LIMITS.maxRows) return table
  const at = Math.min(table.cells.length, Math.max(0, index))
  const cells = [...table.cells]
  cells.splice(
    at,
    0,
    table.columnWidths.map(() => ''),
  )
  if (!table.rowHeights) return { ...table, cells }
  const rowHeights = [...table.rowHeights]
  // A new row starts as tall as its neighbour.
  rowHeights.splice(at, 0, table.rowHeights[Math.max(0, at - 1)] ?? 44)
  return { ...table, cells, rowHeights }
}

export function deleteTableRow<T extends TableData>(table: T, index: number): T {
  if (table.cells.length <= 1 || !table.cells[index]) return table
  return {
    ...table,
    cells: table.cells.filter((_, row) => row !== index),
    ...(table.rowHeights
      ? { rowHeights: table.rowHeights.filter((_, row) => row !== index) }
      : {}),
  }
}

/**
 * Sets one column's width in pixels; the table grows or shrinks by the
 * difference, and the other columns keep their widths.
 */
export function resizeTableColumn(
  columnWidths: readonly number[],
  tableWidth: number,
  index: number,
  width: number,
): { columnWidths: number[]; width: number } {
  const pixels = normalizeColumnWidths(columnWidths).map(
    (fraction) => fraction * tableWidth,
  )
  if (index < 0 || index >= pixels.length)
    return { columnWidths: [...columnWidths], width: tableWidth }
  pixels[index] = Math.max(TABLE_MIN_COLUMN_WIDTH, width)
  const total = pixels.reduce((sum, value) => sum + value, 0)
  return { columnWidths: normalizeColumnWidths(pixels), width: total }
}

/**
 * Sets one row's height in pixels. `current` is every row's drawn height,
 * which becomes the stored heights on a table's first row resize. A row never
 * draws shorter than its text.
 */
export function resizeTableRow<T extends TableData>(
  table: T,
  current: readonly number[],
  index: number,
  height: number,
): T {
  if (index < 0 || index >= table.cells.length) return table
  const rowHeights = table.cells.map(
    (_, row) => table.rowHeights?.[row] ?? current[row] ?? 44,
  )
  rowHeights[index] = Math.max(TABLE_MIN_ROW_HEIGHT, height)
  return { ...table, rowHeights }
}

/** Scales stored row heights to a new table height, as when the box is resized. */
export function scaleTableRows<T extends TableData>(
  table: T,
  from: number,
  to: number,
): T {
  if (!table.rowHeights || !(from > 0) || !(to > 0) || from === to) return table
  const factor = to / from
  return {
    ...table,
    rowHeights: table.rowHeights.map((height) =>
      Math.max(TABLE_MIN_ROW_HEIGHT, height * factor),
    ),
  }
}

/**
 * Inserts an empty column before `index`. It takes an even share of the width;
 * the other columns shrink in proportion.
 */
export function insertTableColumn<T extends TableData>(table: T, index: number): T {
  const count = table.columnWidths.length
  if (count >= TABLE_LIMITS.maxColumns) return table
  const at = Math.min(count, Math.max(0, index))
  const share = 1 / (count + 1)
  const columnWidths = table.columnWidths.map((width) => width * (1 - share))
  columnWidths.splice(at, 0, share)
  return {
    ...table,
    columnWidths: normalizeColumnWidths(columnWidths),
    cells: table.cells.map((cells) => {
      const next = [...cells]
      next.splice(at, 0, '')
      return next
    }),
  }
}

export function deleteTableColumn<T extends TableData>(table: T, index: number): T {
  const count = table.columnWidths.length
  if (count <= 1 || index < 0 || index >= count) return table
  return {
    ...table,
    columnWidths: normalizeColumnWidths(
      table.columnWidths.filter((_, c) => c !== index),
    ),
    cells: table.cells.map((cells) => cells.filter((_, c) => c !== index)),
  }
}

/** Grows or shrinks the grid at its end, keeping existing cells. */
export function resizeTableGrid<T extends TableData>(
  table: T,
  rows: number,
  columns: number,
): T {
  let next = table
  const rowCount = clampCount(rows, TABLE_LIMITS.maxRows)
  const columnCount = clampCount(columns, TABLE_LIMITS.maxColumns)
  while (next.cells.length < rowCount) next = insertTableRow(next, next.cells.length)
  while (next.cells.length > rowCount)
    next = deleteTableRow(next, next.cells.length - 1)
  while (next.columnWidths.length < columnCount)
    next = insertTableColumn(next, next.columnWidths.length)
  while (next.columnWidths.length > columnCount)
    next = deleteTableColumn(next, next.columnWidths.length - 1)
  return next
}

// ---------------------------------------------------------------------------
// Layout

export type TableCellLayout = {
  row: number
  column: number
  x: number
  y: number
  width: number
  height: number
  /** Where the first line's box starts, inside the cell. */
  textX: number
  textY: number
  textWidth: number
  lines: string[]
  lineHeight: number
  baselineOffset: number
  fontWeight: number
}

export type TableLayout = {
  width: number
  /** The drawn height: rows grow to fit their text. */
  height: number
  padding: number
  columns: { x: number; width: number }[]
  /** `fill`, when set, replaces the table fill for that row (alternating rows). */
  rows: { y: number; height: number; tint: number; fill?: string }[]
  cells: TableCellLayout[]
}

export const TABLE_LINE_HEIGHT = 1.25

/** The text style a cell is measured and drawn with. */
export function tableCellTextStyle(table: TableData, row: number): TextStyle {
  return {
    fontFamily: table.textStyle.fontFamily,
    fontSize: table.textStyle.fontSize,
    fontWeight:
      table.header && row === 0
        ? Math.max(700, table.textStyle.fontWeight)
        : table.textStyle.fontWeight,
    lineHeight: TABLE_LINE_HEIGHT,
    letterSpacing: 0,
    textAlign: table.textStyle.textAlign,
    wrap: true,
  }
}

/** Whether a row is one of the alternating (banded) rows. */
export function isBandedRow(table: TableData, row: number) {
  if (!table.banded || (table.header && row === 0)) return false
  const bodyRow = table.header ? row - 1 : row
  return bodyRow % 2 === 1
}

export function tableRowTint(table: TableData, row: number) {
  if (table.header && row === 0) return HEADER_TINT
  return isBandedRow(table, row) && !table.bandFill ? BAND_TINT : 0
}

/**
 * Splits `total` between rows. A row that needs more than an even share keeps
 * what it needs; the others share the rest evenly. When the rows need more
 * than `total` in all, each gets what it needs. Fitting the table's height to
 * the result and laying it out again gives the same rows.
 */
export function shareRowHeights(needed: readonly number[], total: number): number[] {
  const fixed = new Set<number>()
  let remaining = total
  for (;;) {
    const free = needed.length - fixed.size
    if (free === 0) break
    const share = remaining / free
    const overflowing = needed
      .map((height, index) => ({ height, index }))
      .filter(({ height, index }) => !fixed.has(index) && height > share)
    if (overflowing.length === 0) break
    for (const { height, index } of overflowing) {
      fixed.add(index)
      remaining -= height
    }
  }
  const free = needed.length - fixed.size
  const share = free > 0 ? Math.max(0, remaining) / free : 0
  return needed.map((height, index) =>
    fixed.has(index) ? height : Math.max(height, share),
  )
}

/**
 * Lays a table out in a box. Rows share the box's height, and a row grows to
 * fit its tallest cell (see `shareRowHeights`).
 */
export function layoutTable(
  table: TableData,
  box: { width: number; height: number },
  measureFor: (style: TextStyle) => MeasureText,
): TableLayout {
  const padding = Math.max(6, Math.round(table.textStyle.fontSize * 0.45))
  const widths = normalizeColumnWidths(table.columnWidths)
  let x = 0
  const columns = widths.map((fraction) => {
    const column = { x, width: box.width * fraction }
    x += column.width
    return column
  })
  const measured = table.cells.map((cells, row) => {
    const style = tableCellTextStyle(table, row)
    const measure = measureFor(style)
    return cells.map((text, column) => {
      const textWidth = Math.max(1, columns[column]!.width - padding * 2)
      return {
        style,
        layout: layoutText(text, textWidth, Number.POSITIVE_INFINITY, style, measure),
        textWidth,
      }
    })
  })

  const contentHeights = measured.map(
    (cells) =>
      Math.max(0, ...cells.map(({ layout }) => layout.contentHeight)) + padding * 2,
  )
  let y = 0
  const heights = table.rowHeights
    ? contentHeights.map((needed, row) =>
        Math.max(needed, table.rowHeights?.[row] ?? 0),
      )
    : shareRowHeights(contentHeights, box.height)
  const rows = heights.map((height, row) => {
    const entry = {
      y,
      height,
      tint: tableRowTint(table, row),
      ...(isBandedRow(table, row) && table.bandFill ? { fill: table.bandFill } : {}),
    }
    y += height
    return entry
  })

  const cells = measured.flatMap((cellsInRow, row) =>
    cellsInRow.map(({ style, layout, textWidth }, column) => {
      const { y: rowY, height } = rows[row]!
      const free = Math.max(0, height - padding * 2 - layout.contentHeight)
      const offset =
        table.textStyle.verticalAlign === 'middle'
          ? free / 2
          : table.textStyle.verticalAlign === 'bottom'
            ? free
            : 0
      return {
        row,
        column,
        x: columns[column]!.x,
        y: rowY,
        width: columns[column]!.width,
        height,
        textX: columns[column]!.x + padding,
        textY: rowY + padding + offset,
        textWidth,
        lines: layout.lines,
        lineHeight: layout.lineHeight,
        baselineOffset: layout.baselineOffset,
        fontWeight: style.fontWeight,
      }
    }),
  )

  return { width: box.width, height: y, padding, columns, rows, cells }
}

/** Column letters as in a spreadsheet: A, B, … Z, AA. */
export function tableColumnLabel(index: number) {
  let label = ''
  let value = index + 1
  while (value > 0) {
    const remainder = (value - 1) % 26
    label = String.fromCharCode(65 + remainder) + label
    value = Math.floor((value - 1) / 26)
  }
  return label
}
