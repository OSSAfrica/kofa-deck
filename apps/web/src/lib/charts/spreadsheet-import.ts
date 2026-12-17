import { unzipSync } from 'fflate'
import { parseChartSpreadsheetRows, parseDelimitedRows } from './chart-definition.ts'

const XLSX_MAX_COMPRESSED_BYTES = 12 * 1024 * 1024
const XLSX_MAX_XML_BYTES = 24 * 1024 * 1024
const XLSX_MAX_ENTRY_BYTES = 12 * 1024 * 1024
const XLSX_MAX_ENTRIES = 256
const MAX_SHEETS = 24

export type SpreadsheetImportSheet = {
  id: string
  name: string
  rows: string[][]
}

export type SpreadsheetImport = {
  title: string
  sheets: SpreadsheetImportSheet[]
}

export type SpreadsheetReadCode =
  | 'CHART_IMPORT.FILE_REJECTED'
  | 'CHART_IMPORT.FILE_READ_FAILED'

export class SpreadsheetReadError extends Error {
  readonly code: SpreadsheetReadCode

  constructor(code: SpreadsheetReadCode, message: string, options?: ErrorOptions) {
    super(message, options)
    this.name = 'SpreadsheetReadError'
    this.code = code
  }
}

export function isSpreadsheetFile(file: File) {
  const name = file.name.toLowerCase()
  return (
    /\.(csv|tsv|xlsx|xls|xlsm|ods)$/.test(name) ||
    file.type === 'text/csv' ||
    file.type === 'text/tab-separated-values' ||
    file.type === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  )
}

export async function readSpreadsheetFile(file: File): Promise<SpreadsheetImport> {
  const extension = file.name.toLowerCase().match(/\.([^.]+)$/)?.[1] ?? ''
  const title = file.name.replace(/\.(?:csv|tsv|xlsx)$/i, '') || 'Imported chart'
  try {
    if (extension === 'csv' || extension === 'tsv') {
      if (file.size > 1_000_000) {
        throw new SpreadsheetReadError(
          'CHART_IMPORT.FILE_REJECTED',
          'Spreadsheet files must be smaller than 1 MB.',
        )
      }
      const source = await file.text()
      const rows = parseDelimitedRows(source)
      return {
        title,
        sheets: [{ id: 'sheet-1', name: title, rows }],
      }
    }
    if (extension === 'xlsx') {
      return { title, sheets: await readXlsxFile(file) }
    }
    throw new SpreadsheetReadError(
      'CHART_IMPORT.FILE_REJECTED',
      'Choose a CSV, TSV, or Excel workbook (.xlsx).',
    )
  } catch (error) {
    if (error instanceof SpreadsheetReadError) throw error
    throw new SpreadsheetReadError(
      'CHART_IMPORT.FILE_READ_FAILED',
      extension === 'csv' || extension === 'tsv'
        ? error instanceof Error
          ? error.message
          : 'This file could not be read as a spreadsheet.'
        : 'This file could not be read as a spreadsheet. Try saving a fresh copy and importing it again.',
      { cause: error },
    )
  }
}

function readXlsxFile(file: File): Promise<SpreadsheetImportSheet[]> {
  return file.arrayBuffer().then((buffer) => {
    if (buffer.byteLength > XLSX_MAX_COMPRESSED_BYTES) {
      throw new SpreadsheetReadError(
        'CHART_IMPORT.FILE_REJECTED',
        'Excel workbooks must be smaller than 12 MB.',
      )
    }
    const bytes = new Uint8Array(buffer)
    let entryCount = 0
    let totalXmlBytes = 0
    const archive = unzipSync(bytes, {
      filter: (entry) => {
        entryCount++
        if (entryCount > XLSX_MAX_ENTRIES) {
          throw new Error('The workbook contains too many files.')
        }
        const size = entry.originalSize
        if (
          !Number.isSafeInteger(size) ||
          size < 0 ||
          size >= 0xffff_ffff ||
          size > XLSX_MAX_ENTRY_BYTES
        ) {
          throw new Error('The workbook contains an oversized file.')
        }
        const needed = isWorkbookXml(entry.name)
        if (needed) {
          totalXmlBytes += size
          if (totalXmlBytes > XLSX_MAX_XML_BYTES) {
            throw new Error('The workbook contains too much spreadsheet data.')
          }
        }
        return needed
      },
    })

    const workbookXml = archive['xl/workbook.xml']
    const relationsXml = archive['xl/_rels/workbook.xml.rels']
    if (!workbookXml || !relationsXml) throw new Error('The workbook index is missing.')

    const workbook = parseXml(workbookXml)
    const relations = parseXml(relationsXml)
    const targets = new Map<string, string>()
    for (const relationship of elements(relations, 'Relationship')) {
      const id = relationship.getAttribute('Id')
      const target = relationship.getAttribute('Target')
      if (id && target && relationship.getAttribute('TargetMode') !== 'External') {
        targets.set(id, normalizeWorkbookPath(target))
      }
    }

    const sharedStringsXml = archive['xl/sharedStrings.xml']
    const sharedStrings = sharedStringsXml
      ? elements(parseXml(sharedStringsXml), 'si').map((item) =>
          textElements(item, 't').join(''),
        )
      : []

    const sheetNodes = elements(workbook, 'sheet')
    if (sheetNodes.length > MAX_SHEETS) {
      throw new Error(`This workbook has more than ${MAX_SHEETS} sheets.`)
    }
    const sheets = sheetNodes.flatMap((sheet, index) => {
      const relationId =
        sheet.getAttribute('r:id') ??
        sheet.getAttributeNS(
          'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
          'id',
        )
      const target = relationId ? targets.get(relationId) : undefined
      const xml = target ? archive[target] : undefined
      if (!xml) return []
      const name = sheet.getAttribute('name')?.trim() || `Sheet ${index + 1}`
      return [
        {
          id: relationId || `sheet-${index + 1}`,
          name,
          rows: readSheetRows(parseXml(xml), sharedStrings),
        },
      ]
    })

    if (sheets.length === 0) throw new Error('The workbook has no readable sheets.')
    return sheets
  })
}

