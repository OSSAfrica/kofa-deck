import type { AssetStore } from '@kofa/persistence'

/**
 * Object URLs for stored images (ADR 0014), shared by everything that draws
 * them: the canvas, Present and thumbnails. Each user takes a lease and
 * gives it back; a URL is revoked a moment after its last lease ends, so
 * remounting the same image (scrolling, switching slides) doesn't reload it.
 */
export type AssetUrlState =
  | { state: 'loading' }
  | { state: 'ready'; url: string }
  | { state: 'missing' }

type Entry = {
  leases: number
  result: Promise<AssetUrlState>
  url?: string
  revokeTimer?: ReturnType<typeof setTimeout>
}

export const REVOKE_DELAY_MS = 30_000

export type AssetUrlCache = ReturnType<typeof createAssetUrlCache>

export function createAssetUrlCache(
  getStore: () => Promise<Pick<AssetStore, 'get'>>,
  options: {
    createUrl?: (blob: Blob) => string
    revokeUrl?: (url: string) => void
    revokeDelayMs?: number
  } = {},
) {
  const createUrl = options.createUrl ?? ((blob) => URL.createObjectURL(blob))
  const revokeUrl = options.revokeUrl ?? ((url) => URL.revokeObjectURL(url))
  const delay = options.revokeDelayMs ?? REVOKE_DELAY_MS
  const entries = new Map<string, Entry>()

  function load(assetId: string, entry: Entry): Promise<AssetUrlState> {
    return getStore()
      .then((store) => store.get(assetId))
      .then((stored): AssetUrlState => {
        if (!stored) return { state: 'missing' }
        const url = createUrl(
          new Blob([stored.bytes as BlobPart], { type: stored.mime }),
        )
        entry.url = url
        return { state: 'ready', url }
      })
      .catch((): AssetUrlState => ({ state: 'missing' }))
  }

  return {
    /** Takes a lease on the image's URL. Call `release` once with the same id. */
    acquire(assetId: string): Promise<AssetUrlState> {
      let entry = entries.get(assetId)
      if (!entry) {
        entry = { leases: 0, result: Promise.resolve({ state: 'loading' }) }
        entry.result = load(assetId, entry)
        entries.set(assetId, entry)
      }
      if (entry.revokeTimer !== undefined) {
        clearTimeout(entry.revokeTimer)
        entry.revokeTimer = undefined
      }
      entry.leases += 1
      return entry.result
    },
    release(assetId: string) {
      const entry = entries.get(assetId)
      if (!entry || entry.leases === 0) return
      entry.leases -= 1
      if (entry.leases > 0) return
      entry.revokeTimer = setTimeout(() => {
        if (entry.leases > 0) return
        if (entry.url) revokeUrl(entry.url)
        entries.delete(assetId)
      }, delay)
    },
    /** Resolves once each image has decoded, so nothing pops in mid-transition. */
    async preload(assetIds: Iterable<string>) {
      await Promise.all(
        [...new Set(assetIds)].map(async (assetId) => {
          const result = await this.acquire(assetId)
          try {
            if (result.state === 'ready' && typeof Image !== 'undefined') {
              const image = new Image()
              image.src = result.url
              await image.decode().catch(() => {})
            }
          } finally {
            this.release(assetId)
          }
        }),
      )
    },
    /** Forgets a missing image, so it is looked up again (after Replace or a sync). */
    forget(assetId: string) {
      const entry = entries.get(assetId)
      if (entry && entry.leases === 0) {
        if (entry.url) revokeUrl(entry.url)
        entries.delete(assetId)
      }
    },
  }
}
