import { assetIdOf, type AssetStore } from '@kofa/persistence'

/** A picture shipped with the app for a sample deck. */
export type SampleAsset = {
  /** Path under the site root. */
  url: string
  /** SHA-256 of the file, which is the id the deck refers to (ADR 0014). */
  assetId: string
  width: number
  height: number
}

/**
 * Copies a sample deck's pictures into this device's image store, so the deck
 * behaves like any other: it works offline and its pictures can be reused.
 * Throws if any file is unavailable or isn't the one the deck expects.
 */
export async function installSampleAssets(
  store: Pick<AssetStore, 'has' | 'put'>,
  assets: readonly SampleAsset[],
  fetchFile: (url: string) => Promise<Response> = (url) => fetch(url),
): Promise<void> {
  await Promise.all(
    assets.map(async ({ url, assetId, width, height }) => {
      if (await store.has(assetId)) return
      const response = await fetchFile(url)
      if (!response.ok) throw new Error(`Sample picture unavailable: ${url}`)
      const bytes = new Uint8Array(await response.arrayBuffer())
      if ((await assetIdOf(bytes)) !== assetId)
        throw new Error(`Sample picture does not match its id: ${url}`)
      await store.put(bytes, { mime: 'image/webp', width, height })
    }),
  )
}
