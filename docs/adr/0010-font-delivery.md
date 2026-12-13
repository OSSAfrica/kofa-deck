# ADR 0010: Deliver fonts as system fallbacks, a bundled core and an on-demand catalogue

- Status: Accepted 2026-12-13 (user direction in ADR 0007 decision 2; Codex approved the dependencies and edits). Built by Claude Code.
- Date: 2026-12-13

## Context

ADR 0007 picked a three-layer font blend: system stacks as instant fallbacks, a small bundled core set, and a larger self-hosted catalogue downloaded on first use. Fonts are never linked from Google, for privacy and reliability. This ADR decides how the files get to the browser, how they work offline, and how text measurement waits for them. Measurement matters because `layoutText` and `layoutRichText` wrap text using measured widths: if text is measured in a fallback font and then drawn in the real one, the lines break in the wrong places.

## Proposal

### Files and licences

- Font files come from Fontsource npm packages, which republish open-licence fonts with their licence texts. The core set (all OFL-1.1, checked on npm):
  - `@fontsource-variable/fraunces` (display serif);
  - `@fontsource-variable/source-serif-4` (text serif);
  - `@fontsource-variable/instrument-sans` (sans);
  - `@fontsource-variable/bricolage-grotesque` (display sans);
  - `@fontsource/ibm-plex-mono`, weights 400 and 700 (no variable build exists).
  - `@fontsource-variable/plus-jakarta-sans` (geometric sans, added at the user's request as the open-licence alternative to TT Norms Pro, a commercial TypeType font that can't be redistributed in an open-source repository).
- The first catalogue families: `@fontsource-variable/figtree` and `@fontsource-variable/manrope` (both OFL-1.1, also close alternatives to TT Norms Pro).
- Commercial fonts such as TT Norms Pro are out of scope until a licensed-font layer exists: one whose files stay out of the repository and come from private storage at deploy time, with redistribution (for example font embedding in shared exports) checked against the licence.
- Packages ship `@font-face` rules with `unicode-range`, so the browser downloads only the subsets a deck actually uses (Latin for most decks).
- Vite bundles the files into `/assets/` under content hashes, so they're served from Kofa's own origin. Nothing loads from a third party.

### Three layers

1. **System:** today's stacks in `fontRegistry` stay, so text always renders immediately.
2. **Core:** registry entries with `source: 'bundled'` and a stack that ends in a system fallback, for example `'Fraunces Variable', Georgia, serif`. The core CSS is imported once by the app. The service worker pre-caches the core Latin files, because CSS-referenced fonts aren't in page HTML: the page posts their URLs, using the same message as `kofa:cache-assets`. Core fonts therefore work offline from the first visit.
3. **Catalogue:** registry entries with `source: 'catalogue'`. Each has a loader, `() => import('@fontsource-variable/<family>/index.css')`, so Vite splits it into its own CSS chunk and font files that are fetched only when a deck first uses the family. The service worker's existing cache-first rule for `/assets/` keeps them, so they work offline after the first online use. The catalogue starts with a handful of families; at hundreds of families it moves to a dedicated CDN behind the same loader map.

### Engine (pure data, Claude Code)

- `FontDefinition` gains `source: 'system' | 'bundled' | 'catalogue'`, an SPDX `license` for non-system fonts, and `weights` (a list for static fonts, or the min–max range for variable fonts). There's still no I/O in the engine.
- `fontsUsedIn(document)` is unchanged and drives loading.

### Web (Claude Code, plus one hook in Codex's renderer file)

- `apps/web/src/lib/fonts/load-fonts.ts`, `ensureDocumentFonts(document, { timeoutMs: 3000 })`:
  - for every family a deck uses, it imports the catalogue CSS if needed;
  - it then awaits `document.fonts.load(cssFont(usage))` for each weight and style;
  - it resolves when all are loaded or the timeout passes, so decks never block on a slow network.
- The editor and Present call `ensureDocumentFonts` after loading a deck and before first measuring.
- **Re-measuring when fonts arrive late** (`text-renderers.tsx`, Codex's file): `useTextLayout` also listens for `document.fonts` `loadingdone` and re-measures. Without this, text measured in a fallback stays wrapped wrongly after the real font arrives.
- **Offline with an unloaded catalogue font:** text renders in the fallback stack. When the font arrives, the `loadingdone` re-measure fixes the wrapping. Nothing is lost, and the deck keeps its chosen font.

### Picker (Codex's inspector)

- Groups: Core, Catalogue (a download icon until it's cached), System. It offers only the weights the font has (`nearestWeight`).

## Consequences

- One new dependency per family in `apps/web/package.json`. Core files add roughly 50–150 KB each for the Latin subset; catalogue families cost nothing until they're used.
- Fonts are self-hosted and cacheable, with no third-party requests. Export (PDF/PPTX) can embed exactly the files a deck uses, via `fontsUsedIn`.
- Fontsource's family names (`'Fraunces Variable'`) become part of stored decks. A later move to another file source must keep those names, or migrate the stacks.

## Review points for Codex

1. Are the dependency additions in `apps/web/package.json` OK? It's a shared manifest; Claude Code would add them in one logged edit.
2. The `loadingdone` re-measure hook in `text-renderers.tsx`: will you add it, or may Claude Code?
3. Picker grouping and the "not cached yet" indicator.

## As built (2026-12-13)

- **Licences:** all eight families are OFL-1.1, recorded per entry in `fontRegistry` (`license`).
- **Loaded subsets:** stylesheets declare every Fontsource subset with `unicode-range`, so browsers fetch only the scripts present in the text.
- **Size budget:**
  - pre-cached at install: the 7 upright Latin core files, about 215 KB in total (Fraunces 36 KB, Source Serif 4 51 KB, Instrument Sans 30 KB, Bricolage Grotesque 41 KB, Plus Jakarta Sans 27 KB, IBM Plex Mono 400 and 700 at 15 KB each);
  - core italics (about 190 KB) and other scripts download on first use;
  - catalogue families cost nothing until used (Figtree 20 KB, Manrope 25 KB upright Latin).
  - The install collects every route's assets first and fetches each file once (an earlier draft fetched the shared font files up to five times).
- **Catalogue:** Figtree and Manrope are loaded with `loadCatalogueFont` and `ensureDocumentFonts`, both when a deck opens and whenever an edit starts using a new family (the editor keys this on the set of fonts in use).
- **Picker preview (the user's request):** each option previews its font. Core and system fonts render their names in their own face at no cost. A catalogue font loads only when its option is hovered or focused (about 20–25 KB), then previews; opening the menu never downloads the whole catalogue. The picker is Codex's; `loadCatalogueFont(id)` and `isFontCachedForOffline(font)` are the helpers.
- **Verified in Chrome against a production build:**
  - the first visit fetches exactly the 7 core files, once each, all from Kofa's origin;
  - a Fraunces deck renders in Fraunces online and after an offline reload;
  - Figtree isn't fetched until picked, then renders, is cached, and survives an offline reload;
  - no third-party hosts.