function isWorkbookXml(path: string) {
  return (
    path === 'xl/workbook.xml' ||
    path === 'xl/_rels/workbook.xml.rels' ||
    path === 'xl/sharedStrings.xml' ||
    /^xl\/worksheets\/[^/]+\.xml$/.test(path)
  )
}

function normalizeWorkbookPath(target: string) {
  const segments = target.replace(/^\//, '').split('/')
  const path = target.startsWith('/') ? segments : ['xl', ...segments]
  const normalized: string[] = []
  for (const segment of path) {
    if (!segment || segment === '.') continue
    if (segment === '..') {
      if (normalized.length === 0)
        throw new Error('The workbook has an invalid sheet path.')
      normalized.pop()
    } else {
      normalized.push(segment)
    }
  }
  const result = normalized.join('/')
  if (!result.startsWith('xl/'))
    throw new Error('The workbook has an invalid sheet path.')
  return result
}

function parseXml(bytes: Uint8Array) {
  const document = new DOMParser().parseFromString(
    new TextDecoder().decode(bytes),
    'application/xml',
  )
  if (document.getElementsByTagName('parsererror').length > 0) {
    throw new Error('The workbook contains invalid XML.')
  }
  return document
}

function elements(parent: Document | Element, localName: string) {
  return Array.from(parent.getElementsByTagName('*')).filter(
    (element) => element.localName === localName,
  )
}

function textElements(parent: Document | Element, localName: string) {
  return elements(parent, localName).map((element) => element.textContent ?? '')
}

function readSheetRows(document: Document, sharedStrings: string[]) {
  const rows: string[][] = []
  for (const rowNode of elements(document, 'row')) {
    const row: string[] = []
    let nextColumn = 0
    for (const cell of elements(rowNode, 'c')) {
      const reference = cell.getAttribute('r') ?? ''
      const column = reference ? columnIndex(reference) : nextColumn
      if (column < 0) continue
      if (column >= 9) {
        row[9] = '…'
        break
      }
      nextColumn = column + 1
      const type = cell.getAttribute('t')
      let value = ''
      if (type === 'inlineStr') {
        value = textElements(cell, 't').join('')
      } else {
        const raw = elements(cell, 'v')[0]?.textContent ?? ''
        if (type === 's') value = sharedStrings[Number(raw)] ?? ''
        else if (type === 'b') value = raw === '1' ? 'TRUE' : 'FALSE'
        else value = raw
      }
      row[column] = value
    }
    if (row.some((value) => value?.trim())) {
      rows.push(Array.from({ length: row.length }, (_, index) => row[index] ?? ''))
    }
    if (rows.length > 101) break
  }
  return rows
}

function columnIndex(reference: string) {
  const letters = reference.match(/^([A-Z]+)/i)?.[1]
  if (!letters) return -1
  let index = 0
  for (const letter of letters.toUpperCase()) {
    index = index * 26 + letter.charCodeAt(0) - 64
  }
  return index - 1
}

export function chartDataForSheet(sheet: SpreadsheetImportSheet, title: string) {
  return parseChartSpreadsheetRows(sheet.rows, title)
}
