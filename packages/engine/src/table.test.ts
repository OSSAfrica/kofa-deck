import assert from 'node:assert/strict'
import test from 'node:test'
import type { TextStyle } from './index.ts'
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
  tableColumnLabel,
  tableRowTint,
} from './table.ts'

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
  const table = setTableCell(
    createTableData(3, 2),
    1,
    0,
    'one two three four five six seven eight nine ten eleven twelve',
  )
  const layout = layoutTable(table, { width: 400, height: 300 }, measureFor)
  assert.equal(layout.rows[0]!.height, 100)
  assert.equal(layout.rows[2]!.height, 100)
  assert.ok(layout.rows[1]!.height > 100, 'the long row grows')
  assert.equal(layout.height, sum(layout.rows.map((row) => row.height)))
  const long = layout.cells.find((cell) => cell.row === 1 && cell.column === 0)!
  assert.ok(long.lines.length > 1, 'its text wraps in the cell')
  assert.ok(layout.cells.every((cell) => cell.width === 200))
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
