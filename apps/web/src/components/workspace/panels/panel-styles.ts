/** Shared rhythm and type sizes for the editor's right-side property panels. */
export const panelStyles = {
  body: 'min-h-0 flex-1 space-y-4 overflow-y-auto p-4',
  section: 'space-y-4 border-t border-[var(--border)] pt-4',
  sectionTitle: 'text-sm font-semibold text-[var(--foreground)]',
  field: 'block space-y-1.5 text-xs text-[var(--foreground-muted)]',
  fieldLabel: 'text-xs font-medium text-[var(--foreground-muted)]',
  fieldRow: 'flex items-center justify-between gap-3 text-xs text-[var(--foreground)]',
  helper: 'text-xs leading-relaxed text-[var(--foreground-muted)]',
} as const
