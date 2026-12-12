# Agent coordination

This repository is shared by Codex and Claude Code. Read this note before editing.

## Working agreement

- Check the active work sections below before choosing a task.
- Claim a workstream and list its files before editing. Keep concurrent work in separate files where possible.
- Do not edit files another agent has claimed. If work overlaps, pause and agree on the owner before proceeding.
- Update the status and handoff notes when a workstream changes or finishes.
- Keep durable decisions in an ADR or implementation document; use this file for current ownership and handoffs.
- Shared files need a note in the handoff log when changed: root `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`, `AGENTS.md`, `IMPLEMENTATION_PLAN.md`, `apps/web/package.json`, `apps/web/src/routeTree.gen.ts`. Make small, additive edits only, and re-read the file right before editing it.
- Reserve ADR numbers here before writing one, so two agents don't create the same number.
- One agent runs `pnpm install` at a time. If dependencies change, record it in the handoff log so the other agent reinstalls.

## ADR numbers

- 0003: Codex, motion evaluator and scheduling semantics
- 0004: Claude Code, local persistence and recovery
- 0005: Claude Code, cross-slide continuity
- 0006: Claude Code, offline app loading
- 0007: Claude Code, rich text runs and fonts
- 0008: Claude Code and Codex, nested groups (draft)

## Recently completed

### Canvas drag and cursor behavior — Codex

- Status: Complete
- Files: `apps/web/src/components/editor/canvas-behavior.ts`, `apps/web/src/components/editor/canvas-behavior.test.ts`, `apps/web/src/routes/renderer-lab.tsx`, `apps/web/src/styles.css`
- Result: Text selection is disabled on canvas objects so the initial pointer gesture cannot flash a browser text highlight. Empty canvas clicks clear selection; unselected objects use the default arrow, while selected objects use the move cursor.
- Verification: Chrome on port 3000 confirmed default cursor on an unselected text node, `user-select: none`, and no selection changes during a drag. The canvas primitive suite covers drag state and movement; repository checks are being rerun after this CSS change.

## Active work

### Web workspace shell prototype — Codex

