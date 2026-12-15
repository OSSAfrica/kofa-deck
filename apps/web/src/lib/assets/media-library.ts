import { isAssetId } from '@kofa/persistence'
import { removeStickerFromPacks } from './sticker-packs'

const MEDIA_LIBRARY_KEY = 'kofa/assets/media-library'
export type MediaLibraryKind = 'image' | 'sticker'
export const STICKER_UPLOAD_EVENT = 'kofa:sticker-uploaded'

export function announceStickerUpload(count: number) {
  if (count > 0 && typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(STICKER_UPLOAD_EVENT, { detail: { count } }))
  }
}

function readMediaLibrary(): Record<string, MediaLibraryKind> | null {
  try {
    const stored = globalThis.localStorage?.getItem(MEDIA_LIBRARY_KEY)
    const value: unknown = stored ? JSON.parse(stored) : {}
    if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
    return Object.fromEntries(
      Object.entries(value).filter(
        ([id, kind]) => isAssetId(id) && (kind === 'image' || kind === 'sticker'),
      ),
    )
  } catch {
    return null
  }
}

export function mediaLibraryAssetIds(kind?: MediaLibraryKind): string[] | null {
  const library = readMediaLibrary()
  if (!library) return null
  return Object.entries(library)
    .filter(([, assetKind]) => !kind || assetKind === kind)
    .map(([assetId]) => assetId)
}

export async function addMediaLibraryAssets(
  assetIds: Iterable<string>,
  kind: MediaLibraryKind,
) {
  const library = readMediaLibrary()
  if (!library) throw new Error('The media library is unavailable')
  for (const id of assetIds) {
    if (!isAssetId(id)) continue
    delete library[id]
    library[id] = kind
  }
  const storage = globalThis.localStorage
  if (!storage) throw new Error('The media library is unavailable')
  storage.setItem(MEDIA_LIBRARY_KEY, JSON.stringify(library))
}

export async function removeMediaLibraryAsset(assetId: string) {
  const library = readMediaLibrary()
  if (!library) throw new Error('The media library is unavailable')
  delete library[assetId]
  const storage = globalThis.localStorage
  if (!storage) throw new Error('The media library is unavailable')
  storage.setItem(MEDIA_LIBRARY_KEY, JSON.stringify(library))
  removeStickerFromPacks(assetId)
}
