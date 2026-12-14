import { collectAssetIds, sweepAssets } from '@kofa/persistence'
import { getPresentationStore } from '../persistence/presentation-storage.ts'
import { unloadBackupDocuments } from '../persistence/unload-backup.ts'
import { getAssetStore } from './asset-storage.ts'
import { mediaLibraryAssetIds } from './media-library.ts'

const LAST_SWEEP_KEY = 'kofa/assets/last-sweep'
const DAY_MS = 24 * 60 * 60 * 1000

/**
 * Deletes stored images that no deck uses any more (ADR 0014). Runs after a
 * deck is deleted (`force`), and otherwise at most once a day. Never throws:
 * cleaning up is best effort and must not block anything.
 */
export async function sweepUnusedImages({ force = false } = {}): Promise<void> {
  try {
    const last = Number(globalThis.localStorage?.getItem(LAST_SWEEP_KEY) ?? 0)
    if (!force && Date.now() - last < DAY_MS) return
    const libraryAssetIds = mediaLibraryAssetIds()
    if (!libraryAssetIds) return
    const extraReferences = new Set<string>(libraryAssetIds)
    for (const document of unloadBackupDocuments())
      collectAssetIds(document, extraReferences)
    const [assets, documents] = await Promise.all([
      getAssetStore(),
      getPresentationStore(),
    ])
    await sweepAssets(assets, documents, { extraReferences })
    globalThis.localStorage?.setItem(LAST_SWEEP_KEY, String(Date.now()))
  } catch {
    // Storage unavailable or busy: try again next time.
  }
}
