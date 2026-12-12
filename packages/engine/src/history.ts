export type History<T> = Readonly<{
  past: readonly T[]
  present: T
  future: readonly T[]
  limit: number
}>

export type HistoryCommitOptions = {
  mode?: 'push' | 'replace'
}

export function createHistory<T>(present: T, limit = 100): History<T> {
  return {
    past: [],
    present,
    future: [],
    limit: normalizeLimit(limit),
  }
}

export function commitHistory<T>(
  history: History<T>,
  next: T,
  options: HistoryCommitOptions = {},
): History<T> {
  if (Object.is(history.present, next)) return history

  const past =
    options.mode === 'replace'
      ? history.past
      : appendWithinLimit(history.past, history.present, history.limit)

  return { ...history, past, present: next, future: [] }
}

export function undoHistory<T>(history: History<T>): History<T> {
  if (history.past.length === 0) return history
  const previous = history.past.at(-1)!

  return {
    ...history,
    past: history.past.slice(0, -1),
    present: previous,
    future: [history.present, ...history.future],
  }
}

export function redoHistory<T>(history: History<T>): History<T> {
  if (history.future.length === 0) return history
  const [next, ...future] = history.future

  return {
    ...history,
    past: appendWithinLimit(history.past, history.present, history.limit),
    present: next,
    future,
  }
}

export function resetHistory<T>(history: History<T>, present: T): History<T> {
  if (
    Object.is(history.present, present) &&
    history.past.length === 0 &&
    history.future.length === 0
  ) {
    return history
  }

  return { ...history, past: [], present, future: [] }
}

function appendWithinLimit<T>(past: readonly T[], value: T, limit: number): T[] {
  if (limit === 0) return []
  return [...past, value].slice(-limit)
}

function normalizeLimit(limit: number): number {
  if (!Number.isFinite(limit)) return 100
  return Math.max(0, Math.floor(limit))
}
