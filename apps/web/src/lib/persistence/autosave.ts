import {
  RevisionConflictError,
  type DocumentStore,
  type VersionedDocument,
} from '@kofa/persistence'

export type SaveState =
  | { kind: 'saved'; revision: number; savedAt?: Date }
  | { kind: 'pending' }
  | { kind: 'saving' }
  | { kind: 'conflict'; storedRevision: number }
  | { kind: 'error'; message: string }
  | { kind: 'paused' }

type Timers = {
  setTimeout: (callback: () => void, ms: number) => unknown
  clearTimeout: (handle: unknown) => void
}

export type AutosaveOptions<TDocument extends VersionedDocument> = {
  store: Pick<DocumentStore<TDocument>, 'save'>
  /** Revision the editor's copy is based on. `undefined` skips the stale-tab check for the first save. */
  baseRevision: number | undefined
  /** Start paused, for example while a newer-schema or unreadable document is open. */
  paused?: boolean
  delayMs?: number
  timers?: Timers
  now?: () => Date
  onChange?: (state: SaveState) => void
  onSaved?: (revision: number) => void
}

export type AutosaveController<TDocument extends VersionedDocument> = {
  getState(): SaveState
  /** The unsaved document and the revision it was based on, if any. */
  unsaved(): { document: TDocument; baseRevision: number | undefined } | undefined
  /** Record the latest document and save after `delayMs` without further changes. */
  change(document: TDocument): void
  /** Save any pending change now, for example when the tab is hidden. */
  flush(): Promise<void>
  /** After a conflict: write this tab's copy over the stored revision. */
  keepMine(): Promise<void>
  /** After a conflict, reload, or "start fresh": adopt a new base and resume. */
  reset(baseRevision: number | undefined): void
  dispose(): void
}

function describeError(error: unknown): string {
  if (error instanceof DOMException && error.name === 'QuotaExceededError') {
    return 'Browser storage is full. Free some space, then keep editing to retry.'
  }
  return error instanceof Error ? error.message : 'The deck could not be saved.'
}

/**
 * Debounced, single-flight autosave for one document. Saves are never run in
 * parallel; changes made during a save are written by the next one. A
 * revision conflict stops autosave until the user picks a resolution.
 */
export function createAutosaveController<TDocument extends VersionedDocument>(
  options: AutosaveOptions<TDocument>,
): AutosaveController<TDocument> {
  const { store } = options
  const delayMs = options.delayMs ?? 1000
  const timers: Timers = options.timers ?? {
    setTimeout: (callback, ms) => globalThis.setTimeout(callback, ms),
    clearTimeout: (handle) =>
      globalThis.clearTimeout(handle as ReturnType<typeof setTimeout>),
  }
  const now = options.now ?? (() => new Date())

  let baseRevision = options.baseRevision
  let state: SaveState = options.paused
    ? { kind: 'paused' }
    : { kind: 'saved', revision: baseRevision ?? 0 }
  let latest: TDocument | undefined
  let dirty = false
  let timer: unknown
  let inFlight: Promise<void> | undefined
  let disposed = false

  function setState(next: SaveState) {
    state = next
    options.onChange?.(next)
  }

  const blocked = () => state.kind === 'paused' || state.kind === 'conflict' || disposed

  function cancelTimer() {
    if (timer !== undefined) timers.clearTimeout(timer)
    timer = undefined
  }

  function schedule() {
    cancelTimer()
    timer = timers.setTimeout(() => {
      timer = undefined
      void flush()
    }, delayMs)
  }

  async function writeOnce(expected: number | undefined) {
    const document = latest!
    dirty = false
    setState({ kind: 'saving' })
    try {
      const { revision } = await store.save(document, { expectedRevision: expected })
      baseRevision = revision
      options.onSaved?.(revision)
      if (disposed) return
      if (dirty) {
        setState({ kind: 'pending' })
        schedule()
      } else {
        setState({ kind: 'saved', revision, savedAt: now() })
      }
    } catch (error) {
      dirty = true
      if (disposed) return
      if (error instanceof RevisionConflictError) {
        cancelTimer()
        setState({ kind: 'conflict', storedRevision: error.actualRevision })
      } else {
        setState({ kind: 'error', message: describeError(error) })
      }
    }
  }

  async function flush(): Promise<void> {
    cancelTimer()
    if (inFlight) {
      await inFlight
      if (dirty && !blocked()) return flush()
      return
    }
    if (!dirty || !latest || blocked()) return
    inFlight = writeOnce(baseRevision).finally(() => {
      inFlight = undefined
    })
    return inFlight
  }

  return {
    getState: () => state,
    unsaved: () => (dirty && latest ? { document: latest, baseRevision } : undefined),
    change(document) {
      latest = document
      dirty = true
      if (blocked()) return
      if (state.kind !== 'saving') setState({ kind: 'pending' })
      schedule()
    },
    flush,
    async keepMine() {
      if (state.kind !== 'conflict' || !latest) return
      baseRevision = state.storedRevision
      dirty = true
      setState({ kind: 'pending' })
      await flush()
    },
    reset(nextBase) {
      cancelTimer()
      baseRevision = nextBase
      dirty = false
      latest = undefined
      setState({ kind: 'saved', revision: nextBase ?? 0 })
    },
    dispose() {
      cancelTimer()
      disposed = true
    },
  }
}
