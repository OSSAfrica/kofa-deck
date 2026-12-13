import type { StorageAdapter } from './adapter.ts'
import { decodeSnapshot, encodeSnapshot, type VersionedDocument } from './envelope.ts'
import { FutureSchemaError, type Migrator } from './migrations.ts'

export class RevisionConflictError extends Error {
  readonly documentId: string
  readonly expectedRevision: number
  readonly actualRevision: number
  constructor(documentId: string, expectedRevision: number, actualRevision: number) {
    super(
      `Document ${documentId} is at revision ${actualRevision}, expected ${expectedRevision}. Another tab or window may have saved it.`,
    )
    this.name = 'RevisionConflictError'
    this.documentId = documentId
    this.expectedRevision = expectedRevision
    this.actualRevision = actualRevision
  }
}

export type SkippedSnapshot = { revision: number; reason: string }

export type LoadResult<TDocument> = {
  document: TDocument
  /** Revision that was read. Pass it back as `expectedRevision` on the next save. */
  revision: number
  savedAt: string
  /** True when the newest snapshot was unreadable and an older one was used. */
  recovered: boolean
  skipped: SkippedSnapshot[]
  /** True when the stored document was upgraded to the current schema while loading. */
  migrated: boolean
}

export type SaveOptions = {
  /** Reject the save if the stored head is not this revision. 0 means "must not exist yet". */
  expectedRevision?: number
}

export type DocumentStoreOptions<TDocument extends VersionedDocument> = {
  adapter: StorageAdapter
  migrate: Migrator
  /** Final shape check after migration. Return false to treat the snapshot as unreadable. */
  validate?: (document: VersionedDocument) => document is TDocument
  /** Older revisions kept for recovery, in addition to the newest. Default 2. */
  keepPreviousRevisions?: number
  now?: () => Date
  keyPrefix?: string
}

export type DocumentStore<TDocument extends VersionedDocument> = {
  save(document: TDocument, options?: SaveOptions): Promise<{ revision: number }>
  load(documentId: string): Promise<LoadResult<TDocument> | undefined>
  list(): Promise<string[]>
  remove(documentId: string): Promise<void>
  /**
   * Every readable stored revision, as saved (not migrated or validated).
   * For housekeeping that must see what an older revision still refers to,
   * such as the image sweep (ADR 0014).
   */
  rawRevisions(documentId: string): Promise<VersionedDocument[]>
}

/**
 * Revisioned, crash-tolerant document storage on top of a key-value adapter.
 *
 * Layout per document: one key per revision snapshot plus a `head` pointer.
 * A save writes the new snapshot first, then moves `head`, then prunes. A crash
 * at any point leaves at least one complete snapshot, and `load` falls back to
 * the newest snapshot that decodes, migrates and validates.
 */
