/*
 * Kofa offline service worker (ADR 0006). Production builds only; see
 * src/lib/offline/service-worker.tsx. Presentation content never passes
 * through here: it lives in IndexedDB. This only keeps the app itself
 * available without a network.
 */
const VERSION = 'v1'
const PAGES = `kofa-pages-${VERSION}`
const ASSETS = `kofa-assets-${VERSION}`
const STATIC = `kofa-static-${VERSION}`
const CURRENT = [PAGES, ASSETS, STATIC]

/** Routes cached on install, together with every /assets/ file their HTML references. */
const PRECACHE_ROUTES = [
  '/',
  '/workspace',
  '/present',
  '/continuity-lab',
  '/renderer-lab',
]
const NAVIGATION_TIMEOUT_MS = 4000
const MAX_ASSETS = 300
/** Requests under these paths always go straight to the network. */
const NEVER_CACHE_PREFIXES = ['/api/', '/_serverFn', '/_server', '/auth/']
/** Public static files only; anything else (data, query strings) is not cached. */
const STATIC_FILE =
  /\.(?:css|js|mjs|json|svg|png|jpe?g|gif|webp|avif|ico|woff2?|ttf|otf|txt|webmanifest)$/i
/**
 * Servers may send `Vary: Origin`. Module scripts are requested with an Origin
 * header and pre-cached copies without one, so a strict match would miss.
 * Build assets are identical either way.
 */
const MATCH = { ignoreVary: true }

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const pages = await caches.open(PAGES)
      const assets = await caches.open(ASSETS)
      // Collect every route's assets first, then fetch each file once: routes
      // share most chunks and stylesheets, and parallel per-route caching
      // downloaded the same files several times.
      const urls = new Set()
      await Promise.allSettled(
        PRECACHE_ROUTES.map(async (route) => {
          const response = await fetch(route, {
            credentials: 'same-origin',
            cache: 'no-store',
          })
          if (!response.ok) return
          const html = await response.clone().text()
          await pages.put(route, response)
          for (const url of html.match(/\/assets\/[^"'\s)]+/g) ?? []) urls.add(url)
        }),
      )
      await Promise.allSettled([...urls].map((url) => assets.add(url)))
      await precacheCoreFonts(assets, [...urls])
      // No skipWaiting here: an update waits until the user chooses to reload
      // (ADR 0006, decision 2). A first install activates straight away anyway.
    })(),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys()
      await Promise.all(
        names
          .filter((name) => name.startsWith('kofa-') && !CURRENT.includes(name))
          .map((name) => caches.delete(name)),
      )
      await self.clients.claim()
    })(),
  )
})

/**
 * Files fetched before this worker controlled the page (the first visit, and
 * lazy chunks such as the IndexedDB adapter) never pass through `fetch`. The
 * page reports what it loaded so those files are cached too.
 */
/**
 * Bundled core fonts (ADR 0010) are referenced from stylesheets, not page HTML,
 * so read each cached stylesheet and pre-cache only its upright Latin files
 * (about 215 KB for the six core families). Italics and other scripts are
 * cached on first use by the cache-first `/assets/` rule.
 */
const CORE_FONT_FILE = /\/assets\/[\w.-]+-latin-(?:wght|\d{3})-normal-[\w-]+\.woff2/g

async function precacheCoreFonts(assets, urls) {
  const stylesheets = urls.filter((url) => url.endsWith('.css'))
  const fontFiles = new Set()
  await Promise.allSettled(
    stylesheets.map(async (url) => {
      const response = await assets.match(url, MATCH)
      if (!response) return
      for (const file of (await response.text()).match(CORE_FONT_FILE) ?? [])
        fontFiles.add(file)
    }),
  )
  await Promise.allSettled(
    [...fontFiles].map(async (file) => {
      if (!(await assets.match(file, MATCH))) await assets.add(file)
    }),
  )
}

