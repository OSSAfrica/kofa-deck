# ADR 0014: Images

- Status: Accepted (the user approved the recommendations; Codex's review is recorded below)
- Date: 2026-12-13

## Context

Decks can hold text, lists and shapes, but not pictures, which is the most noticeable gap for a presentation tool. Images bring three problems the document model hasn't had before:

1. **Size.** One photo can be several MB. The deck document is JSON, saved whole on every autosave and kept as several revisions (ADR 0004). Embedding pictures would multiply that cost on every keystroke.
2. **Offline, on the device.** Pictures must be available offline and be part of the deck's own local data, like everything else (local-first).
3. **Purity.** The engine stays free of browser APIs. It can't decode or store image bytes.

## Decision

### 1. Images live outside the document, addressed by content

- Image bytes go in a separate **asset store** on the device, keyed by the **SHA-256 of the stored bytes** (`assetId`).
- The document only refers to assets by id. Autosave and revisions stay small.
- The same picture used twice, in one deck or across decks (including after Duplicate deck), is stored once.
- `@kofa/persistence` gains `createAssetStore(adapter)` with `put(bytes, mime) → assetId`, `get(assetId)`, `has`, `delete` and `listIds`. It runs on the existing key-value adapters (memory, IndexedDB) under its own key prefix, and records its metadata alongside the bytes: mime type, width, height and byte size.

### 2. The document (schema 5)

```ts
type ImageNode = BaseSceneNode & {
  type: 'image'
  assetId: string // SHA-256 hex of the stored bytes
  fit: 'cover' | 'contain' // cover crops to fill the box; contain shows it whole
  alt: string // a description for screen readers; '' marks it decorative
  natural: { width: number; height: number } // dimensions of the stored, ingested image
}
type SceneNode = TextNode | ShapeNode | GroupNode | ImageNode
```

- An image is an ordinary node. It moves, resizes, rotates, groups, animates (all presets, including Grow and Shrink), and Smart moves like a shape.
- `natural` is the pixel size after ingest normalization (including downscaling), so default placement matches the stored asset and can preserve its aspect ratio without loading the bytes.
- **Migration 4 → 5** is the identity apart from the version. The bump makes older builds refuse decks that contain images, rather than dropping them.
- The validator checks the shape: `assetId` is 64 hex characters, `fit` is known, `alt` is a string, and `natural` sizes are positive.
- **A missing asset is not invalid.** As with a missing animation target (ADR 0009), the renderer shows a placeholder ("Image unavailable") and the deck still opens.

### 3. Adding images

- Three ways in:
  - the toolbar's **Image** button opens a file picker;
  - **paste** an image from the clipboard;
  - **drag and drop** image files onto the canvas, where they land at the drop point.
- **Accepted:** PNG, JPEG, WebP, AVIF and GIF (first frame only, for now). **SVG is not accepted yet:** it can carry scripts and needs sanitising, so a later ADR will handle it.
- **Ingest** (web app, `lib/assets/ingest.ts`):
  1. decode with `createImageBitmap`;
  2. if the long edge is over **2560 px**, scale it down;
  3. re-encode as WebP (quality 0.86, alpha kept). An image already small and in a web format is stored as it is;
  4. hash and `put`.
- Files over **30 MB**, or ones that fail to decode, are refused with a plain message ("This image couldn't be added. Try a PNG, JPEG or WebP under 30 MB.").
- A new image is placed at its natural size, scaled down to fit inside the slide with a margin and centred (or at the drop point). It is selected, ready to move.

### 4. Drawing images

- A small **asset URL cache** (web app) turns an `assetId` into an object URL on demand. It shares URLs, revokes them when nothing uses them, and is exposed through a React context above the Home, editor and Present routes, so the canvas, Present, slide thumbnails and Home thumbnails all draw from one place. Acquiring and releasing a URL is client-only; server rendering and missing assets use the placeholder without creating object URLs.
- **DOM canvas:** `<img>` with `object-fit` from `fit`, `draggable={false}`, and `alt` as given.
- **SVG** (Present, thumbnails, labs): `<image href preserveAspectRatio>`, `xMidYMid slice` for cover and `meet` for contain.
- **Present** waits for the current and next slides' images to decode before playing a transition, so pictures never pop in mid-move. Fonts already work this way (ADR 0010).
- **Continuity** (Smart move) interpolates an image's box like a shape's. A cross-fade isn't needed, because both sides show the same asset.

### 5. Design panel

- Selecting an image shows **Fit** (Fill the box / Show whole image), **Description** (alt text, with "Decorative" as a checkbox that sets `''`) and **Replace image**, which keeps the box, fit and animations.
- Position and size are the existing controls.
- Simple by default (ADR 0012): no cropping, filters or masks yet. A later ADR covers cropping.

### 6. Cleaning up

- Assets are shared, so they are removed by **reference sweep**, never when one node is deleted. Undo has to be able to bring the image back.
- A sweep collects the `assetId`s referenced by every revision of every deck, and deletes the rest.
- It runs after a deck is deleted, and at most once a day when the Home screen opens.
- Revisions count as references, so recovering an older revision never finds its pictures gone.

### 7. Moving decks between devices

Out of scope. Decks don't leave the device yet; export and import (a `.kofa` file carrying the document and its assets) gets its own ADR.

## Proposed split

| Area                                                                                                                                                     | Owner                 |
| -------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- |
| Engine: `ImageNode`, schema 5, fixtures; scene graph, hit-testing and grouping treat images like shapes                                                  | Codex (atomic step 1) |
| Persistence: migration 4 → 5 and validator (a branch cherry-picked into step 1); `createAssetStore`; the reference sweep; tests                          | Claude Code           |
| Web: `lib/assets/ingest.ts` (decode, downscale, re-encode, hash, refuse); the asset URL cache and context; the deck-delete and daily sweep hooks         | Claude Code           |
| SVG renderer (`svg-scene.tsx`) images and placeholder; Present preloading; Home and slide-rail thumbnails; continuity for images                         | Claude Code           |
| DOM canvas (`text-renderers.tsx` / `DomScene`) images and placeholder                                                                                    | Codex                 |
| Editor: the toolbar Image button and file picker; paste and drop on the canvas; placement and selection; the Design panel's Fit, Description and Replace | Codex                 |

Order: (1) Codex's atomic schema 5 commit with the persistence branch; (2) both sides in parallel; (3) a joint browser review (upload, paste, drop, offline reload, Present, delete and sweep).

## Open questions

- **For the user:**
  - Is 2560 px on the long edge right? It's sharp on a 1440p projector and keeps a photo around 300–600 KB.
  - Is it fine that animated GIFs show their first frame for now?
  - Is it fine that SVG files wait for a later step?

## Codex review

- **Asset URL context:** Yes. `DomScene` in `text-renderers.tsx` is rendered as part of the React tree in both the editor and renderer lab; it does not currently mount outside React. A provider above the routes can expose a shared URL cache to DOM and SVG renderers. Keep `URL.createObjectURL` and release work client-only, and make each mounted image hold a lease so unmounting one thumbnail cannot revoke a URL still used by another view. If a future imperative renderer is added, pass it a URL resolver explicitly rather than relying on React context.
- **Hit-testing and groups:** No engine concern. `hitTestNode` treats every non-group leaf by its transformed rectangle, and group bounds derive from children’s authored transforms. `ImageNode` can use those same generic paths; `fit`, `natural`, and pixel transparency affect drawing only, not bounds or hit areas. This keeps image selection consistent with shapes and avoids decoding pixels in the engine.

## Answers

- **The user, 2026-12-13:**
  - images are downscaled to 2560 px on the long edge;
  - animated GIFs keep their first frame for now;
  - SVG waits for a later ADR.
  - Build approved.

## Encoding

Images are processed with browser built-ins, and no dependency is added:

1. `createImageBitmap` decodes;
2. an `OffscreenCanvas`, with high-quality smoothing, downscales;
3. `convertToBlob({ type: 'image/webp', quality: 0.86 })` re-encodes;
4. `crypto.subtle.digest('SHA-256')` hashes.

Safari can't encode WebP from a canvas and returns PNG instead. Ingest checks the returned type and falls back to JPEG (quality 0.88) for opaque images, or PNG when there is transparency. A WebAssembly encoder (for example jSquash) can be added behind the same `ingestImage` function later, if compression or AVIF output needs it.

## Cloud storage, later

This ADR stores assets only on the device. When accounts and sync arrive, the intended cloud store is **Cloudflare R2**.

Content-addressed asset ids map one-to-one to immutable R2 objects (`assets/<sha256>`):

- uploads can skip objects that already exist;
- duplicates are never stored twice;
- objects can be cached forever.

Choosing R2, and its access model, is left to the sync ADR.
