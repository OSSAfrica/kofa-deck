import assert from 'node:assert/strict'
import test from 'node:test'
import type { TextStyle } from '../src/index.ts'
import {
  TABLE_LIMITS,
  createTableData,
  deleteTableColumn,
  deleteTableRow,
  insertTableColumn,
  insertTableRow,
  layoutTable,
  resizeTableGrid,
  setTableCell,
  shareRowHeights,
  resizeTableColumn,
  resizeTableRow,
  scaleTableRows,
  tableColumnLabel,
  tableRowTint,
  tableTextLength,
} from '../src/table.ts'

/** Every character is half the font size wide; bold text is wider. */
const measureFor = (style: TextStyle) => (text: string) =>
  Array.from(text).length * style.fontSize * (style.fontWeight >= 700 ? 0.6 : 0.5)

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0)

test('a new table is empty, evenly split and within the limits', () => {
  const table = createTableData(2, 4)
  assert.deepEqual(table.cells, [
    ['', '', '', ''],
    ['', '', '', ''],
  ])
  assert.deepEqual(table.columnWidths, [0.25, 0.25, 0.25, 0.25])
  const huge = createTableData(99, 99)
  assert.equal(huge.cells.length, TABLE_LIMITS.maxRows)
  assert.equal(huge.columnWidths.length, TABLE_LIMITS.maxColumns)
  assert.equal(createTableData(0, -3).cells.length, 1)
})

test('rows and columns insert and delete without losing other cells', () => {
  let table = setTableCell(createTableData(2, 2), 0, 1, 'B1')
  table = insertTableRow(table, 0)
  assert.deepEqual(table.cells, [
    ['', ''],
    ['', 'B1'],
    ['', ''],
  ])
  table = insertTableColumn(table, 1)
  assert.deepEqual(table.cells[1], ['', '', 'B1'])
  assert.ok(Math.abs(sum(table.columnWidths) - 1) < 1e-9)
  assert.ok(table.columnWidths.every((width) => Math.abs(width - 1 / 3) < 1e-9))
  table = deleteTableColumn(deleteTableRow(table, 0), 0)
  assert.deepEqual(table.cells, [
    ['', 'B1'],
    ['', ''],
  ])
  assert.ok(table.columnWidths.every((width) => Math.abs(width - 0.5) < 1e-9))
})

test('the last row and column cannot be deleted', () => {
  const single = createTableData(1, 1)
  assert.equal(deleteTableRow(single, 0), single)
  assert.equal(deleteTableColumn(single, 0), single)
})

test('resizing the grid keeps existing cells and clamps to the limits', () => {
  const table = setTableCell(createTableData(2, 2), 1, 1, 'kept')
  const grown = resizeTableGrid(table, 4, 3)
  assert.equal(grown.cells.length, 4)
  assert.equal(grown.cells[1]![1], 'kept')
  const shrunk = resizeTableGrid(grown, 2, 2)
  assert.deepEqual(shrunk.cells, table.cells)
  assert.equal(resizeTableGrid(table, 50, 50).cells.length, TABLE_LIMITS.maxRows)
})

test('cell text is capped', () => {
  const table = setTableCell(createTableData(1, 1), 0, 0, 'x'.repeat(5000))
  assert.equal(table.cells[0]![0]!.length, TABLE_LIMITS.maxCellLength)
})

test('rows share the height, and a row grows to fit its text', () => {
  const short = layoutTable(
    createTableData(3, 2),
    { width: 400, height: 300 },
    measureFor,
  )
  assert.deepEqual(
    short.rows.map((row) => row.height),
    [100, 100, 100],
  )
  const table = setTableCell(
    createTableData(3, 2),
    1,
    0,
    'one two three four five six seven eight nine ten eleven twelve',
  )
  const layout = layoutTable(table, { width: 400, height: 300 }, measureFor)
  const [first, long, last] = layout.rows.map((row) => row.height)
  assert.ok(long! > 100, 'the long row grows')
  assert.equal(first, last, 'the others share what is left')
  assert.ok(
    Math.abs(layout.height - 300) < 1e-9,
    'the table keeps its height while text fits',
  )
  const cell = layout.cells.find((item) => item.row === 1 && item.column === 0)!
  assert.ok(cell.lines.length > 1, 'its text wraps in the cell')
  assert.ok(layout.cells.every((item) => item.width === 200))
})

test('a table grows when its text needs more than its height, and refitting is stable', () => {
  const text = 'one two three four five six seven eight nine ten eleven twelve'
  let table = createTableData(2, 2)
  for (let row = 0; row < 2; row += 1) table = setTableCell(table, row, 0, text)
  const first = layoutTable(table, { width: 400, height: 60 }, measureFor)
  assert.ok(first.height > 60)
  const again = layoutTable(table, { width: 400, height: first.height }, measureFor)
  assert.equal(again.height, first.height)
  assert.deepEqual(
    again.rows.map((row) => row.height),
    first.rows.map((row) => row.height),
  )
})

