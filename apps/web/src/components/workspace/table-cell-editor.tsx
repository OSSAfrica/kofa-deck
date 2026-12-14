'use client'

import { useEffect, useRef } from 'react'
import { tableColumnLabel, type TableLayout, type TableNode } from '@kofa/engine'

export type TableCell = { row: number; column: number }

/** The cell a point in the table's own coordinates falls in, clamped to the grid. */
export function tableCellAtPoint(layout: TableLayout, x: number, y: number): TableCell {
  const last = <T,>(items: readonly T[], before: (item: T) => boolean) =>
    items.reduce((found, item, index) => (before(item) ? index : found), 0)
  return {
    row: last(layout.rows, (item) => item.y <= y),
    column: last(layout.columns, (item) => item.x <= x),
  }
}

/**
 * Edits one table cell in place (ADR 0020), laid exactly over the cell and
 * typed in the table's font. Tab and Shift+Tab move between cells; Tab in the
 * last cell asks for a new row. Escape or leaving the cell finishes.
 */
export function TableCellEditor({
  node,
  layout,
  cell,
  onChange,
  onMove,
  onAddRow,
  onClose,
}: {
  node: TableNode
  layout: TableLayout
  cell: TableCell
  onChange: (text: string) => void
  onMove: (cell: TableCell) => void
  onAddRow: () => void
  onClose: () => void
}) {
  const ref = useRef<HTMLTextAreaElement>(null)
  const box = layout.cells.find(
    (item) => item.row === cell.row && item.column === cell.column,
  )

  useEffect(() => {
    const field = ref.current
    if (!field) return
    field.focus({ preventScroll: true })
    const end = field.value.length
    field.setSelectionRange(end, end)
  }, [cell.row, cell.column])

  if (!box) return null
  const rows = layout.rows.length
  const columns = layout.columns.length

  return (
    <textarea
      ref={ref}
      aria-label={`Edit cell ${tableColumnLabel(cell.column)}${cell.row + 1} of ${node.name}`}
      value={node.cells[cell.row]?.[cell.column] ?? ''}
      spellCheck
      className="absolute z-20 resize-none overflow-hidden border-0 bg-transparent p-0 outline outline-2 -outline-offset-1 outline-[var(--accent)]"
      style={{
        left: box.x,
        top: box.y,
        width: box.width,
        height: box.height,
        padding: layout.padding,
        paddingTop: box.textY - box.y,
        fontFamily: node.textStyle.fontFamily,
        fontSize: node.textStyle.fontSize,
        fontWeight: box.fontWeight,
        lineHeight: `${box.lineHeight}px`,
        color: node.textStyle.color,
        textAlign: node.textStyle.textAlign,
        caretColor: 'var(--accent)',
      }}
      onPointerDown={(event) => event.stopPropagation()}
      onDoubleClick={(event) => event.stopPropagation()}
      onContextMenu={(event) => event.stopPropagation()}
      onChange={(event) => onChange(event.currentTarget.value)}
      onBlur={onClose}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.preventDefault()
          event.stopPropagation()
          onClose()
          return
        }
        if (event.key !== 'Tab') return
        event.preventDefault()
        event.stopPropagation()
        const index = cell.row * columns + cell.column + (event.shiftKey ? -1 : 1)
        if (index < 0) return
        if (index >= rows * columns) {
          onAddRow()
          onMove({ row: rows, column: 0 })
          return
        }
        onMove({ row: Math.floor(index / columns), column: index % columns })
      }}
    />
  )
}
