import { createPresentationStore, type DocumentStore } from '@kofa/persistence'
import type { PresentationDocument } from '@kofa/engine'

let storePromise: Promise<DocumentStore<PresentationDocument>> | undefined

/** Lazily opens the IndexedDB-backed presentation store. Browser only. */
export function getPresentationStore(): Promise<DocumentStore<PresentationDocument>> {
  storePromise ??= import('@kofa/persistence/indexeddb')
    .then(({ createIndexedDbAdapter }) =>
      createIndexedDbAdapter({ databaseName: 'kofa' }),
    )
    .then((adapter) => createPresentationStore(adapter))
    .catch((error: unknown) => {
      storePromise = undefined
      throw error
    })
  return storePromise
}

let persistRequested = false

/**
 * Ask the browser not to evict local decks under storage pressure. Called once
 * after the first successful save; some browsers show a permission prompt.
 */
export async function requestPersistentStorage(): Promise<boolean | undefined> {
  if (persistRequested) return undefined
  persistRequested = true
  const storage = globalThis.navigator?.storage
  if (!storage?.persist) return undefined
  try {
    if (await storage.persisted()) return true
    return await storage.persist()
  } catch {
    return undefined
  }
}

const pendingSaves = new Set<Promise<unknown>>()

/**
 * Registers an in-flight save so other views in this tab can wait for it.
 * Navigating from the editor to Present starts a final save while Present is
 * already loading; without this, Present could read the previous revision.
 */
export function trackPendingSave<T>(save: Promise<T>): Promise<T> {
  pendingSaves.add(save)
  void save.finally(() => pendingSaves.delete(save)).catch(() => {})
  return save
}

/** Resolves once every save started so far in this tab has finished (or failed). */
export async function whenSavesSettle(): Promise<void> {
  while (pendingSaves.size > 0) await Promise.allSettled([...pendingSaves])
}
