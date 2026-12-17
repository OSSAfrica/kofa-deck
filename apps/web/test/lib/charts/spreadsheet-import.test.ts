import assert from 'node:assert/strict'
import test from 'node:test'
import { Window } from 'happy-dom'
import { strToU8, zipSync } from 'fflate'
import {
  chartDataForSheet,
  readSpreadsheetFile,
} from '../../../src/lib/charts/spreadsheet-import.ts'

const window = new Window()
const previousDOMParser = globalThis.DOMParser
Object.defineProperty(globalThis, 'DOMParser', {
  configurable: true,
  value: window.DOMParser,
})

function csvFile(name: string, source: string) {
  return {
    name,
    size: new TextEncoder().encode(source).byteLength,
    text: async () => source,
  } as File
}

function xlsxFile(name: string, files: Record<string, string>) {
  const archive = zipSync(
    Object.fromEntries(
      Object.entries(files).map(([path, content]) => [path, strToU8(content)]),
    ),
  )
  return {
    name,
    size: archive.byteLength,
    arrayBuffer: async () =>
      archive.buffer.slice(archive.byteOffset, archive.byteOffset + archive.byteLength),
  } as File
}

test('reads CSV rows and converts numeric columns to editable chart data', async () => {
  const workbook = await readSpreadsheetFile(
    csvFile('quarterly.csv', 'Quarter,Revenue\nQ1,10\nQ2,20'),
  )

  assert.equal(workbook.sheets.length, 1)
  assert.deepEqual(chartDataForSheet(workbook.sheets[0]!, workbook.title), {
    title: 'quarterly',
    categories: ['Q1', 'Q2'],
    series: [{ id: 'series-1', name: 'Revenue', color: '#6a50ff', values: [10, 20] }],
  })
})

test('detects tab-separated files and preserves quoted delimiters', async () => {
  const workbook = await readSpreadsheetFile(
    csvFile('regions.tsv', 'Region\t"First\tsecond"\n"North, East"\t12'),
  )

  assert.deepEqual(workbook.sheets[0]?.rows, [
    ['Region', 'First\tsecond'],
    ['North, East', '12'],
  ])
})

test('reads XLSX workbook sheet names, relationships, and cell values', async () => {
  const workbook = await readSpreadsheetFile(
    xlsxFile('sales.xlsx', {
      'xl/workbook.xml':
        '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Annual" sheetId="1" r:id="rId1"/><sheet name="Forecast" sheetId="2" r:id="rId2"/></sheets></workbook>',
      'xl/_rels/workbook.xml.rels':
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Target="worksheets/sheet2.xml"/></Relationships>',
      'xl/worksheets/sheet1.xml':
        '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>Month</t></is></c><c r="B1" t="inlineStr"><is><t>Sales</t></is></c></row><row r="2"><c r="A2" t="inlineStr"><is><t>Jan</t></is></c><c r="B2"><v>42</v></c></row></sheetData></worksheet>',
      'xl/worksheets/sheet2.xml':
        '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>Scenario</t></is></c><c r="B1" t="inlineStr"><is><t>Value</t></is></c></row><row r="2"><c r="A2" t="inlineStr"><is><t>Base</t></is></c><c r="B2"><v>50</v></c></row></sheetData></worksheet>',
    }),
  )

  assert.deepEqual(
    workbook.sheets.map((sheet) => sheet.name),
    ['Annual', 'Forecast'],
  )
  assert.deepEqual(chartDataForSheet(workbook.sheets[0]!, workbook.title), {
    title: 'sales',
    categories: ['Jan'],
    series: [{ id: 'series-1', name: 'Sales', color: '#6a50ff', values: [42] }],
  })
})

test('rejects unsupported spreadsheet formats with a stable help code', async () => {
  await assert.rejects(
    readSpreadsheetFile(csvFile('legacy.xls', 'not an xlsx archive')),
    (error: unknown) => {
      assert.equal((error as { code?: string }).code, 'CHART_IMPORT.FILE_REJECTED')
      return true
    },
  )
})

test.after(() => {
  if (previousDOMParser)
    Object.defineProperty(globalThis, 'DOMParser', {
      configurable: true,
      value: previousDOMParser,
    })
  else Reflect.deleteProperty(globalThis, 'DOMParser')
  window.happyDOM.abort()
})