/** The page asks the waiting worker to take over once the user clicks Reload. */
self.addEventListener('message', (event) => {
  if (event.data?.type === 'kofa:skip-waiting') void self.skipWaiting()
})

self.addEventListener('message', (event) => {
  const data = event.data
  if (!data || data.type !== 'kofa:cache-assets' || !Array.isArray(data.urls)) return
  const urls = data.urls.filter(
    (url) =>
      typeof url === 'string' && url.startsWith('/assets/') && !url.includes('..'),
  )
  event.waitUntil(
    caches.open(ASSETS).then(async (assets) => {
      await Promise.allSettled(
        urls.map(async (url) => {
          if (!(await assets.match(url, MATCH))) await assets.add(url)
        }),
      )
    }),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return
  if (url.pathname === '/sw.js') return
  // Never cache data endpoints: their responses can be per-user or change on every request.
  if (NEVER_CACHE_PREFIXES.some((prefix) => url.pathname.startsWith(prefix))) return

  if (request.mode === 'navigate') {
    event.respondWith(navigate(request, url))
  } else if (url.pathname.startsWith('/assets/')) {
    event.respondWith(cacheFirst(request))
  } else if (STATIC_FILE.test(url.pathname) && !url.search) {
    event.respondWith(staleWhileRevalidate(request, event))
  }
})

/** Network first so deploys show up immediately; cached page when offline or slow. */
async function navigate(request, url) {
  const pages = await caches.open(PAGES)
  const key = url.pathname
  const network = fetch(request).then(async (response) => {
    if (response.ok) await pages.put(key, response.clone())
    return response
  })
  try {
    return await withTimeout(network, NAVIGATION_TIMEOUT_MS)
  } catch {
    // Only the same route's HTML: another route's markup would hydrate the wrong page.
    const cached = await pages.match(key, MATCH)
    if (cached) return cached
    // Slow isn't offline: with no copy to show, keep waiting for the network.
    return network.catch(() => offlinePage())
  }
}

/** Hashed build files never change, so a cached copy is always correct. */
async function cacheFirst(request) {
  const assets = await caches.open(ASSETS)
  const cached = await assets.match(request, MATCH)
  if (cached) return cached
  const response = await fetch(request)
  if (response.ok) {
    await assets.put(request, response.clone())
    void trim(assets, MAX_ASSETS)
  }
  return response
}

async function staleWhileRevalidate(request, event) {
  const cache = await caches.open(STATIC)
  const cached = await cache.match(request, MATCH)
  const refresh = fetch(request)
    .then(async (response) => {
      if (response.ok) await cache.put(request, response.clone())
      return response
    })
    .catch(() => undefined)
  if (cached) {
    event.waitUntil(refresh)
    return cached
  }
  return (await refresh) ?? new Response('', { status: 504, statusText: 'Offline' })
}

/** Oldest entries go first; cache keys keep insertion order. */
async function trim(cache, max) {
  const keys = await cache.keys()
  for (const key of keys.slice(0, Math.max(0, keys.length - max)))
    await cache.delete(key)
}

function withTimeout(promise, ms) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms)
    promise.then(
      (value) => {
        clearTimeout(timer)
        resolve(value)
      },
      (error) => {
        clearTimeout(timer)
        reject(error)
      },
    )
  })
}

function offlinePage() {
  return new Response(
    `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Kofa Deck · Offline</title>
<body style="margin:0;display:grid;place-items:center;min-height:100vh;background:#f6f5f1;color:#282925;font:14px/1.5 system-ui,sans-serif">
<main style="max-width:32rem;padding:2rem;text-align:center"><h1 style="font:400 1.5rem Georgia,serif;margin:0 0 .5rem">You're offline</h1>
<p style="color:#777970;margin:0">This page hasn't been opened on this device yet. Your decks are still saved here; open the workspace once you're back online and it will work offline from then on.</p></main></body>`,
    { status: 503, headers: { 'content-type': 'text/html; charset=utf-8' } },
  )
}
