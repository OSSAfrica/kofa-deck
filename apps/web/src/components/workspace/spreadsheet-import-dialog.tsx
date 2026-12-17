'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import type { ChartNode, ChartType } from '@kofa/engine'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { openActivityLog, recordActivity } from '@/lib/activity/activity-log'
import { chartDataForSheet, readSpreadsheetFile } from '@/lib/charts/spreadsheet-import'
import type {
  SpreadsheetImport,
  SpreadsheetImportSheet,
} from '@/lib/charts/spreadsheet-import'
import {
  Dialog,
  DialogBackdrop,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@ui-sdk/react/dialog'

export type SpreadsheetImportRequest = {
  file: File
  point: { x: number; y: number }
  targetChart: ChartNode | null
}

export type SpreadsheetImportResult =
  | {
      mode: 'add'
      data: NonNullable<ReturnType<typeof chartDataForSheet>>
      chartType: ChartType
      point: { x: number; y: number }
    }
  | {
      mode: 'replace'
      data: NonNullable<ReturnType<typeof chartDataForSheet>>
      targetChartId: string
    }

const CHART_TYPES: { value: ChartType; label: string }[] = [
  { value: 'column', label: 'Column' },
  { value: 'bar', label: 'Bar' },
  { value: 'line', label: 'Line' },
  { value: 'area', label: 'Area' },
  { value: 'pie', label: 'Pie' },
  { value: 'donut', label: 'Donut' },
]

export function SpreadsheetImportDialog({
  request,
  onClose,
  onApply,
}: {
  request: SpreadsheetImportRequest | null
  onClose: () => void
  onApply: (result: SpreadsheetImportResult) => void
}) {
  const [workbook, setWorkbook] = useState<SpreadsheetImport | null>(null)
  const [selectedSheetId, setSelectedSheetId] = useState<string | null>(null)
  const [readError, setReadError] = useState('')
  const [loading, setLoading] = useState(false)
  const [chartType, setChartType] = useState<ChartType>('column')
  const [mode, setMode] = useState<'add' | 'replace'>('add')
  const loggedValidation = useRef(new Set<string>())
  const importSession = useRef(0)

  useEffect(() => {
    if (!request) return
    importSession.current++
    let active = true
    setWorkbook(null)
    setSelectedSheetId(null)
    setReadError('')
    setLoading(true)
    setChartType('column')
    setMode(request.targetChart ? 'replace' : 'add')
    void readSpreadsheetFile(request.file)
      .then((result) => {
        if (!active) return
        setWorkbook(result)
        setSelectedSheetId(result.sheets[0]?.id ?? null)
      })
      .catch((error: unknown) => {
        if (!active) return
        const code =
          error && typeof error === 'object' && 'code' in error
            ? String(error.code)
            : 'CHART_IMPORT.FILE_READ_FAILED'
        const rejected = code === 'CHART_IMPORT.FILE_REJECTED'
        setReadError(
          error instanceof Error
            ? error.message
            : 'This file could not be read as a spreadsheet.',
        )
        recordActivity({
          level: rejected ? 'warning' : 'error',
          code: rejected
            ? 'CHART_IMPORT.FILE_REJECTED'
            : 'CHART_IMPORT.FILE_READ_FAILED',
          summary: rejected
            ? 'A dropped file was not a supported spreadsheet.'
            : 'The dropped spreadsheet could not be read.',
          details: 'No spreadsheet contents or file name were recorded.',
        })
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [request])

  const selectedSheet = workbook?.sheets.find((sheet) => sheet.id === selectedSheetId)
  const assessment = useMemo(
    () => assessSheet(selectedSheet, workbook?.title),
    [selectedSheet, workbook?.title],
  )

  useEffect(() => {
    if (!selectedSheet || !assessment.error) return
    const key = `${importSession.current}:${selectedSheet.id}:${assessment.error}`
    if (loggedValidation.current.has(key)) return
    loggedValidation.current.add(key)
    recordActivity({
      level: 'error',
      code: 'CHART_IMPORT.DATA_NOT_CHARTABLE',
      summary: 'The selected sheet does not fit a chart yet.',
      details: 'Validation failed in the selected sheet; its cells were not logged.',
    })
  }, [assessment.error, selectedSheet])

  const apply = () => {
    if (!assessment.data || !request) return
    if (mode === 'replace' && request.targetChart) {
      onApply({
        mode: 'replace',
        data: assessment.data,
        targetChartId: request.targetChart.id,
      })
      return
    }
    onApply({
      mode: 'add',
      data: assessment.data,
      chartType,
      point: request.point,
    })
  }

  return (
    <Dialog open={request !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogBackdrop className="kd-backdrop fixed inset-0 z-[130] bg-black/25 backdrop-blur-[2px]" />
      <DialogContent className="kd-dialog fixed left-1/2 top-1/2 z-[131] flex max-h-[min(760px,calc(100dvh-32px))] w-[min(860px,calc(100vw-32px))] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-2xl border border-border bg-surface text-foreground shadow-2xl outline-none">
        <header className="border-b border-border px-5 py-4">
          <DialogTitle className="text-base font-semibold">
            {request?.targetChart && mode === 'replace'
              ? `Replace data in “${request.targetChart.title || 'Chart'}”?`
              : 'Import spreadsheet data'}
          </DialogTitle>
          <DialogDescription className="mt-1 text-xs leading-relaxed text-foreground-muted">
            The file is read on this device. Use a header row, category labels in the
            first column, and numeric values in the remaining columns.
          </DialogDescription>
        </header>

        {request?.targetChart ? (
          <div className="flex flex-wrap items-center gap-2 border-b border-border bg-surface-muted/60 px-5 py-3">
            <p className="mr-auto text-xs text-foreground-muted">
              This file was dropped on an existing chart. Choose whether to replace its
              data or add a separate chart.
            </p>
            <Button
              type="button"
              variant={mode === 'replace' ? 'default' : 'outline'}
              size="sm"
              aria-pressed={mode === 'replace'}
              onClick={() => setMode('replace')}
            >
              Replace data
            </Button>
            <Button
              type="button"
              variant={mode === 'add' ? 'default' : 'outline'}
              size="sm"
              aria-pressed={mode === 'add'}
              onClick={() => setMode('add')}
            >
              Add new chart
            </Button>
          </div>
        ) : null}

        <div className="min-h-0 flex-1 overflow-y-auto p-5">
          {loading ? (
            <div className="grid min-h-48 place-items-center text-sm text-foreground-muted">
              Reading spreadsheet…
            </div>
          ) : readError ? (
            <div className="grid min-h-48 place-items-center">
              <div className="max-w-sm text-center">
                <p role="alert" className="text-sm font-medium text-destructive">
                  {readError}
                </p>
                <p className="mt-2 text-xs text-foreground-muted">
                  Open Activity &amp; diagnostics for a help code and details.
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="mt-3"
                  onClick={openActivityLog}
                >
                  View details
                </Button>
              </div>
            </div>
          ) : workbook ? (
            <div className="space-y-4">
              {workbook.sheets.length > 1 ? (
                <section aria-label="Workbook sheets">
                  <p className="mb-2 text-xs font-medium">Choose a sheet</p>
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {workbook.sheets.map((sheet) => (
                      <SheetButton
                        key={sheet.id}
                        sheet={sheet}
                        selected={sheet.id === selectedSheetId}
                        onClick={() => setSelectedSheetId(sheet.id)}
                      />
                    ))}
                  </div>
                </section>
              ) : null}

              <section aria-label="Spreadsheet preview" className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-medium">
                      Preview{selectedSheet ? ` · ${selectedSheet.name}` : ''}
                    </p>
                    <p className="mt-0.5 text-[10px] text-foreground-faint">
                      Showing up to 8 rows. The first row becomes chart series labels.
                    </p>
                  </div>
                  {mode === 'add' ? (
                    <label className="flex items-center gap-2 text-xs text-foreground-muted">
                      Chart type
                      <Select
                        value={chartType}
                        onValueChange={(value) => setChartType(value as ChartType)}
                      >
                        <SelectTrigger
                          aria-label="Chart type"
                          className="h-8 w-32 text-xs"
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {CHART_TYPES.map((type) => (
                            <SelectItem key={type.value} value={type.value}>
                              {type.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </label>
                  ) : null}
                </div>
                <SpreadsheetPreview rows={selectedSheet?.rows ?? []} />
              </section>

              {assessment.error ? (
                <div className="flex flex-wrap items-center gap-3 rounded-lg border border-destructive/25 bg-destructive/5 px-3 py-2.5">
                  <p role="alert" className="mr-auto text-xs text-destructive">
                    {assessment.error}
                  </p>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={openActivityLog}
                  >
                    View details
                  </Button>
                </div>
              ) : assessment.data ? (
                <p className="rounded-lg border border-border bg-surface-muted px-3 py-2.5 text-xs text-foreground-muted">
                  This sheet is ready to use as a chart with{' '}
                  {assessment.data.categories.length} categories and{' '}
                  {assessment.data.series.length} data series.
                </p>
              ) : null}
            </div>
          ) : null}
        </div>

        <footer className="flex flex-wrap items-center gap-2 border-t border-border p-3">
          <span className="mr-auto truncate px-2 text-[10px] text-foreground-faint">
            {request?.file.name}
          </span>
          <Button type="button" variant="ghost" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={loading || !assessment.data || !!readError}
            onClick={apply}
          >
            {mode === 'replace' && request?.targetChart
              ? 'Replace chart data'
              : 'Add chart to slide'}
          </Button>
        </footer>
      </DialogContent>
    </Dialog>
  )
}

function assessSheet(sheet: SpreadsheetImportSheet | undefined, title = '') {
  if (!sheet) return { data: null, error: '' }
  try {
    return { data: chartDataForSheet(sheet, title), error: '' }
  } catch (error) {
    return {
      data: null,
      error:
        error instanceof Error
          ? error.message
          : 'The selected sheet does not fit a chart yet.',
    }
  }
}

function SheetButton({
  sheet,
  selected,
  onClick,
}: {
  sheet: SpreadsheetImportSheet
  selected: boolean
  onClick: () => void
}) {
  const rowCount = sheet.rows.length > 0 ? sheet.rows.length - 1 : 0
  const columnCount = sheet.rows.reduce((count, row) => Math.max(count, row.length), 0)
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={`min-w-32 rounded-lg border px-3 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${selected ? 'border-accent bg-accent/10 text-foreground' : 'border-border bg-surface hover:bg-surface-muted'}`}
    >
      <span className="block truncate text-xs font-medium">{sheet.name}</span>
      <span className="mt-1 block text-[10px] text-foreground-faint">
        {rowCount} rows · {columnCount} columns
      </span>
    </button>
  )
}

function SpreadsheetPreview({ rows }: { rows: string[][] }) {
  const visibleRows = rows.slice(1, 9)
  const columns = Math.min(
    10,
    rows.reduce((count, row) => Math.max(count, row.length), 0),
  )
  if (visibleRows.length === 0 || columns === 0) {
    return (
      <p className="rounded-lg border border-border bg-surface-muted p-5 text-center text-xs text-foreground-muted">
        No data rows are available to preview.
      </p>
    )
  }
  return (
    <div className="max-h-64 overflow-auto rounded-lg border border-border">
      <table className="min-w-full border-collapse text-left text-xs">
        <caption className="sr-only">Spreadsheet data preview</caption>
        <thead className="sticky top-0 bg-surface-muted text-foreground-muted">
          <tr>
            <th
              scope="col"
              className="border-b border-r border-border px-2 py-2 text-center font-normal"
            >
              #
            </th>
            {Array.from({ length: columns }, (_, index) => (
              <th
                key={index}
                scope="col"
                className="min-w-28 border-b border-r border-border px-2 py-2 font-medium"
              >
                {rows[0]?.[index] || (index === 0 ? 'Categories' : `Series ${index}`)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {visibleRows.map((row, rowIndex) => (
            <tr key={rowIndex} className="border-b border-border last:border-0">
              <th
                scope="row"
                className="border-r border-border px-2 py-2 text-center font-normal text-foreground-faint"
              >
                {rowIndex + 1}
              </th>
              {Array.from({ length: columns }, (_, columnIndex) => (
                <td
                  key={columnIndex}
                  className="max-w-56 truncate border-r border-border px-2 py-2 text-foreground-muted"
                >
                  {row[columnIndex] || <span className="text-foreground-faint">—</span>}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
