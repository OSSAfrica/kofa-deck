'use client'

import { Button } from '@/components/ui/button'
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from '@ui-sdk/react/popover'
import { Grid2 } from 'reicon-react'
import { useRef, useState, type KeyboardEvent } from 'react'
import { cn } from '@/lib/utils'

const COLUMNS = 8
const ROWS = 6

/**
 * The Table tool (ADR 0020): hover or arrow over a grid to choose a size, as
 * in Pitch, and click or press Enter to insert an empty table.
 */
export function TablePicker({
  onSelect,
}: {
  onSelect: (size: { rows: number; columns: number }) => void
}) {
  const [open, setOpen] = useState(false)
  const [size, setSize] = useState({ rows: 2, columns: 4 })
  const grid = useRef<HTMLDivElement>(null)

  const label = (columns: number, rows: number) => `Insert ${columns} × ${rows} table`
  const focusCell = (columns: number, rows: number) =>
    grid.current
      ?.querySelector<HTMLButtonElement>(`[data-size="${columns}x${rows}"]`)
      ?.focus()

  const choose = (columns: number, rows: number) => {
    onSelect({ rows, columns })
    setOpen(false)
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const moves: Record<string, [number, number]> = {
      ArrowRight: [1, 0],
      ArrowLeft: [-1, 0],
      ArrowDown: [0, 1],
      ArrowUp: [0, -1],
    }
    const move = moves[event.key]
    if (!move) return
    event.preventDefault()
    const columns = Math.min(COLUMNS, Math.max(1, size.columns + move[0]))
    const rows = Math.min(ROWS, Math.max(1, size.rows + move[1]))
    setSize({ rows, columns })
    focusCell(columns, rows)
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            variant="ghost"
            size="sm"
            className="font-medium text-[var(--foreground-muted)] hover:text-[var(--foreground)]"
          />
        }
      >
        <Grid2 size={16} weight="Outline" />
        Table
      </PopoverTrigger>
      <PopoverContent
        side="bottom"
        align="center"
        sideOffset={8}
        initialFocus="[data-current]"
        className="kd-pop z-50 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3 text-[var(--foreground)] shadow-xl"
      >
        <PopoverTitle className="sr-only">Insert a table</PopoverTitle>
        <div
          ref={grid}
          role="group"
          aria-label="Table size"
          className="grid gap-1.5"
          style={{ gridTemplateColumns: `repeat(${COLUMNS}, 1.75rem)` }}
          onKeyDown={onKeyDown}
        >
          {Array.from({ length: ROWS }, (_, rowIndex) =>
            Array.from({ length: COLUMNS }, (_, columnIndex) => {
              const columns = columnIndex + 1
              const rows = rowIndex + 1
              const active = columns <= size.columns && rows <= size.rows
              const current = columns === size.columns && rows === size.rows
              return (
                <button
                  key={`${columns}x${rows}`}
                  type="button"
                  data-size={`${columns}x${rows}`}
                  aria-label={label(columns, rows)}
                  tabIndex={current ? 0 : -1}
                  data-current={current ? '' : undefined}
                  className={cn(
                    'size-7 rounded-[5px] border outline-none transition-colors duration-75',
                    'focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus-visible:ring-offset-1',
                    active
                      ? 'border-[var(--accent)] bg-[color-mix(in_srgb,var(--accent)_35%,transparent)]'
                      : 'border-[var(--border)] bg-[var(--surface)]',
                  )}
                  onPointerEnter={() => setSize({ rows, columns })}
                  onFocus={() => setSize({ rows, columns })}
                  onClick={() => choose(columns, rows)}
                />
              )
            }),
          )}
        </div>
        <p
          aria-live="polite"
          className="pt-3 text-center text-sm text-[var(--foreground-muted)]"
        >
          {label(size.columns, size.rows)}
        </p>
      </PopoverContent>
    </Popover>
  )
}
