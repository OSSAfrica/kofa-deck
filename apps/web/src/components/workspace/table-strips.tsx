'use client'

import { TABLE_LIMITS, tableColumnLabel, type TableLayout } from '@kofa/engine'
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
} from '@ui-sdk/react/menu'
import { cn } from '@/lib/utils'

export type TableStripAction =
  | { kind: 'insert-row'; index: number }
  | { kind: 'delete-row'; index: number }
  | { kind: 'insert-column'; index: number }
  | { kind: 'delete-column'; index: number }

const STRIP = 22
const GAP = 6

const itemClass =
  'flex h-8 cursor-default select-none items-center rounded-md px-2 text-[13px] outline-none data-[highlighted]:bg-[var(--surface-muted)] data-[disabled]:pointer-events-none data-[disabled]:opacity-45'

/**
 * Lettered columns above and numbered rows beside a selected table, as in
 * Pitch. Each label opens a menu to insert or delete. Sizes are divided by the
 * zoom, so the strips keep one on-screen size at any zoom.
 */
export function TableStrips({
  layout,
  zoom,
  onAction,
  onResizeStart,
  onResizeColumn,
  onResizeRow,
}: {
  layout: TableLayout
  zoom: number
  onAction: (action: TableStripAction) => void
  /** A resize drag or key press starts; the edits that follow are one undo step. */
  onResizeStart: () => void
  onResizeColumn: (index: number, width: number) => void
  onResizeRow: (index: number, height: number) => void
}) {
  const unit = 1 / Math.max(0.05, zoom)
  const strip = STRIP * unit
  const gap = GAP * unit
  const rows = layout.rows.length
  const columns = layout.columns.length
  const label =
    'flex items-center justify-center border border-[var(--border)] bg-[var(--surface)] font-semibold text-[var(--foreground-muted)] outline-none hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)] focus-visible:ring-2 focus-visible:ring-[var(--ring)] data-[state=open]:bg-[var(--surface-muted)] data-[state=open]:text-[var(--foreground)]'

  return (
    <>
      {layout.columns.map((column, index) => (
        <ResizeDivider
          key={`column-edge-${index}`}
          orientation="vertical"
          label={`Resize column ${tableColumnLabel(index)}`}
          value={column.width}
          unit={unit}
          style={{
            left: column.x + column.width - 4 * unit,
            top: -(strip + gap),
            width: 8 * unit,
            height: layout.height + strip + gap,
          }}
          onStart={onResizeStart}
          onResize={(width) => onResizeColumn(index, width)}
        />
      ))}
      {layout.rows.map((row, index) => (
        <ResizeDivider
          key={`row-edge-${index}`}
          orientation="horizontal"
          label={`Resize row ${index + 1}`}
          value={row.height}
          unit={unit}
          style={{
            left: -(strip + gap),
            top: row.y + row.height - 4 * unit,
            width: layout.width + strip + gap,
            height: 8 * unit,
          }}
          onStart={onResizeStart}
          onResize={(height) => onResizeRow(index, height)}
        />
      ))}
      {layout.columns.map((column, index) => (
        <Menu
          key={`column-${index}`}
          onAction={(value) => {
            const action = String(value)
            if (action === 'before') onAction({ kind: 'insert-column', index })
            if (action === 'after')
              onAction({ kind: 'insert-column', index: index + 1 })
            if (action === 'delete') onAction({ kind: 'delete-column', index })
          }}
        >
          <MenuTrigger
            aria-label={`Column ${tableColumnLabel(index)}`}
            onPointerDown={(event) => event.stopPropagation()}
            onDoubleClick={(event) => event.stopPropagation()}
            className={cn(label, 'absolute')}
            style={{
              left: column.x,
              top: -(strip + gap),
              width: column.width,
              height: strip,
              fontSize: 11 * unit,
              borderRadius: 4 * unit,
              borderWidth: unit,
            }}
          >
            {tableColumnLabel(index)}
          </MenuTrigger>
          <MenuContent className="kd-pop z-50 min-w-48 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-1 text-[var(--foreground)] shadow-[0_8px_30px_rgba(40,41,37,0.12)] outline-none">
            <MenuItem
              value="before"
              disabled={columns >= TABLE_LIMITS.maxColumns}
              className={itemClass}
            >
              Insert column left
            </MenuItem>
            <MenuItem
              value="after"
              disabled={columns >= TABLE_LIMITS.maxColumns}
              className={itemClass}
            >
              Insert column right
            </MenuItem>
            <MenuSeparator className="my-1 h-px bg-[var(--border)]" />
            <MenuItem
              value="delete"
              disabled={columns <= 1}
              className={cn(itemClass, 'text-[var(--accent-strong)]')}
            >
              Delete column
            </MenuItem>
          </MenuContent>
        </Menu>
      ))}
      {layout.rows.map((row, index) => (
        <Menu
          key={`row-${index}`}
          onAction={(value) => {
            const action = String(value)
            if (action === 'before') onAction({ kind: 'insert-row', index })
            if (action === 'after') onAction({ kind: 'insert-row', index: index + 1 })
            if (action === 'delete') onAction({ kind: 'delete-row', index })
          }}
        >
          <MenuTrigger
            aria-label={`Row ${index + 1}`}
            onPointerDown={(event) => event.stopPropagation()}
            onDoubleClick={(event) => event.stopPropagation()}
            className={cn(label, 'absolute')}
            style={{
              left: -(strip + gap),
              top: row.y,
              width: strip,
              height: row.height,
              fontSize: 11 * unit,
              borderRadius: 4 * unit,
              borderWidth: unit,
            }}
          >
            {index + 1}
          </MenuTrigger>
          <MenuContent className="kd-pop z-50 min-w-48 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-1 text-[var(--foreground)] shadow-[0_8px_30px_rgba(40,41,37,0.12)] outline-none">
            <MenuItem
              value="before"
              disabled={rows >= TABLE_LIMITS.maxRows}
              className={itemClass}
            >
              Insert row above
            </MenuItem>
            <MenuItem
              value="after"
              disabled={rows >= TABLE_LIMITS.maxRows}
              className={itemClass}
            >
              Insert row below
            </MenuItem>
            <MenuSeparator className="my-1 h-px bg-[var(--border)]" />
            <MenuItem
              value="delete"
              disabled={rows <= 1}
              className={cn(itemClass, 'text-[var(--accent-strong)]')}
            >
              Delete row
            </MenuItem>
          </MenuContent>
        </Menu>
      ))}
    </>
  )
}