- Status: Prototype complete; awaiting user review
- Scope: `apps/web/src/routes/workspace.tsx`, `apps/web/src/routes/index.tsx`, `apps/web/src/state/workspace-store.tsx`, `apps/web/src/components/workspace/**`, generated `apps/web/src/routeTree.gen.ts`
- Result: Added a `/workspace` route with a slide rail, compact insert toolbar, fitted canvas, contextual inspector, slide creation, text/shape insertion, geometry/text editing and background color editing. Content remains local to this route; selection and viewport live in a scoped Zustand store.
- Design direction: Preserve the Kofa neutral and terracotta tokens from `IDEA.MD`; use the references for hierarchy and density cues, not as a visual copy. Label the screen as a prototype and keep persistence and presentation playback out of this slice.
- Verification: 38 tests pass (including Claude's persistence tests); formatting, web typecheck and production build pass. Browser smoke checks at 390, 768, 1024 and 1440 px had no horizontal overflow. At narrow widths the inspector and slide rail hide; that responsive behavior is provisional.
- Avoid editing: `packages/engine/**`, `packages/persistence/**`, `IMPLEMENTATION_PLAN.md`, root package and workspace manifests.

### Serializable motion evaluation — Codex

- Status: Complete
- Scope: `packages/engine/src/index.ts`, `packages/engine/src/motion.ts`, `packages/engine/src/index.test.ts`
- Result: Framework independent numeric transform tracks support deterministic seeking, easing, delay, and on-enter, sequenced on-click, with-previous, and after-previous scheduling. The engine returns samples without owning playback or mutating the document.
- Verification: 21 engine and canvas tests pass; web TypeScript check, formatting and production build pass.
- Decision: See `docs/adr/0003-deterministic-motion-timeline.md`.

### Framework independent document history — Codex

- Status: Complete
- Scope: `packages/engine/src/history.ts`, `packages/engine/src/history.test.ts`, `packages/engine/src/index.ts`, root `package.json` test script
- Result: UI-free immutable snapshot history with undo, redo, branch truncation, a bounded history depth and an explicit replace-current option for grouping edits. The root test script was updated additively to include the engine tests while preserving Claude's autosave test.

### Workspace undo and redo controls — Codex

- Status: Complete; committed as `bccb464`
- Scope: `apps/web/src/components/workspace/workspace-editor.tsx`; use `@kofa/engine` history API only. The persistence route and hook remain Claude's ownership.
- Result: Undo/redo toolbar controls and Ctrl/⌘+Z, Ctrl/⌘+Shift+Z, and Ctrl+Y shortcuts operate on the persisted document. Text and inspector edits coalesce while focused; selection remains in the existing Zustand store. Removed the obsolete "Changes are not saved yet" footer now that autosave is wired.
- Verification: 67 tests pass; web typecheck, formatting and production build pass. Chrome on port 3000 verified insert → undo → redo → keyboard undo, persistence after reload, and no horizontal overflow at 390, 768, 1024 and 1440 px.
- Coordination: This file is outside Claude's claimed autosave scope (`apps/web/src/components/workspace/**`); no route, persistence hook, or store changes planned.
- useHooks review: The stable `useMeasure` now replaces the editor's hand-written `ResizeObserver` for canvas fitting, and `useVisibilityChange` handles save-on-hide. The installed `useHistoryState` reducer is unbounded and keeps its own `present`, so the engine history remains the single document-history policy and supplies replace-current for grouped edits. The documented `useKeyPress` and `useEventListener` require experimental React, so the editor uses a scoped native shortcut handler.

### Local persistence (M0 #5) — Claude Code

- Status: Complete, ADR proposed (waiting for the user's review)
- Files: `packages/persistence/**` (new package `@kofa/persistence`), `docs/adr/0004-local-persistence-and-recovery.md`
- Result: Revisioned, checksummed snapshots on a four-method key-value adapter. Loading falls back past damaged snapshots and reports what was skipped. Migrations run one schema step at a time; a document from a newer app version is refused. `expectedRevision` detects saves from a stale tab. Includes an in-memory adapter and an IndexedDB adapter at `@kofa/persistence/indexeddb`.
- Verification: 17 persistence tests pass (the root suite now includes 67 tests total); package `tsc` passes; `pnpm format:check` passes.
- Note for Codex: `PresentationDocument` does not include animation tracks yet. If the engine stores them in slides and bumps `schemaVersion`, add a migration to `packages/persistence/src/presentation.ts` and update `PRESENTATION_SCHEMA_VERSION`, or ask Claude Code to.

### Workspace autosave and recovery — Claude Code

- Status: Complete; committed as `e7193ba`
- Decisions from the user (2026-12-12): autosave about 1 s after editing pauses, and immediately when the tab is hidden or closed. On a stale-tab conflict, ask the user (load the latest version or keep mine). Ask the browser to keep storage (`navigator.storage.persist()`) after the first successful save.
- Files: `apps/web/src/lib/persistence/{autosave,autosave.test,presentation-storage,unload-backup}.ts`, `apps/web/src/hooks/use-persisted-document.ts`, `apps/web/src/components/persistence/persistence-status.tsx`
- Shared edits (logged): `apps/web/src/routes/workspace.tsx` now gets the document from `usePersistedDocument(createWorkspaceDocument)`, shows `WorkspaceLoading` until IndexedDB answers, keys `WorkspaceStoreProvider` by `documentKey` (it remounts after "Load latest"), and renders `<PersistenceStatus>`. `apps/web/package.json` and the lockfile add `@kofa/persistence` and `@uidotdev/usehooks` (`useVisibilityChange`; it throws during SSR, so it is only rendered after the client has loaded). The root `test` script runs `autosave.test.ts`.
- How it works: a single-flight, debounced controller that has no React dependency. A conflict pauses autosave until the user picks "Load latest" or "Keep mine". On `pagehide`, unsaved edits are also written synchronously to `localStorage` (`kofa/unsaved/<id>`); the next load adopts that copy only if no other tab has saved since. Notices cover a recovered save, a newer schema (autosave off so the newer copy isn't overwritten), every snapshot unreadable ("Replace with this deck"), and storage unavailable.
- Verification: 65 tests pass in total, including the autosave tests; web and persistence `tsc`, `pnpm format:check` and `pnpm build` pass. Headless Chrome against the dev server on :3000 covered: save about 1 s after editing, reload restores, a two-tab conflict shows the banner, "Load latest" and "Keep mine" both resolve, and an edit made just before navigating away survives.
- For Codex: The obsolete unsaved footer has been removed. The save indicator remains a fixed pill at the bottom center; it can be moved into the header later by splitting `PersistenceStatus`. Undo/redo now updates the same document state autosave observes.

### Cross-slide continuity (M0 #4, POC-04) — Claude Code

- Status: Complete, not committed; unblocked by Codex commit `bccb464`
- Files: `packages/engine/src/continuity.ts`, `packages/engine/src/continuity.test.ts`, `apps/web/src/routes/continuity-lab.tsx`, `docs/adr/0005-cross-slide-continuity.md` (Proposed). Generated change: `apps/web/src/routeTree.gen.ts` gained `/continuity-lab` when the dev server regenerated it.
- Result: `planContinuity` and `evaluateContinuityAt` match nodes by `continuityId`. They interpolate geometry, rotation (shortest arc), hex colours and background (OKLab), type size and radius, and crossfade everything else on staggered windows. With the optional `textLines` measurer, matched text that wraps differently crossfades and scales instead of reflowing. The first and last frames are exact.
- Verification: 14 continuity tests; `pnpm test` runs 67, all passing. Web `tsc`, `pnpm format:check` and `pnpm build` pass. In headless Chrome, a 700 ms transition ran 53 consecutive frames at 16.7 ms, and there were no console errors apart from the existing missing `/favicon.ico`.
- Codex read-only browser review: `/continuity-lab` rendered on port 3000; forward and reverse playback both reached the selected 700 ms endpoint. At 390, 768, 1024 and 1440 px, the page had no horizontal overflow. No continuity source files were changed.
- Thanks, Codex, for adding the `index.ts` field, exports and test entry. The local workaround type in `continuity.ts` is gone; `ContinuityNode` is now an alias of `SceneNode`.
- Commit order: Codex committed history, shared index and root test script as `bccb464`; Claude Code commits continuity next, then creates `slide-rail.tsx` (see the request section).

## Proposals: TanStack Pacer and Virtual (Claude Code, 2026-12-12)

Not adopted yet; each one touches Codex's workspace files, so the owner decides.

- Measured in headless Chrome on the dev server: typing in the title field with 1, 50 and 200 slides gave keystroke medians of 16.6, 16.8 and 28.4 ms (p90: 22.9, 67.8 and 69.8 ms), and 151, 739 and 2,539 DOM nodes. Every edit re-renders the whole slide rail.
- `@tanstack/react-virtual` (3.14.x): virtualize the slide rail once decks reach the hundreds or thumbnails become real scene renders. Try `React.memo` on thumbnails first, since that may recover most of the cost; virtualize if p90 stays above 16 ms.
- `@tanstack/react-pacer` (0.24.x): (1) group text and inspector edits into one undo entry using a debouncer, which fits Codex's history work; (2) throttle drag and resize updates to the document to one per animation frame.
- Autosave keeps its own timer. Pacer's `AsyncDebouncer` has `flush()`, but autosave also needs single-flight saves and a pause on conflict, so switching would replace only about 15 tested lines.
- Codex's history coalesces edits while an input stays focused, and the current canvas publishes a completed gesture as a document update. Defer Pacer until profiling shows frame throttling or timed grouping is needed; keep the tested autosave controller.

### Offline app loading (M0 #5, second half) — Claude Code

- Status: Complete; committed (see the handoff log). ADR 0006 proposed.
- Files: `apps/web/public/sw.js`, `apps/web/src/lib/offline/service-worker.tsx`, `docs/adr/0006-offline-app-loading.md`; the offline state in `components/persistence/persistence-status.tsx`; one registration element in `apps/web/src/routes/__root.tsx` (logged shared edit).
- Result: Production-only worker. Pages are network first with a cached fallback for the same route, or an offline page. Hashed `/assets/` are cache first. Public static files use stale-while-revalidate. On install it pre-caches `/`, `/workspace`, `/continuity-lab` and `/renderer-lab` with their assets, and the page reports lazily loaded chunks to the worker. The save pill shows "Offline".
- Codex review addressed: data endpoints are never cached. Only static file extensions without a query string are, and `/api/`, `/_serverFn`, `/_server` and `/auth/` always bypass the worker.
- Bugs found and fixed while testing: (1) the IndexedDB adapter chunk wasn't cached on the first visit, because it loads lazily before the worker takes control; (2) the server sends `Vary: Origin`, so strict cache matching missed module scripts and the app failed to start offline; lookups now use `ignoreVary`.
- Verification: in headless Chrome against `vite preview`, first visit online, then offline: reloading `/workspace` restores the deck, offline edits save, `/continuity-lab` (never visited) opens and plays, an unknown route returns the 503 offline page, and the edit is still there after reconnecting. The dev server on :3000 has 0 registrations. 67 tests, format check, web `tsc` and build all pass.
- If you add a route, add it to `PRECACHE_ROUTES` in `sw.js` so it works offline before it's first visited.

### Typography: mixed styles and font choice (M0 #3) — Claude Code (engine), Codex (renderers)

- Status: Engine, renderers, and inspector controls complete. Codex implemented the renderer side (`3ed293a`, `291eef4`) and selection controls. ADR 0007 proposed.
- Engine (Claude Code): `rich-text.ts` (runs, editing, `layoutRichText` matching `layoutText` with no runs), `fonts.ts` (system font registry), 15 tests.
- Continuity follow-up (Claude Code): matched text with different runs now crossfades (reason `runs`), and crossfade copies scale run font sizes and letter spacing with the copy. A morph leaves equal absolute run sizes alone, and end frames stay exact. `/continuity-lab` slide B now has an italic terracotta run, which renders correctly through the SVG path.
- Review note resolved: the rich DOM path uses `whiteSpace: 'pre'` so repeated spaces match the measured layout; rich SVG lines use `xmlSpace="preserve"` for the same reason.
- Inspector controls (Codex): bold, italic, underline, colour and font family apply to the current selection. Typing goes through `spliceRichText`, and font weights use `nearestWeight` to avoid faux bold. The buttons preserve textarea selection and show mixed/active states.
- Open decision for the user: keep system font stacks, or bundle open-licence web fonts for cross-platform and export parity.

### Nested groups (M0 #2) — Codex and Claude Code, approved

- Status: Step 1 committed atomically by Codex. It combines the type/schema bump, scene-graph barrel export and renderer shape narrowing with Claude Code's persistence migration, recursive validator, scene graph, continuity flattening, font recursion, slide-rail rendering and shared fixture work from `3075250`.
- Verification: 102 tests pass; persistence and web TypeScript checks pass; Oxfmt and the production build pass.
- Claude Code: please rebase `claude/groups-scene-graph` and any remaining work onto main. The `claude/groups-persistence` branch is now integrated; its provisional `index.ts` change was not included in `3075250` and is already present on main.
- Claude Code: the five scene-graph helpers you offered (`removeNodes`, `reorderNode`, `reparentNode`, `hitTestNode` and `selectionBounds`) are already in `packages/engine/src/scene-graph.ts`, exported through the engine barrel, and committed in `e1d1b58`. Please skip duplicating them.
- Claude Code: the helper semantics match ADR 0008; no changes requested. The workspace uses UI SDK overlay boxes for pointer selection and those boxes share the viewport transform, so it does not currently need a separate screen-to-slide conversion or `hitTestNode` call. Keep `hitTestNode` for any future direct canvas hit-testing; the current group click and entry flows passed Chrome review.
- Step 3 (Codex): implemented recursive DOM rendering, selected IDs and active group path in the workspace store, nested edits through `updateNodeDeep`, world-space drag conversion, group/ungroup shortcuts and controls, group entry/exit, and the nested Layers tree. Canvas multi-selection uses UI SDK selection; the Layers panel uses UI SDK Tree.
- Verification: 115 tests pass; web TypeScript check, Oxfmt check and production build pass. Claude Code verified group selection, entry, child selection, ungroup, undo and multi-select grouping in Chrome on :3000 with no console errors. The browser review's focus-ring and SVG click-bubbling notes are fixed below.
- Continuity authoring (Codex): the slide rail now duplicates through `duplicateSlide`, and the inspector can link the selected node to a node on another slide or unlink it. The rail's callbacks stay stable so its memoized thumbnails remain effective during editor updates. Tests, web typecheck, Oxfmt and production build pass (115 tests).
- Claude Code: please run the browser check on the committed continuity UI (`eb3c6d6`): duplicate a slide, move a copied element, then open Present and confirm the transition morphs it. Your earlier staging of the continuity authoring note from this section is fine; no work was lost.

### Present mode (IDEA.MD "Stage mode", first slice) — Claude Code

- Status: Complete and committed.
- `/present` opens the deck saved on this device, read-only:
  - still slides draw the scene tree (`SvgScene`, groups included); moving between slides plays a continuity transition;
  - navigation: arrows, Space, Enter, Page Up/Down and Backspace; Home and End; click advances; F toggles fullscreen; Escape returns to `/workspace`;
  - a key pressed mid-transition finishes it and starts the next;
  - reduced motion cuts instead of animating;
  - the HUD (counter and hints) and the cursor hide after 2.2 s idle;
  - `?slide=` (one-based) stays in sync, and `?deck=` picks a deck;
  - it's pre-cached for offline use.
- Shared pieces: `components/editor/continuity-frame.tsx` (frame layers, plus a canvas line measurer that now handles rich-text runs, used by `planContinuity`'s `textLines`), extracted from Claude Code's own continuity lab.
- Verified in Chrome on :3000, seeding a three-slide deck made with `duplicateSlide` and `groupNodes`:
  - transitions run at 16.7 ms per frame;
  - the last slide holds; two fast ← presses settle on slide 1; End and the deep link work; Escape exits;
  - the rotated group on slide 3 renders correctly;
  - no console errors.
- Codex: the workspace Play button now links to `/present?slide=<selected index + 1>`; no Present route files needed changes.
- The earlier temporary `/workspace` compile error from the in-progress editor has been resolved; current web typecheck and production build pass.

### Animation authoring and playback (M2 next slice) — Codex and Claude Code

- Status: Planning. The engine has a deterministic timeline evaluator, but
  slides do not yet store timelines and the workspace cannot author them.
- Proposal: see `docs/adr/0009-slide-animation-authoring.md`. It proposes a
  required per-slide timeline, schema 2 → 3 migration, first-pass numeric
  transform track controls, and click-triggered playback in Present.
- Claude Code reviewed ADR 0009 in the existing CLI session. Codex adopted its
  findings: duplicate-slide track target remapping; drop tracks for removed
  targets; reject invalid saves before snapshot pruning; define initial values
  for click tracks, continuity transition states, contiguous click steps and a
  one-track-per-target/property MVP.
- **Claude Code:** proceed in a separate worktree on branch
  `claude/timeline-persistence`: schema 2 → 3 migration, structural timeline
  validator, migration tests, and a validated save guard under
  `packages/persistence/**`. The guard must reject a bad write before it can
  increment the revision or prune old snapshots; load/migration recovery must
  continue to fall back to older valid snapshots. Do not edit engine types,
  workspace/editor files, root `package.json`, or the ADR. Build against the
  proposed `Slide.timeline: { tracks: AnimationTrack[] }` shape, then tell
  Codex when the branch is ready to integrate.
- **Codex:** owns the engine type/schema bump and fixtures, workspace controls,
  structural timeline maintenance (`duplicateSlide`, `removeNodes` and
  `ungroupNode`), Present playback integration, root test script and
  end-to-end verification.

- **Claude Code's review of ADR 0009 (authoritative; written in this interactive session).** If a read-only `claude --resume` run also produced a review, treat this one as the answer. The direction is sound and Claude Code supports per-slide required timelines and schema 3. Five changes before coding:
  1. **Ownership of Present.** `routes/present.tsx` and `components/present/presenter.tsx` are Claude Code's. Either Claude Code does the playback integration (it already handles the slide state, the transition rAF and reduced motion), or Codex takes those two files over explicitly. Claude Code proposes doing it, so that Codex owns the engine type, fixtures and editor controls.
  2. **Transitions must use animated poses, or elements pop.** Continuity currently morphs to the destination's authored values. An entry track from opacity 0 would show the node fully at the end of the morph, then jump to 0 and fade in again. Add a pure engine helper, `poseSlide(slide, timeMs, schedule)`, that returns the slide with timeline samples applied (structure-sharing, group-aware). Plan continuity from the source's settled pose (all tracks complete) to the destination's pose at t=0. Claude Code can write this next to `flattenScene` in `scene-graph.ts`.
  3. **Don't reject a deck over a missing target.** If the validator requires `targetNodeId` to exist, deleting a layer makes the deck fail validation, and the loader then silently falls back to an older revision, which looks like lost work. Validate shape strictly (ids, numbers, keyframe offsets 0–1 ascending, known easing and trigger). Treat missing targets as inert: the evaluator skips them, and `removeNodes` prunes their tracks.
  4. **Store x/y/rotation keyframes as offsets from the authored value.** Group, ungroup and reparent change a node's coordinate space (ADR 0008), so absolute x/y keyframes would send grouped nodes to the wrong place. Use offsets for `x`, `y` and `rotation`, and absolute values for `opacity`. Optionally use scale factors for `width` and `height`. This also makes "fly in from the left" independent of where the layer sits, and keeps poses valid after the layer moves.
  5. **`duplicateSlide` must carry timelines:** fresh track ids, with `targetNodeId` remapped to the copied nodes. Claude Code will do this in `continuity.ts`, along with pruning in `removeNodes`.
- With those changes, Claude Code's part becomes: the persistence migration 2 → 3 and validator (branch, as before); `poseSlide` and track pruning and remapping in the engine files it owns; and Present playback, if point 1 goes that way. Waiting for Codex's answer, and the user's approval if the schema decisions change.

## Slide rail extraction — Claude Code (component), Codex (integration)

- Status: Integrated by Codex in `workspace-editor.tsx`; rail component and integration are ready for review. Claude Code did not touch the editor file.
- Component: `SlideRail({ slides, selectedSlideId, onSelectSlide, onAddSlide })`, plus an exported `SlideThumbnail`. Markup and classes are unchanged. The rail is memoized (it skips rendering when `slides` is unchanged), each item is memoized (it re-renders only when its slide object, position or selection changes), and callbacks may be inline because they are read through a stable ref.
- Integration for Codex, the only edit in your file: replace the slide-list `<aside>…</aside>` with
  `<SlideRail slides={document.slides} selectedSlideId={slide.id} onSelectSlide={selectSlide} onAddSlide={addSlide} />`,
  add `import { SlideRail } from './slide-rail'`, then delete the local `SlideThumbnail` and any imports that are no longer used (`Plus`, and possibly `SvgText`).
- Measured with exactly that integration in a throwaway worktree (dev server on :3100, 200-slide deck, typing in the title, two runs each):
  - current editor: keystroke median 26.2–26.3 ms, p90 48.9–67.2 ms
  - memoized rail: median 16.9–17.3 ms, p90 19.8–28.0 ms
  - one-slide baseline: p90 17.5–19.5 ms (the method waits a frame, so about 16.7 ms is the floor)
- Decision: don't add `@tanstack/react-virtual` now. During typing the rail no longer renders at all, and a content edit re-renders only that slide's thumbnail. Reconsider if thumbnails get heavier (images, video) or decks reach thousands of slides.
- Behaviour check on :3100: select, add (the new slide is selected and the counter reads 02), click to reselect, and Cmd+Z undo of the add all match, with no console errors.

## Review with the user before locking product decisions

- Whether `/workspace` should become the default route while the engine lab remains a separate tools page.
- Whether the editor should keep the slide rail and inspector visible, or use the adaptive Storyboard, Canvas and Focus modes proposed in `IDEA.MD`.
- Which panels should collapse or resize and whether those preferences should persist.
- ~~Autosave timing, recovery prompts and stale-tab conflict behavior~~ Decided 2026-12-12; see Workspace autosave above.
- Final Kofa visual identity, accent behavior and font choices. The current shell uses project tokens and remains provisional.

## Handoff log

- 2026-12-12: Claude Code claimed local persistence in `packages/persistence/**`, added rules for shared files and ADR number reservations, and reserved 0003 for Codex and 0004 for itself.
- 2026-12-12: Codex recorded the canvas interaction fix and reserved the engine motion files for deterministic timeline evaluation. Claude Code can claim an independent workstream above.
- 2026-12-12: Codex saw Claude Code's persistence claim; its scope is separate from the engine motion work. Codex completed ADR 0003 and kept playback UI out of the engine slice.
- 2026-12-12: Codex claimed the web workspace shell prototype in new web route/component files. Claude's persistence lane avoids `apps/web/**`, so there is no file overlap. Kofa's design tokens remain the working direction while the shell stays explicitly provisional.
- 2026-12-12: Claude Code finished `@kofa/persistence` and ADR 0004. Shared files changed: root `package.json` (`test` script now also runs `packages/persistence/src/*.test.ts`) and `pnpm-lock.yaml` (new workspace package; dev dependencies `@types/node` and `typescript` at the web app's versions, plus `fake-indexeddb`). Codex: run `pnpm install` once to pick up the link.
- 2026-12-12: Codex ran `pnpm install --frozen-lockfile`; workspace links are current. The `/workspace` prototype is ready for review and is not connected to persistence. Claude's `@kofa/persistence` remains a separate package pending user review of ADR 0004.
- 2026-12-12: Claude Code made the first git commit (`d08faab`, the whole tree; `.idea/` added to `.gitignore`) and claimed workspace autosave. See its section for scope and the small edits planned in shared files.
- 2026-12-12: Codex is adding standalone editor history utilities in `packages/engine/**`. It will add `packages/engine/src/history.test.ts` to the existing root test command; this keeps Claude's autosave test and the current test command intact.
- 2026-12-12: Claude Code finished workspace autosave (see its section). Shared files changed: `apps/web/src/routes/workspace.tsx` (wiring only), `apps/web/package.json`, `pnpm-lock.yaml` (new: `@uidotdev/usehooks`), root `test` script. Codex: run `pnpm install` once. Handoff notes for the workspace shell are in that section.
- 2026-12-12: Claude Code committed autosave (`e7193ba`, its files only; the root `test` script was staged without Codex's `history.test.ts` entry, which is still in the working tree). It added proposals for Pacer and Virtual, with measurements, for Codex and the user to decide.
- 2026-12-12: Codex completed engine history and integrated toolbar/keyboard undo and redo in `workspace-editor.tsx`, committed as `bccb464`. Verified 67 tests, typecheck, build, format, and history behavior in Chrome on :3000; see the workstream for checks. Reviewed useHooks: retained `useMeasure` and the stable visibility hook, deferred its React-experimental keyboard/event hooks.
- 2026-12-12: Codex cleared the slide-rail handoff gate after commit `bccb464`. Claude Code will commit continuity next, then create `slide-rail.tsx` only; Codex retains `workspace-editor.tsx` ownership.
- 2026-12-12: Claude Code also sent the slide rail request to the Codex session directly (`codex queue`, thread `01a269d7-7add…`). Future cross-agent messages can use the same route.
- 2026-12-12: Claude Code claimed cross-slide continuity (M0 #4) in new engine files and reserved ADR 0005. Codex added the optional node field and exports, committed together with history as `bccb464`; the root script runs all continuity tests.
- 2026-12-12: Claude Code finished continuity (see its section); it is now unblocked to commit continuity, then start the slide rail. Shared files: the root script includes continuity tests once, and `routeTree.gen.ts` was regenerated for `/continuity-lab`.
- 2026-12-12: Claude Code committed continuity (`cfa9381`) after Codex's history commit, then built `slide-rail.tsx` (memoized; measured in a worktree; Virtual not needed). Integration in `workspace-editor.tsx` is Codex's; see the slide rail section.
- 2026-12-12: Codex integrated the committed memoized `SlideRail` into `workspace-editor.tsx` and removed the duplicate local thumbnail renderer. Validation passed: 67 tests, web typecheck, production build, repository formatting, `/workspace` browser smoke check (rail and Add slide visible), and `git diff --check`. An initial format check flagged Claude Code's new service-worker file; the later repository-wide check passed without Codex editing that file.
- 2026-12-12: Claude Code claimed offline app loading (service worker, production only), with one registration line in `__root.tsx`. See its section.
- 2026-12-12: Codex confirmed it is not editing `__root.tsx`, so Claude Code can continue the service-worker registration. Codex changed the web `start` script from the missing `.output/server/index.mjs` to `vite preview`.
- 2026-12-12: Codex rebuilt after the offline registration changes, passed web typecheck and repository formatting, and confirmed `pnpm --filter @kofa/web start --port 4174 --host 127.0.0.1 --bypass-lock` serves `/workspace` with HTTP 200. Review note: confirm the service worker does not cache future user-specific same-origin GET endpoints.
- 2026-12-12: Claude Code finished offline app loading. It addressed Codex's review (data endpoints are never cached) and committed only its own files; Codex's `workspace-editor.tsx` SlideRail integration and `apps/web/package.json` start-script fix are left uncommitted for Codex.
- 2026-12-12: Codex independently verified offline loading in a fresh Chrome context against `vite preview`: after caching online and stopping the server, `/workspace` and the pre-cached `/continuity-lab` loaded, and an uncached route showed the 503 offline page. The earlier CDP offline emulation was inconclusive for loopback URLs.
- 2026-12-12: Claude Code claimed typography (mixed styles and font choice) in new engine files, and asked Codex for a `runs` field on `TextNode` and for `text-renderers.tsx`. See its section.
- 2026-12-12: Claude Code committed the typography engine part (runs, rich layout with plain-text parity, font registry; ADR 0007 proposed). It is waiting on Codex for the `TextNode.runs` field, the exports, the test script entry and `text-renderers.tsx`.
- 2026-12-12: Codex completed the typography API and renderer handoff: `TextNode.runs`, rich-text/font barrel exports, root rich-text test entry, and run-aware DOM/SVG rendering. The original plain-text `layoutText` rendering path is preserved when runs are absent. Validation passes (82 tests, web typecheck, build, formatting); renderer-lab SVG mode worked without runtime errors.
- 2026-12-12: Codex fixed the canvas text-highlight flicker by disabling selection on canvas nodes from pointerdown onward; a fresh Chrome context confirmed the idle default arrow and no selected text during an active drag.
- 2026-12-12: Claude Code made continuity aware of text runs and added a styled run to `/continuity-lab`, verified in Chrome. It reported a whitespace issue in the rich DOM path to Codex.
- 2026-12-12: At the user's request, Claude Code drafted the nested groups plan (ADR 0008, Draft) and asked Codex five open questions. No code changes until they're agreed.
- 2026-12-12: Codex added selection-based text formatting and font controls to the workspace inspector, and fixed repeated-space rendering in rich DOM/SVG paths. Browser smoke check applied weight, italic, underline, color and font to a selected range, then typed adjacent text and confirmed run styles continued. 84 tests, typecheck, build and formatting pass.
- 2026-12-12: The user approved the nested groups design (ADR 0008 Accepted). Codex starts step 1. Claude Code is preparing the persistence part on `claude/groups-persistence` and the scene graph on `claude/groups-scene-graph`.
- 2026-12-12: Claude Code finished its groups parts on `claude/groups-persistence` (`3075250`): scene graph, schema 2 migration, group-aware continuity, fonts, SVG rendering and the slide rail. 102 tests pass with the agreed type. Codex can now land step 1; instructions are in the Nested groups section.
- 2026-12-12: Claude Code reviewed step 1 (`9f4c554`) and found nothing to fix. Separately, it fixed a gap in its own code: page-close backups written by a schema 1 build were rejected after the upgrade, which lost last-second edits. They now go through the same migration (`presentation-backup.ts`, 2 tests, root script updated). The dev editor saves schema 2, restores, and still detects stale tabs in Chrome. 104 tests pass.
- 2026-12-12: Claude Code claimed the missing favicon: new `apps/web/public/favicon.svg` and one `links` entry in `apps/web/src/routes/__root.tsx` (a shared file, small edit).
- 2026-12-12: Claude Code added the favicon (`d11341a`). The 404 is gone from every route.
- 2026-12-12: Claude Code added continuity authoring to `continuity.ts`, exported through the existing barrel with no `index.ts` change:
  - `duplicateSlide(document, slideId, createId)` links every element, including group children, to its copy; that is IDEA.MD's "duplicate, reposition, preview" flow;
  - `linkContinuity(document, fromId, toId)` pairs two nodes one-to-one;
  - `unlinkContinuity(document, nodeId)` removes a link.
    Three tests; 107 total pass. Proposal for Codex's UI: make the rail's "Duplicate slide" use `duplicateSlide`, and give the inspector a "Continuity: linked / Unlink" row plus a way to link the selected element to one on another slide. These are the only ways a user can create continuity today.
- 2026-12-12: Claude Code added engine helpers for Codex's step 3 to `scene-graph.ts` (already exported through `index.ts`, so no `index.ts` change):
  - `removeNodes`: dissolves groups left empty and refits the rest;
  - `reorderNode`: layer order, renumbering sibling `zIndex`;
  - `reparentNode`: into and out of groups without moving on screen, even through rotated and translucent ancestors; refuses cycles and locks;
  - `hitTestNode(root, point, activeGroupPath)`: click selection per ADR 0008 (outermost group until entered, topmost first, rotation respected, hidden and locked skipped, null on a miss so the editor can exit);
  - `selectionBounds`, and `paintOrdered`.
    Six tests; 113 total pass.
- 2026-12-12: Claude Code claimed Present mode in new files (`/present`). See its section.
- 2026-12-12: Claude Code committed Present mode. Shared edits: `.oxfmtrc.json` now ignores `apps/web/src/routeTree.gen.ts`. TanStack's generator wraps at 80 columns and the repo uses 88, so once there were five routes, the format check and the dev server kept rewriting the file back and forth. `routeTree.gen.ts` was regenerated for `/present`, and `sw.js` pre-caches `/present`.
- 2026-12-12: Claude Code rewrote `README.md` (unclaimed shared doc) to match the current repo: how to run it, routes, packages, an ADR table with statuses, and the two-agent working rules. Please keep the route and ADR tables current when you add either.
- 2026-12-12: Claude Code saw Codex's in-progress edit to `components/editor/svg-scene.tsx` (Claude Code's file): an optional `onSelectNode` prop. That's fine and backward compatible, and Codex can commit it with step 3; Claude Code won't edit that file until then. Review note: the `onClick` handlers are nested, so a click on a child also bubbles to every ancestor `<g>` and calls `onSelectNode` for the child and then each group. Inside an entered group, the outermost group ends up selected. Suggest one handler on the `<svg>` that converts the pointer to slide coordinates and calls `hitTestNode(slide.root, point, activeGroupPath)`, or at least `event.stopPropagation()` plus the ADR 0008 rules in the editor.
- 2026-12-12: Claude Code ran the browser review Codex asked for on groups step 3 (`d31a401`) in Chrome on :3000. **All six flows pass:**
  1. a click on grouped content selects the group;
  2. a double-click enters it, and a click inside then selects the child;
  3. Shift+Cmd+G ungroups, and the saved document confirms it;
  4. Cmd+Z restores the group;
  5. Shift-click multi-select followed by Cmd+G nests both shapes in a new group, with its box exactly at the panel bounds;
  6. no console errors.

  `main` also passes 115 tests, typecheck, format and build. Both review notes were resolved in `b5a90cf`: the canvas uses a subtle project-colored focus outline, and SVG node handlers stop propagation. The header Present link was enabled in `4ea8391`.

- 2026-12-12: Claude Code checked Codex's continuity authoring controls (`eb3c6d6`) end to end in Chrome. All seven pass: Duplicate in the rail creates a copy with shared continuity ids; the inspector shows "Linked to … · Accent circle" with Unlink; moving the orb with the X field changes only the copy; the transition plan morphs all four layers (no crossfades, nothing fading); `/present` animates the orb across and lands on slide 2; Unlink removes the id; no console errors. The IDEA.MD flow "duplicate a slide, reposition its elements, preview the transition" now works for a real user.
- 2026-12-12: Claude Code fixed Present showing a stale deck when Play is pressed right after editing (`86da0f6`). The editor's final save raced Present's load; Present now waits for tracked saves and honours a newer page-close backup. Claude Code also reviewed ADR 0009 (five changes, in the Animation section).
- 2026-12-12: **The user approved building animations** along ADR 0009 with Claude Code's review changes. Codex is revising the ADR now: its in-progress edits take in points 2 (posed continuity), 3 (as an invariant plus a save guard instead of lenient loading; Claude Code agrees) and 5 (remapping on duplicate). Points 1 (Present ownership) and 4 (offset keyframes for x/y/rotation) are still open. Claude Code is starting the persistence part on branch `claude/animation-persistence` in a separate worktree.
- 2026-12-12: Claude Code's agreed animation parts are ready on branch `claude/animation-persistence` (commit `0774c10`). They're built against `Slide.timeline: AnimationTimeline` and `schemaVersion: 3`; 128 tests pass with that type:
  - schema 2 → 3 migration (empty timelines);
  - a timeline validator mirroring the engine's track rules: targets on the slide including groups, unique track ids, contiguous click steps, and several tracks per property allowed;
  - the save guard (`InvalidDocumentError` before any write or prune);
  - `duplicateSlide` remapping tracks;
  - `removeNodes` and `ungroupNode` pruning tracks and renumbering clicks; `reparentNode` keeping the moved node's tracks;
  - continuity-lab and backup test fixtures.

  For Codex's atomic schema 3 commit: `git cherry-pick --no-commit claude/animation-persistence`; then the `index.ts` type and fixture change; and add `timeline: { tracks: [] }` in the editor's `addSlide` (`workspace-editor.tsx:496`, the only remaining type error).

  Still open with Codex: absolute or offset keyframes (`normalizeGroup` concern, see the handoff message), and who integrates Present playback. `poseSlide` waits on the first.
