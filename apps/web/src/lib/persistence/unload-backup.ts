import type { VersionedDocument } from '@kofa/persistence'

/**
 * Synchronous last-chance copy for edits made just before the page closes.
 * IndexedDB writes are asynchronous and can be cut off by unload; localStorage
 * completes before `pagehide` returns. The backup is only trusted if it was
 * based on the revision that is still stored, so it never overrides another tab.
 */
type Backup<TDocument> = {
  baseRevision: number | undefined
  document: TDocument
  savedAt: string
}

const keyFor = (documentId: string) => `kofa/unsaved/${documentId}`

function storage(): Storage | undefined {
  try {
    return globalThis.localStorage
  } catch {
    return undefined
  }
}

export function writeUnloadBackup<TDocument extends VersionedDocument>(
  document: TDocument,
  baseRevision: number | undefined,
) {
  const backup: Backup<TDocument> = {
    baseRevision,
    document,
    savedAt: new Date().toISOString(),
  }
  try {
    storage()?.setItem(keyFor(document.id), JSON.stringify(backup))
  } catch {
    // Quota or privacy mode: nothing more can be done during unload.
  }
}

export function clearUnloadBackup(documentId: string) {
  try {
    storage()?.removeItem(keyFor(documentId))
  } catch {
    // ignore
  }
}

/**
 * Returns the backed-up document if it was based on `storedRevision`, and
 * always clears it. `prepare` upgrades and validates the stored copy (a backup
 * can come from an older build) and returns undefined to reject it.
 */
export function takeUnloadBackup<TDocument extends VersionedDocument>(
  documentId: string,
  storedRevision: number | undefined,
  prepare: (value: VersionedDocument) => TDocument | undefined,
): TDocument | undefined {
  const raw = storage()?.getItem(keyFor(documentId))
  if (!raw) return undefined
  clearUnloadBackup(documentId)
  try {
    const backup = JSON.parse(raw) as Backup<VersionedDocument>
    const base = backup.baseRevision ?? 0
    if (base !== (storedRevision ?? 0)) return undefined
    if (backup.document?.id !== documentId) return undefined
    return prepare(backup.document)
  } catch {
    return undefined
  }
}

/**
 * Like `takeUnloadBackup`, but leaves the backup in place, for read-only
 * views such as Present: the editor still adopts and saves it next time.
 */
export function peekUnloadBackup<TDocument extends VersionedDocument>(
  documentId: string,
  storedRevision: number | undefined,
  prepare: (value: VersionedDocument) => TDocument | undefined,
): TDocument | undefined {
  const raw = storage()?.getItem(keyFor(documentId))
  if (!raw) return undefined
  try {
    const backup = JSON.parse(raw) as Backup<VersionedDocument>
    if ((backup.baseRevision ?? 0) !== (storedRevision ?? 0)) return undefined
    if (backup.document?.id !== documentId) return undefined
    return prepare(backup.document)
  } catch {
    return undefined
  }
}

/**
 * Every document held in a page-close backup, whatever deck it belongs to.
 * The image sweep counts these as in use, since they haven't reached
 * storage yet (ADR 0014).
 */
export function unloadBackupDocuments(): VersionedDocument[] {
  const store = storage()
  if (!store) return []
  const documents: VersionedDocument[] = []
  try {
    for (let index = 0; index < store.length; index += 1) {
      const key = store.key(index)
      if (!key?.startsWith('kofa/unsaved/')) continue
      try {
        const backup = JSON.parse(store.getItem(key) ?? 'null') as {
          document?: unknown
        }
        if (backup?.document && typeof backup.document === 'object')
          documents.push(backup.document as VersionedDocument)
      } catch {
        // A damaged backup refers to nothing.
      }
    }
  } catch {
    return documents
  }
  return documents
}
