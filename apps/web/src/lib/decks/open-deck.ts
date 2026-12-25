import type { PresentationDocument } from '@kofa/engine'
import type { DocumentStore } from '@kofa/persistence'
import { getAssetStore } from '@/lib/assets/asset-storage'
import { syncBeforeOpen } from '@/lib/cloud/cloud-store'
import { addSampleDeck } from './library'
import { installSampleAssets, type SampleAsset } from './sample-assets'

type Store = DocumentStore<PresentationDocument>

export const installPictures = async (assets: readonly SampleAsset[]) =>
  installSampleAssets(await getAssetStore(), assets)

/** One attempt per deck at a time, shared by views that open it together. */
const adding = new Map<string, Promise<unknown>>()

/**
 * Loads a saved deck by id, first adding it if it is a sample new to this
 * device, or updating it if it is also saved to an account.
 */
export async function openDeck(store: Store, deckId: string) {
  await syncBeforeOpen(store, deckId)
  const saved = await store.load(deckId)
  if (saved) return saved
  let attempt = adding.get(deckId)
  if (!attempt) {
    attempt = addSampleDeck(store, deckId, installPictures)
      .catch(() => false)
      .finally(() => adding.delete(deckId))
    adding.set(deckId, attempt)
  }
  await attempt
  return store.load(deckId)
}
