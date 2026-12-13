/**
 * Tracks whether a new app version is installed and waiting (ADR 0006,
 * decision 2). A minimal external store for `useSyncExternalStore`, so the
 * prompt can live anywhere without a React context.
 */
type Listener = () => void

let waiting: ServiceWorker | null = null
const listeners = new Set<Listener>()

export function setWaitingWorker(worker: ServiceWorker | null): void {
  if (worker === waiting) return
  waiting = worker
  for (const listener of listeners) listener()
}

export function getWaitingWorker(): ServiceWorker | null {
  return waiting
}

export function subscribeToUpdates(listener: Listener): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