/**
 * A draggable edge between columns or rows. Dragging (or the arrow keys)
 * sets the column's width or the row's height, in slide pixels.
 */
function ResizeDivider({
  orientation,
  label,
  value,
  unit,
  style,
  onStart,
  onResize,
}: {
  orientation: 'vertical' | 'horizontal'
  label: string
  value: number
  /** Slide pixels per screen pixel. */
  unit: number
  style: React.CSSProperties
  onStart: () => void
  onResize: (value: number) => void
}) {
  const vertical = orientation === 'vertical'
  return (
    <div
      role="separator"
      aria-orientation={orientation}
      aria-label={label}
      aria-valuenow={Math.round(value)}
      tabIndex={0}
      className={cn(
        'group absolute z-30 flex touch-none items-center justify-center outline-none',
        vertical ? 'cursor-col-resize' : 'cursor-row-resize',
      )}
      style={style}
      onDoubleClick={(event) => event.stopPropagation()}
      onPointerDown={(event) => {
        if (event.button !== 0) return
        event.stopPropagation()
        event.preventDefault()
        const target = event.currentTarget
        target.setPointerCapture(event.pointerId)
        const start = vertical ? event.clientX : event.clientY
        const from = value
        onStart()
        const move = (moveEvent: PointerEvent) => {
          const now = vertical ? moveEvent.clientX : moveEvent.clientY
          onResize(from + (now - start) * unit)
        }
        const end = () => {
          target.removeEventListener('pointermove', move)
          target.removeEventListener('pointerup', end)
          target.removeEventListener('pointercancel', end)
        }
        target.addEventListener('pointermove', move)
        target.addEventListener('pointerup', end)
        target.addEventListener('pointercancel', end)
      }}
      onKeyDown={(event) => {
        const grow = vertical ? 'ArrowRight' : 'ArrowDown'
        const shrink = vertical ? 'ArrowLeft' : 'ArrowUp'
        if (event.key !== grow && event.key !== shrink) return
        event.preventDefault()
        event.stopPropagation()
        const step = event.shiftKey ? 1 : 8
        onStart()
        onResize(value + (event.key === grow ? step : -step))
      }}
    >
      <span
        aria-hidden="true"
        className={cn(
          'rounded-full bg-[var(--accent)] opacity-0 transition-opacity duration-100 group-hover:opacity-100 group-focus-visible:opacity-100',
        )}
        style={
          vertical
            ? { width: 2 * unit, height: '100%' }
            : { height: 2 * unit, width: '100%' }
        }
      />
    </div>
  )
}
