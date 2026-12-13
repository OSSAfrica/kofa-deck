/** Shared rhythm and type sizes for the editor's right-side property panels. */
export const panelStyles = {
  body: 'min-h-0 flex-1 space-y-4 overflow-y-auto p-4',
  section: 'space-y-3 border-t border-[var(--border)] pt-4',
  sectionTitle: 'text-[13px] font-semibold text-[var(--foreground)]',
  field: 'grid min-w-0 gap-1.5 text-[11px] font-medium text-[var(--foreground-muted)]',
  fieldLabel: 'text-[11px] font-medium text-[var(--foreground-muted)]',
  fieldRow:
    'flex min-w-0 items-center justify-between gap-3 text-xs text-[var(--foreground)] [&>span:first-child]:shrink-0 [&>span:first-child]:whitespace-nowrap',
  helper: 'text-xs leading-relaxed text-[var(--foreground-muted)]',
} as const