export function createDocumentStore<TDocument extends VersionedDocument>(
  options: DocumentStoreOptions<TDocument>,
): DocumentStore<TDocument> {
  const { adapter, migrate, validate } = options
  const keep = Math.max(0, options.keepPreviousRevisions ?? 2)
  const now = options.now ?? (() => new Date())
  const root = options.keyPrefix ?? 'kofa/doc/'
  const queues = new Map<string, Promise<unknown>>()

  const docPrefix = (id: string) => `${root}${encodeURIComponent(id)}/`
  const headKey = (id: string) => `${docPrefix(id)}head`
  const revisionKey = (id: string, revision: number) =>
    `${docPrefix(id)}rev/${String(revision).padStart(10, '0')}`

  async function storedRevisions(id: string): Promise<number[]> {
    const prefix = `${docPrefix(id)}rev/`
    const keys = await adapter.keys(prefix)
    return keys
      .map((key) => Number.parseInt(key.slice(prefix.length), 10))
      .filter((revision) => Number.isInteger(revision) && revision > 0)
      .sort((a, b) => b - a)
  }

  async function headRevision(id: string): Promise<number | undefined> {
    const raw = await adapter.get(headKey(id))
    const revision = raw === undefined ? NaN : Number.parseInt(raw, 10)
    return Number.isInteger(revision) && revision > 0 ? revision : undefined
  }

  /** Serialize work per document so overlapping autosaves cannot interleave. */
  function enqueue<T>(id: string, task: () => Promise<T>): Promise<T> {
    const previous = queues.get(id) ?? Promise.resolve()
    const run = previous.then(task, task)
    const settled = run.catch(() => undefined)
    queues.set(id, settled)
    void settled.then(() => {
      if (queues.get(id) === settled) queues.delete(id)
    })
    return run
  }

  async function save(document: TDocument, saveOptions: SaveOptions = {}) {
    // Refuse to write a document that load would reject: otherwise the newest
    // revision would be skipped and the reader would quietly fall back.
    const documentId = document.id
    if (validate && !validate(document)) {
      return Promise.reject(new InvalidDocumentError(documentId))
    }
    return enqueue(document.id, async () => {
      const revisions = await storedRevisions(document.id)
      const head = (await headRevision(document.id)) ?? 0
      const current = Math.max(head, revisions[0] ?? 0)
      if (
        saveOptions.expectedRevision !== undefined &&
        saveOptions.expectedRevision !== current
      ) {
        throw new RevisionConflictError(
          document.id,
          saveOptions.expectedRevision,
          current,
        )
      }
      const revision = current + 1
      await adapter.set(
        revisionKey(document.id, revision),
        encodeSnapshot(document, revision, now()),
      )
      await adapter.set(headKey(document.id), String(revision))
      const stale = [revision, ...revisions].sort((a, b) => b - a).slice(keep + 1)
      for (const old of stale) await adapter.delete(revisionKey(document.id, old))
      return { revision }
    })
  }

  async function load(documentId: string): Promise<LoadResult<TDocument> | undefined> {
    const revisions = await storedRevisions(documentId)
    if (revisions.length === 0) return undefined
    const head = await headRevision(documentId)
    // Prefer the head; anything newer than head is an unfinished save, still worth trying.
    const order =
      head && revisions.includes(head)
        ? [head, ...revisions.filter((r) => r !== head)]
        : revisions
    const newest = order[0]
    const skipped: SkippedSnapshot[] = []
    for (const revision of order) {
      const raw = await adapter.get(revisionKey(documentId, revision))
      if (raw === undefined) {
        skipped.push({ revision, reason: 'snapshot missing' })
        continue
      }
      const decoded = decodeSnapshot(raw)
      if (!decoded.ok) {
        skipped.push({ revision, reason: decoded.reason })
        continue
      }
      if (
        decoded.envelope.documentId !== documentId ||
        decoded.envelope.revision !== revision
      ) {
        skipped.push({
          revision,
          reason: 'snapshot belongs to another document or revision',
        })
        continue
      }
      // FutureSchemaError is not corruption: surface it instead of silently loading
      // older data. Any other migration failure means this snapshot is damaged,
      // so skip it and let an older one load (ADR 0009).
      let migrated: VersionedDocument
      try {
        migrated = migrate(decoded.document)
      } catch (error) {
        if (error instanceof FutureSchemaError) throw error
        skipped.push({
          revision,
          reason: `migration failed: ${error instanceof Error ? error.message : String(error)}`,
        })
        continue
      }
      if (validate && !validate(migrated)) {
        skipped.push({ revision, reason: 'document failed validation' })
        continue
      }
      return {
        document: migrated as TDocument,
        revision,
        savedAt: decoded.envelope.savedAt,
        recovered: revision !== newest || skipped.length > 0,
        skipped,
        migrated: migrated.schemaVersion !== decoded.document.schemaVersion,
      }
    }
    throw new UnreadableDocumentError(documentId, skipped)
  }

  async function list() {
    const keys = await adapter.keys(root)
    const ids = new Set<string>()
    for (const key of keys) {
      const [encoded, kind] = key.slice(root.length).split('/')
      if (encoded && kind === 'rev') ids.add(decodeURIComponent(encoded))
    }
    return [...ids].sort()
  }

  async function remove(documentId: string) {
    return enqueue(documentId, async () => {
      const keys = await adapter.keys(docPrefix(documentId))
      // Drop the head first so a partial delete never points at a missing snapshot.
      await adapter.delete(headKey(documentId))
      for (const key of keys) await adapter.delete(key)
    })
  }

  async function rawRevisions(documentId: string) {
    const documents: VersionedDocument[] = []
    for (const revision of await storedRevisions(documentId)) {
      const raw = await adapter.get(revisionKey(documentId, revision))
      if (raw === undefined) continue
      const decoded = decodeSnapshot(raw)
      if (decoded.ok) documents.push(decoded.document)
    }
    return documents
  }

  return { save, load, list, remove, rawRevisions }
}

export class UnreadableDocumentError extends Error {
  readonly documentId: string
  readonly skipped: SkippedSnapshot[]
  constructor(documentId: string, skipped: SkippedSnapshot[]) {
    super(`No readable snapshot for document ${documentId}`)
    this.name = 'UnreadableDocumentError'
    this.documentId = documentId
    this.skipped = skipped
  }
}

export class InvalidDocumentError extends Error {
  readonly documentId: string
  constructor(documentId: string) {
    super(
      `Document ${documentId} failed validation, so it was not saved. Earlier saves are unchanged.`,
    )
    this.name = 'InvalidDocumentError'
    this.documentId = documentId
  }
}
