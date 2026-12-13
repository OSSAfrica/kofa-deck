import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { getAssetStore } from './asset-storage'
import {
  createAssetUrlCache,
  type AssetUrlCache,
  type AssetUrlState,
} from './asset-urls'

const AssetUrlContext = createContext<AssetUrlCache | null>(null)

/** One shared image URL cache above every route (ADR 0014). */
export function AssetProvider({ children }: { children: ReactNode }) {
  const [cache] = useState(() => createAssetUrlCache(getAssetStore))
  return <AssetUrlContext.Provider value={cache}>{children}</AssetUrlContext.Provider>
}

export function useAssetUrls(): AssetUrlCache | null {
  return useContext(AssetUrlContext)
}

/**
 * The URL to draw an image with, leased while the component is mounted.
 * Server rendering and missing providers report `loading`, never throw.
 */
export function useAssetUrl(assetId: string): AssetUrlState {
  const cache = useContext(AssetUrlContext)
  const [state, setState] = useState<AssetUrlState>({ state: 'loading' })
  useEffect(() => {
    if (!cache) return
    let active = true
    setState({ state: 'loading' })
    void cache.acquire(assetId).then((result) => {
      if (active) setState(result)
    })
    return () => {
      active = false
      cache.release(assetId)
    }
  }, [cache, assetId])
  return state
}
