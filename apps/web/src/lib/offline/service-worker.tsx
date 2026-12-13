import { useEffect } from 'react'
import { whenSavesSettle } from '@/lib/persistence/presentation-storage'
import { getWaitingWorker, setWaitingWorker } from './update-store'

const UPDATE_CHECK_INTERVAL_MS = 30 * 60 * 1000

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
      .then((registration) => {
        watchForUpdates(registration)
        return navigator.serviceWorker.ready
      })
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

/**
 * Notices a new worker that has finished installing while an older one still
 * controls the page, and checks for one whenever the tab becomes visible and
 * every 30 minutes. Only `waiting` with an existing controller counts as an
 * update: on a first visit there is nothing to update from.
 */
function watchForUpdates(registration: ServiceWorkerRegistration): void {
  const noticeWaiting = () => {
    if (registration.waiting && navigator.serviceWorker.controller) {
      setWaitingWorker(registration.waiting)
    }
  }
  noticeWaiting()
  registration.addEventListener('updatefound', () => {
    const installing = registration.installing
    installing?.addEventListener('statechange', () => {
      if (installing.state === 'installed') noticeWaiting()
    })
  })
  const check = () => void registration.update().catch(() => {})
  window.setInterval(check, UPDATE_CHECK_INTERVAL_MS)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') check()
  })
}

let reloading = false

/**
 * Activates the waiting version after the user agrees: lets in-flight saves
 * finish, asks the new worker to take over, and reloads once it controls the
 * page. Unsaved typing still reaches storage through the page-close backup.
 */
export async function applyUpdate(): Promise<void> {
  const worker = getWaitingWorker()
  if (!worker || reloading) return
  await whenSavesSettle()
  navigator.serviceWorker.addEventListener(
    'controllerchange',
    () => {
      if (reloading) return
      reloading = true
      window.location.reload()
    },
    { once: true },
  )
  worker.postMessage({ type: 'kofa:skip-waiting' })
}