test('row sharing gives overflowing rows what they need', () => {
  assert.deepEqual(shareRowHeights([10, 10, 10], 90), [30, 30, 30])
  assert.deepEqual(shareRowHeights([10, 70, 10], 90), [10, 70, 10])
  assert.deepEqual(shareRowHeights([10, 50, 10], 90), [20, 50, 20])
  assert.deepEqual(shareRowHeights([60, 60], 90), [60, 60])
})

test('vertical alignment moves text within the row', () => {
  const at = (verticalAlign: 'top' | 'middle' | 'bottom') => {
    const table = setTableCell(
      createTableData(1, 1, {
        textStyle: { ...createTableData(1, 1).textStyle, verticalAlign },
      }),
      0,
      0,
      'hi',
    )
    return layoutTable(table, { width: 200, height: 200 }, measureFor).cells[0]!.textY
  }
  assert.ok(at('top') < at('middle'))
  assert.ok(at('middle') < at('bottom'))
})

test('a header row is bold and tinted; banded rows alternate', () => {
  const table = { ...createTableData(4, 1), header: true, banded: true }
  const layout = layoutTable(table, { width: 200, height: 400 }, measureFor)
  assert.equal(layout.cells[0]!.fontWeight, 700)
  assert.equal(layout.cells[1]!.fontWeight, 400)
  assert.deepEqual(
    [0, 1, 2, 3].map((row) => tableRowTint(table, row)),
    [0.1, 0, 0.05, 0],
  )
})

test('columns are lettered like a spreadsheet', () => {
  assert.deepEqual([0, 1, 25, 26, 27].map(tableColumnLabel), [
    'A',
    'B',
    'Z',
    'AA',
    'AB',
  ])
})

test("the whole table's text is capped too", () => {
  let table = createTableData(TABLE_LIMITS.maxRows, TABLE_LIMITS.maxColumns)
  for (let row = 0; row < TABLE_LIMITS.maxRows; row += 1)
    for (let column = 0; column < TABLE_LIMITS.maxColumns; column += 1)
      table = setTableCell(table, row, column, 'x'.repeat(TABLE_LIMITS.maxCellLength))
  assert.equal(tableTextLength(table), TABLE_LIMITS.maxTotalLength)
})

test("a dragged column changes its width and the table's, not the others", () => {
  const { columnWidths, width } = resizeTableColumn([0.25, 0.25, 0.5], 400, 0, 200)
  assert.equal(width, 500)
  const pixels = columnWidths.map((fraction) => Math.round(fraction * width))
  assert.deepEqual(pixels, [200, 100, 200])
  assert.equal(resizeTableColumn([0.5, 0.5], 400, 1, 2).width, 200 + 24)
})

test('a dragged row keeps its height; the others keep theirs', () => {
  const table = createTableData(3, 2)
  const resized = resizeTableRow(table, [60, 60, 60], 1, 90)
  assert.deepEqual(resized.rowHeights, [60, 90, 60])
  const layout = layoutTable(resized, { width: 400, height: 180 }, measureFor)
  assert.deepEqual(
    layout.rows.map((row) => row.height),
    [60, 90, 60],
  )
  assert.equal(layout.height, 210)
  const inserted = insertTableRow(resized, 2)
  assert.deepEqual(inserted.rowHeights, [60, 90, 90, 60])
  assert.deepEqual(deleteTableRow(inserted, 0).rowHeights, [90, 90, 60])
  assert.deepEqual(scaleTableRows(resized, 210, 420).rowHeights, [120, 180, 120])
})

test('a row never draws shorter than its text', () => {
  const table = setTableCell(
    createTableData(1, 1),
    0,
    0,
    'one two three four five six seven',
  )
  const tiny = resizeTableRow(table, [40], 0, 1)
  const layout = layoutTable(tiny, { width: 100, height: 40 }, measureFor)
  assert.ok(layout.rows[0]!.height > 16)
})

test('alternating rows use their own colour, or a tint lighter than the header', () => {
  const table = { ...createTableData(5, 1), header: true, banded: true }
  const tinted = layoutTable(table, { width: 100, height: 250 }, measureFor)
  assert.deepEqual(
    tinted.rows.map((row) => row.tint),
    [0.1, 0, 0.05, 0, 0.05],
  )
  const coloured = layoutTable(
    { ...table, bandFill: '#eef4ff' },
    { width: 100, height: 250 },
    measureFor,
  )
  assert.deepEqual(
    coloured.rows.map((row) => row.fill ?? null),
    [null, null, '#eef4ff', null, '#eef4ff'],
  )
  assert.equal(coloured.rows[2]!.tint, 0)
})
