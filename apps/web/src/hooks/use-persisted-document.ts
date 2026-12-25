import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  createBlankDocument,
  fontsUsedIn,
  type PresentationDocument,
} from '@kofa/engine'
import {
  FutureSchemaError,
  UnreadableDocumentError,
  type DocumentStore,
  type SkippedSnapshot,
} from '@kofa/persistence'
import {
  createAutosaveController,
  type AutosaveController,
  type SaveState,
} from '@/lib/persistence/autosave'
import {
  getPresentationStore,
  requestPersistentStorage,
  trackPendingSave,
} from '@/lib/persistence/presentation-storage'
import { loadCloudLinks, noteLocalSave } from '@/lib/cloud/cloud-store'
import { openDeck } from '@/lib/decks/open-deck'
import { ensureDocumentFonts } from '@/lib/fonts/load-fonts'
import { prepareBackup } from '@/lib/persistence/presentation-backup'
import {
  clearUnloadBackup,
  peekUnloadBackup,
  takeUnloadBackup,
  writeUnloadBackup,
} from '@/lib/persistence/unload-backup'
import {
  adoptDeviceTransition,
  clearDeviceTransition,
} from '@/lib/presentation/transition-setting'

export type PersistenceNotice =
  | { kind: 'recovered'; skipped: SkippedSnapshot[] }
  | { kind: 'newer-version'; schemaVersion: number }
  | { kind: 'unreadable' }
  | { kind: 'unavailable'; message: string }

type Store = DocumentStore<PresentationDocument>

export type PersistedDocument =
  | { phase: 'loading' }
  /** No deck with this id is stored on this device (ADR 0013). */
  | { phase: 'missing'; deckId: string }
  | {
      phase: 'ready'
      document: PresentationDocument
      setDocument: (
        update: (document: PresentationDocument) => PresentationDocument,
      ) => void
      /** Changes when the document is replaced from storage; use as a React key to reset editor UI state. */
      documentKey: number
      saveState: SaveState
      notice: PersistenceNotice | null
      flush: () => Promise<void>
      keepMine: () => Promise<void>
      reloadLatest: () => Promise<void>
      startFresh: () => void
      dismissNotice: () => void
    }

/**
 * Loads the deck `deckId` from local storage, then autosaves it after edits
 * pause and when the page is hidden. Runs entirely after mount, so the server
 * render and hydration see `phase: 'loading'`. A deck that isn't stored is
 * `missing`, unless `createIfMissing` provides it (the first-run sample deck).
 */
