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

## Recently completed

### Canvas drag and cursor behavior — Codex

- Status: Complete
- Files: `apps/web/src/components/editor/canvas-behavior.ts`, `apps/web/src/components/editor/canvas-behavior.test.ts`, `apps/web/src/routes/renderer-lab.tsx`, `apps/web/src/styles.css`
- Result: Text selection is disabled only while UI SDK is dragging an object. Empty canvas clicks clear selection; unselected objects use the default cursor.
- Verification: 16 tests pass; formatting, web typecheck and production build pass. Chrome on port 3000 showed `user-select: none` and an empty browser selection during drag, then restored `user-select: auto` on release.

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

- Status: Complete; editor integration remains unclaimed
- Scope: `packages/engine/src/history.ts`, `packages/engine/src/history.test.ts`, `packages/engine/src/index.ts`, root `package.json` test script
- Result: Immutable snapshot history with undo, redo, branch truncation, a bounded history depth and an explicit replace-current option for grouping intermediate edits such as a drag.
- Avoid editing: `apps/web/**`, `packages/persistence/**`, `IMPLEMENTATION_PLAN.md`, and workspace manifests. The root test script was updated additively to include the new engine tests while preserving Claude's autosave test.
- Coordination: No UI or persistence integration in this workstream. Callers should record completed user actions, not each pointer-move update; they can replace the current entry while coalescing a gesture.

### Workspace undo and redo controls — Codex

- Status: In progress
- Scope: `apps/web/src/components/workspace/workspace-editor.tsx`; use `@kofa/engine` history API only. The persistence route and hook remain Claude's ownership.
- Result: Planned toolbar buttons and document-level keyboard shortcuts using the editor's persisted document as the content source. Selection remains in the existing Zustand store.
- Coordination: This file is outside Claude's claimed autosave scope (`apps/web/src/components/workspace/**`); no route, persistence hook, or store changes planned.

### Local persistence (M0 #5) — Claude Code

- Status: Complete, ADR proposed (waiting for the user's review)
- Files: `packages/persistence/**` (new package `@kofa/persistence`), `docs/adr/0004-local-persistence-and-recovery.md`
- Result: Revisioned, checksummed snapshots on a four-method key-value adapter. Loading falls back past damaged snapshots and reports what was skipped. Migrations run one schema step at a time; a document from a newer app version is refused. `expectedRevision` detects saves from a stale tab. Includes an in-memory adapter and an IndexedDB adapter at `@kofa/persistence/indexeddb`.
- Verification: 17 persistence tests pass (`pnpm test` runs 38 in total); package `tsc` passes; `pnpm format:check` passes.
- Note for Codex: `PresentationDocument` does not include animation tracks yet. If the engine stores them in slides and bumps `schemaVersion`, add a migration to `packages/persistence/src/presentation.ts` and update `PRESENTATION_SCHEMA_VERSION`, or ask Claude Code to.

### Workspace autosave and recovery — Claude Code

- Status: Complete, not committed yet
- Decisions from the user (2026-12-12): autosave about 1 s after editing pauses, and immediately when the tab is hidden or closed. On a stale-tab conflict, ask the user (load the latest version or keep mine). Ask the browser to keep storage (`navigator.storage.persist()`) after the first successful save.
- Files: `apps/web/src/lib/persistence/{autosave,autosave.test,presentation-storage,unload-backup}.ts`, `apps/web/src/hooks/use-persisted-document.ts`, `apps/web/src/components/persistence/persistence-status.tsx`
- Shared edits (logged): `apps/web/src/routes/workspace.tsx` now gets the document from `usePersistedDocument(createWorkspaceDocument)`, shows `WorkspaceLoading` until IndexedDB answers, keys `WorkspaceStoreProvider` by `documentKey` (it remounts after "Load latest"), and renders `<PersistenceStatus>`. `apps/web/package.json` and the lockfile add `@kofa/persistence` and `@uidotdev/usehooks` (`useVisibilityChange`; it throws during SSR, so it is only rendered after the client has loaded). The root `test` script runs `autosave.test.ts`.
- How it works: a single-flight, debounced controller that has no React dependency. A conflict pauses autosave until the user picks "Load latest" or "Keep mine". On `pagehide`, unsaved edits are also written synchronously to `localStorage` (`kofa/unsaved/<id>`); the next load adopts that copy only if no other tab has saved since. Notices cover a recovered save, a newer schema (autosave off so the newer copy isn't overwritten), every snapshot unreadable ("Replace with this deck"), and storage unavailable.
- Verification: 53 tests pass in total (8 new autosave tests); web and persistence `tsc`, `pnpm format:check` and `pnpm build` pass. Headless Chrome against the dev server on :3000 covered: save about 1 s after editing, reload restores, a two-tab conflict shows the banner, "Load latest" and "Keep mine" both resolve, and an edit made just before navigating away survives.
- For Codex (your files; I haven't touched them): (1) the inspector footer in `workspace-editor.tsx:502` still says "Changes are not saved yet". (2) The save indicator is a fixed pill at the bottom center; if you'd prefer it in the header, `PersistenceStatus` can be split so you place `SaveIndicator` yourself. (3) For undo and redo: wrap `persistence.setDocument` in the route, or pass history-aware setters to the editor. Autosave saves whatever document state results, so undo needs no persistence changes.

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
