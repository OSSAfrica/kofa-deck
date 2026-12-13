import { createAssetStore, type AssetStore } from '@kofa/persistence'

let storePromise: Promise<AssetStore> | undefined

/** Lazily opens the IndexedDB-backed image store (ADR 0014). Browser only. */
export function getAssetStore(): Promise<AssetStore> {
  storePromise ??= import('@kofa/persistence/indexeddb')
    .then(({ createIndexedDbAssetAdapter }) => createIndexedDbAssetAdapter())
    .then((adapter) => createAssetStore(adapter))
    .catch((error: unknown) => {
      storePromise = undefined
      throw error
    })
  return storePromise
}