export function usePersistedDocument(
  deckId: string,
  options: { delayMs?: number; createIfMissing?: () => PresentationDocument } = {},
): PersistedDocument {
  const [initial] = useState(
    () =>
      options.createIfMissing?.() ??
      // A stand-in until the stored deck loads; never saved.
      createBlankDocument({ id: deckId, slideId: 'loading' }),
  )
  const canCreate = Boolean(options.createIfMissing)
  const [missing, setMissing] = useState(false)
  const [ready, setReady] = useState(false)
  const [document, setDocumentState] = useState(initial)
  const [documentKey, setDocumentKey] = useState(0)
  const [saveState, setSaveState] = useState<SaveState>({ kind: 'paused' })
  const [notice, setNotice] = useState<PersistenceNotice | null>(null)
  const storeRef = useRef<Store | null>(null)
  const controllerRef = useRef<AutosaveController<PresentationDocument> | null>(null)
  /** Set when `document` was replaced from storage, so that change is not saved back. */
  const skipNextChange = useRef(true)
  /** A pre-schema-4 transition choice still on this device, cleared once the deck is saved with it (ADR 0011). */
  const deviceTransitionPending = useRef(false)
  const delayMs = options.delayMs
  const documentRef = useRef(document)
  useEffect(() => {
    documentRef.current = document
  }, [document])

  useEffect(() => {
    let cancelled = false
    loadCloudLinks()

    const start = (
      store: Store | null,
      baseRevision: number | undefined,
      paused: boolean,
    ) => {
      storeRef.current = store
      controllerRef.current = createAutosaveController<PresentationDocument>({
        store: store ?? {
          save: () => Promise.reject(new Error('Local storage is unavailable')),
        },
        baseRevision,
        paused: paused || !store,
        delayMs,
        onChange: setSaveState,
        onSaved: () => {
          clearUnloadBackup(initial.id)
          noteLocalSave(initial.id)
          if (deviceTransitionPending.current) {
            deviceTransitionPending.current = false
            clearDeviceTransition(initial.id)
          }
          void requestPersistentStorage()
        },
      })
      setSaveState(controllerRef.current.getState())
      setReady(true)
    }

    void (async () => {
      let store: Store
      try {
        store = await getPresentationStore()
      } catch (error) {
        if (cancelled) return
        setNotice({
          kind: 'unavailable',
          message:
            error instanceof Error ? error.message : 'Local storage is unavailable',
        })
        return start(null, undefined, true)
      }
      try {
        const loaded = await openDeck(store, initial.id)
        if (cancelled) return
        if (
          !loaded &&
          !canCreate &&
          !peekUnloadBackup(initial.id, undefined, prepareBackup)
        ) {
          setMissing(true)
          return start(store, undefined, true)
        }
        const backup = takeUnloadBackup(initial.id, loaded?.revision, prepareBackup)
        // Load the deck's fonts before first measuring its text (ADR 0010).
        await ensureDocumentFonts(backup ?? loaded?.document ?? initial)
        if (cancelled) return
        const opened = adoptDeviceTransition(backup ?? loaded?.document ?? initial)
        if (opened.pending && !backup && loaded?.document.defaultTransition) {
          // The saved deck already has its own default, which wins; the device copy is stale.
          clearDeviceTransition(initial.id)
        } else {
          deviceTransitionPending.current = opened.pending
        }
        if (backup) {
          // Edits made just before the last close: adopt them and let autosave write them.
          skipNextChange.current = false
          setDocumentState(opened.document)
        } else if (loaded) {
          // Unchanged from storage: nothing to save back. A moved device transition is a change.
          skipNextChange.current = opened.document === loaded.document
          setDocumentState(opened.document)
        } else if (opened.document !== initial) {
          skipNextChange.current = false
          setDocumentState(opened.document)
        }
        if (loaded?.recovered) setNotice({ kind: 'recovered', skipped: loaded.skipped })
        start(store, loaded?.revision ?? 0, false)
      } catch (error) {
        if (cancelled) return
        if (error instanceof FutureSchemaError) {
          setNotice({ kind: 'newer-version', schemaVersion: error.schemaVersion })
        } else if (error instanceof UnreadableDocumentError) {
          setNotice({ kind: 'unreadable' })
        } else {
          setNotice({
            kind: 'unavailable',
            message:
              error instanceof Error
                ? error.message
                : 'The saved deck could not be opened',
          })
        }
        start(store, undefined, true)
      }
    })()

    return () => {
      cancelled = true
      const controller = controllerRef.current
      if (controller) void trackPendingSave(controller.flush())
      controllerRef.current?.dispose()
      controllerRef.current = null
    }
  }, [initial, delayMs, canCreate])

  useEffect(() => {
    if (!ready) return
    if (skipNextChange.current) {
      skipNextChange.current = false
      return
    }
    controllerRef.current?.change(document)
  }, [document, ready])

  // When an edit starts using a font that isn't loaded yet (for example a
  // catalogue family picked in the inspector), fetch it; text re-measures when
  // it arrives. Keyed on the set of fonts, so ordinary edits don't re-run this.
  const fontKey = useMemo(
    () =>
      fontsUsedIn(document)
        .map((usage) => `${usage.fontStyle} ${usage.fontWeight} ${usage.fontFamily}`)
        .join('|'),
    [document],
  )
  useEffect(() => {
    if (ready) void ensureDocumentFonts(documentRef.current)
  }, [fontKey, ready])

  useEffect(() => {
    if (!ready) return
    const onPageHide = () => {
      const unsaved = controllerRef.current?.unsaved()
      if (unsaved) writeUnloadBackup(unsaved.document, unsaved.baseRevision)
      const controller = controllerRef.current
      if (controller) void trackPendingSave(controller.flush())
    }
    window.addEventListener('pagehide', onPageHide)
    return () => window.removeEventListener('pagehide', onPageHide)
  }, [ready])

  const setDocument = useCallback(
    (update: (document: PresentationDocument) => PresentationDocument) =>
      setDocumentState(update),
    [],
  )
  const flush = useCallback(async () => controllerRef.current?.flush(), [])
  const keepMine = useCallback(async () => controllerRef.current?.keepMine(), [])
  const reloadLatest = useCallback(async () => {
    const store = storeRef.current
    if (!store) return
    const loaded = await store.load(initial.id)
    skipNextChange.current = true
    setDocumentState(loaded?.document ?? initial)
    setDocumentKey((key) => key + 1)
    setNotice(null)
    controllerRef.current?.reset(loaded?.revision ?? 0)
  }, [initial])
  const startFresh = useCallback(() => {
    const controller = controllerRef.current
    if (!controller || !storeRef.current) return
    controller.reset(undefined)
    setNotice(null)
    controller.change(documentRef.current)
  }, [])
  const dismissNotice = useCallback(() => setNotice(null), [])

  if (!ready) return { phase: 'loading' }
  if (missing) return { phase: 'missing', deckId: initial.id }
  return {
    phase: 'ready',
    document,
    setDocument,
    documentKey,
    saveState,
    notice,
    flush,
    keepMine,
    reloadLatest,
    startFresh,
    dismissNotice,
  }
}
