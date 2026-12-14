import type { VersionedDocument } from './envelope.ts'
import type { DocumentStore } from './store.ts'

/**
 * Image assets (ADR 0014): bytes stored outside the document, once each,
 * under the SHA-256 of the stored bytes. Documents refer to them by that id.
 * Nothing here decodes images; the web app hands over finished bytes.
 */

export type StoredAsset = {
  bytes: Uint8Array
  mime: string
  width: number
  height: number
  name?: string
  /** ISO time the asset was first stored, for the sweep's grace period. */
  createdAt: string
}

/** Binary key-value storage for assets: structured-clone values, not strings. */
export interface AssetAdapter {
  get(key: string): Promise<StoredAsset | undefined>
  set(key: string, value: StoredAsset): Promise<void>
  delete(key: string): Promise<void>
  keys(): Promise<string[]>
}

export function createMemoryAssetAdapter(
  entries = new Map<string, StoredAsset>(),
): AssetAdapter {
  return {
    async get(key) {
      return entries.get(key)
    },
    async set(key, value) {
      entries.set(key, value)
    },
    async delete(key) {
      entries.delete(key)
    },
    async keys() {
      return [...entries.keys()]
    },
  }
}

const ASSET_ID = /^[0-9a-f]{64}$/

export const isAssetId = (value: unknown): value is string =>
  typeof value === 'string' && ASSET_ID.test(value)

/** SHA-256 of the bytes, as 64 lowercase hex characters. */
export async function assetIdOf(bytes: Uint8Array): Promise<string> {
  const digestInput = new ArrayBuffer(bytes.byteLength)
  new Uint8Array(digestInput).set(bytes)
  const digest = await globalThis.crypto.subtle.digest('SHA-256', digestInput)
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('')
}

export type AssetStore = ReturnType<typeof createAssetStore>

export function createAssetStore(
  adapter: AssetAdapter,
  options: { now?: () => Date } = {},
) {
  const now = options.now ?? (() => new Date())
  return {
    /** Stores the bytes unless they are already stored; returns their id either way. */
    async put(
      bytes: Uint8Array,
      info: { mime: string; width: number; height: number; name?: string },
    ): Promise<{ assetId: string; created: boolean }> {
      const assetId = await assetIdOf(bytes)
      if (await adapter.get(assetId)) return { assetId, created: false }
      await adapter.set(assetId, { bytes, ...info, createdAt: now().toISOString() })
      return { assetId, created: true }
    },
    get: (assetId: string) => adapter.get(assetId),
    async has(assetId: string) {
      return (await adapter.get(assetId)) !== undefined
    },
    delete: (assetId: string) => adapter.delete(assetId),
    async list() {
      return (await adapter.keys()).filter(isAssetId)
    },
  }
}

/**
 * Every asset id a document refers to: the `assetId` of each image node, at
 * any depth of grouping. Structural on purpose, so it reads any schema
 * version and even documents that no longer validate.
 */
export function collectAssetIds(document: VersionedDocument, into = new Set<string>()) {
  const visit = (value: unknown, depth: number) => {
    if (depth > 64 || typeof value !== 'object' || value === null) return
    if (Array.isArray(value)) {
      for (const item of value) visit(item, depth + 1)
      return
    }
    const node = value as Record<string, unknown>
    if (node.type === 'image' && isAssetId(node.assetId)) into.add(node.assetId)
    if (Array.isArray(node.children)) visit(node.children, depth + 1)
    if (Array.isArray(node.root)) visit(node.root, depth + 1)
  }
  const slides = (document as { slides?: unknown }).slides
  if (Array.isArray(slides)) visit(slides, 0)
  return into
}

/** Images added this recently are kept even if no saved revision uses them yet. */
export const SWEEP_GRACE_MS = 60 * 60 * 1000

/**
 * Deletes assets that no stored revision of any document refers to (ADR 0014).
 * Revisions count, so recovering an older one never finds its pictures gone;
 * `extraReferences` covers documents held elsewhere, such as an unsaved
 * page-close backup; and assets younger than the grace period are kept,
 * because an image just added may not be autosaved yet.
 */
export async function sweepAssets(
  assets: AssetStore,
  documents: Pick<DocumentStore<VersionedDocument>, 'list' | 'rawRevisions'>,
  options: { extraReferences?: Iterable<string>; now?: () => Date } = {},
): Promise<{ deleted: string[]; kept: number }> {
  const referenced = new Set<string>(options.extraReferences ?? [])
  for (const id of await documents.list()) {
    for (const revision of await documents.rawRevisions(id)) {
      collectAssetIds(revision, referenced)
    }
  }
  const cutoff = (options.now?.() ?? new Date()).getTime() - SWEEP_GRACE_MS
  const deleted: string[] = []
  let kept = 0
  for (const assetId of await assets.list()) {
    if (referenced.has(assetId)) {
      kept += 1
      continue
    }
    const stored = await assets.get(assetId)
    if (stored && Date.parse(stored.createdAt) > cutoff) {
      kept += 1
      continue
    }
    await assets.delete(assetId)
    deleted.push(assetId)
  }
  return { deleted, kept }
}
