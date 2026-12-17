import { create } from 'zustand'

export type ActivityLevel = 'info' | 'warning' | 'error'

export type ActivityCode =
  | 'CHART_IMPORT.FILE_REJECTED'
  | 'CHART_IMPORT.FILE_READ_FAILED'
  | 'CHART_IMPORT.DATA_NOT_CHARTABLE'
  | 'CHART_IMPORT.TARGET_NOT_FOUND'
  | 'CHART_IMPORT.CHART_ADDED'
  | 'CHART_IMPORT.DATA_REPLACED'

export const ACTIVITY_GUIDE: Record<ActivityCode, { title: string; help: string }> = {
  'CHART_IMPORT.FILE_REJECTED': {
    title: 'File type not supported',
    help: 'Choose a CSV, TSV, or Excel workbook (.xlsx).',
  },
  'CHART_IMPORT.FILE_READ_FAILED': {
    title: 'Could not read the spreadsheet',
    help: 'Try opening the file in a spreadsheet app and saving a fresh copy.',
  },
  'CHART_IMPORT.DATA_NOT_CHARTABLE': {
    title: 'The selected sheet needs different data',
    help: 'Use a header row, category names in the first column, and numeric values in the other columns.',
  },
  'CHART_IMPORT.TARGET_NOT_FOUND': {
    title: 'The chart is no longer available',
    help: 'Choose “Add new chart” in the import dialog or drop the spreadsheet onto the slide again.',
  },
  'CHART_IMPORT.CHART_ADDED': {
    title: 'Chart added',
    help: 'The imported chart is editable from the data panel.',
  },
  'CHART_IMPORT.DATA_REPLACED': {
    title: 'Chart data replaced',
    help: 'The chart keeps its style while using the imported categories and values.',
  },
}

export type ActivityEntry = {
  id: string
  at: number
  level: ActivityLevel
  code: ActivityCode
  summary: string
  details?: string
}

type ActivityLogState = {
  entries: ActivityEntry[]
  open: boolean
  record: (event: Omit<ActivityEntry, 'id' | 'at'> & { at?: number }) => ActivityEntry
  clear: () => void
  setOpen: (open: boolean) => void
}

const MAX_ENTRIES = 200

export const useActivityLogStore = create<ActivityLogState>((set) => ({
  entries: [],
  open: false,
  record: (event) => {
    const entry: ActivityEntry = {
      ...event,
      id: crypto.randomUUID(),
      at: event.at ?? Date.now(),
    }
    set((state) => ({ entries: [entry, ...state.entries].slice(0, MAX_ENTRIES) }))
    return entry
  },
  clear: () => set({ entries: [] }),
  setOpen: (open) => set({ open }),
}))

export function recordActivity(
  event: Omit<ActivityEntry, 'id' | 'at'> & { at?: number },
) {
  return useActivityLogStore.getState().record(event)
}

export function openActivityLog() {
  useActivityLogStore.getState().setOpen(true)
}
