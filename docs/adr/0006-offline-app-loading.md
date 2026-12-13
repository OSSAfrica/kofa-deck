# ADR 0006: Keep the app available offline with a hand-written service worker

- Status: Accepted by the user on 2026-12-13 (decisions below)
- Date: 2026-12-12

## Context

ADR 0004 keeps presentation content in IndexedDB, but the app itself still needed the network to load. IDEA.MD's version 1.0 story asks that a user can "lose their internet connection and reopen it. Their work remains available." The web app is server-rendered by TanStack Start, its build assets are content-hashed under `/assets/`, and Vite's dev server must not be affected.

## Decision

- Use one hand-written worker, `apps/web/public/sw.js`, with no build plugin or new dependency. `ServiceWorkerRegistration` in `__root.tsx` registers it only when `import.meta.env.PROD`. In development it unregisters any worker left over from a production run on the same origin.
- Caching:
  - Pages are network first with a 4 s timeout, so a deploy shows up immediately. Offline, a route gets its own cached HTML, never another route's (that would hydrate the wrong page), or a small offline page with status 503.
  - `/assets/*` is cache first, because hashed files never change. At most 300 entries are kept, oldest first.
  - Public static files (by extension, with no query string) use stale-while-revalidate. Nothing else is cached: data, extensionless URLs, and anything under `/api/`, `/_serverFn`, `/_server` or `/auth/` always goes to the network, so per-user responses can never be stored or replayed. (Raised in Codex's review.)
- On install, `/`, `/workspace`, `/present`, `/continuity-lab` and `/renderer-lab` are cached, along with every `/assets/` file their HTML references.
- After registering, the page posts the asset URLs it has already loaded (from the Resource Timing API), and the worker caches any it's missing. This covers files fetched before the worker took control, such as the lazily loaded IndexedDB adapter on the first visit.
- Cache lookups use `ignoreVary: true`. The server sends `Vary: Origin` and module scripts are requested with an Origin header, so strict matching missed pre-cached JS and the app failed to start offline. Build assets don't vary by origin.
- Presentation content never goes through the worker; it stays in IndexedDB. The save indicator shows "Offline" (`useNetworkState`) so people know their edits are still being saved locally.
- Caches are named `kofa-{pages,assets,static}-v1`. Activation deletes older `kofa-` caches; bump `VERSION` when the strategy changes.

## Consequences

- Verified in headless Chrome against `vite preview` (the production SSR build): first online visit, then offline. Reloading `/workspace` restores the deck, editing offline saves locally, `/continuity-lab` (never visited) opens and plays, an unknown route shows the offline page, and the offline edit is still there after reconnecting. The dev server on :3000 has no registration.
- Routes added later must be added to `PRECACHE_ROUTES` to work offline before they're first visited. Lazily imported chunks of routes that were never visited are fetched on demand, so they need one online visit.
- A first install activates at once and claims open pages. Later versions wait until the user clicks Reload in the update prompt (decision 2, built 2026-12-13); Reload lets pending saves finish, then the waiting worker calls `skipWaiting`, and the page reloads once on `controllerchange`. Present mode never shows the prompt. Assets from earlier builds stay cached until trimmed, so an open tab can still load the chunks it expects.
- `pnpm --filter @kofa/web start` now runs `vite preview`, so the production build can be served locally (Codex fixed the script).
- Once accounts exist, server-rendered pages may carry per-user data. Page caching must then be revisited, for example by caching only an anonymous app shell.
- Hosting must serve `/sw.js` from the site root, with `Cache-Control: no-cache` or similar, so updates are picked up.

## Decisions (user, 2026-12-13)

1. **Offline after one online visit,** as built.
2. **Updates (built 2026-12-13):** a "New version available, reload?" prompt: the waiting worker activates only when the user agrees, so an open editor never swaps code under unsaved work.
3. **Page caching** stays as is until accounts exist, then it's revisited so one user's server-rendered data is never cached for another (for example by caching only an anonymous app shell).
