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
}: {
  layout: TableLayout
  zoom: number
  onAction: (action: TableStripAction) => void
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
          <MenuContent className="z-50 min-w-48 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-1 text-[var(--foreground)] shadow-[0_8px_30px_rgba(40,41,37,0.12)] outline-none">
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
          <MenuContent className="z-50 min-w-48 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-1 text-[var(--foreground)] shadow-[0_8px_30px_rgba(40,41,37,0.12)] outline-none">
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
