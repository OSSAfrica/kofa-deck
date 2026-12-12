import { useEffect } from 'react'

/**
 * Registers the offline service worker (`public/sw.js`) in production builds.
 * In development it removes any worker left over from a production run on the
 * same origin, so cached files can never shadow Vite's dev server.
 */
export function registerServiceWorker(): void {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return
  if (!import.meta.env.PROD) {
    void navigator.serviceWorker
      .getRegistrations()
      .then((registrations) =>
        Promise.all(registrations.map((registration) => registration.unregister())),
      )
    return
  }
  const register = () => {
    navigator.serviceWorker
      .register('/sw.js', { scope: '/' })
      .then(() => navigator.serviceWorker.ready)
      .then((registration) => {
        registration.active?.postMessage({
          type: 'kofa:cache-assets',
          urls: loadedAssetUrls(),
        })
      })
      .catch((error: unknown) => {
        console.warn('Kofa: offline support is unavailable', error)
      })
  }
  // Wait for the page to finish loading so pre-caching doesn't compete with it.
  if (document.readyState === 'complete') register()
  else window.addEventListener('load', register, { once: true })
}

/** Render once near the root. */
export function ServiceWorkerRegistration(): null {
  useEffect(registerServiceWorker, [])
  return null
}

/** Same-origin build assets this page has loaded so far. */
function loadedAssetUrls(): string[] {
  return performance
    .getEntriesByType('resource')
    .map((entry) => new URL(entry.name, location.href))
    .filter(
      (url) => url.origin === location.origin && url.pathname.startsWith('/assets/'),
    )
    .map((url) => url.pathname)
}
