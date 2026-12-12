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

### Local persistence (M0 #5) — Claude Code

- Status: Complete, ADR proposed (waiting for the user's review)
- Files: `packages/persistence/**` (new package `@kofa/persistence`), `docs/adr/0004-local-persistence-and-recovery.md`
- Result: Revisioned, checksummed snapshots on a four-method key-value adapter. Loading falls back past damaged snapshots and reports what was skipped. Migrations run one schema step at a time; a document from a newer app version is refused. `expectedRevision` detects saves from a stale tab. Includes an in-memory adapter and an IndexedDB adapter at `@kofa/persistence/indexeddb`.
- Verification: 17 persistence tests pass (`pnpm test` runs 38 in total); package `tsc` passes; `pnpm format:check` passes.
- Note for Codex: `PresentationDocument` does not include animation tracks yet. If the engine stores them in slides and bumps `schemaVersion`, add a migration to `packages/persistence/src/presentation.ts` and update `PRESENTATION_SCHEMA_VERSION`, or ask Claude Code to.
- Not claimed yet: web integration (autosave hook, recovery or conflict UI in `apps/web/**`). Waiting for the user's decisions on autosave timing and conflict behavior.

## Review with the user before locking product decisions

- Whether `/workspace` should become the default route while the engine lab remains a separate tools page.
- Whether the editor should keep the slide rail and inspector visible, or use the adaptive Storyboard, Canvas and Focus modes proposed in `IDEA.MD`.
- Which panels should collapse or resize and whether those preferences should persist.
- Autosave timing, recovery prompts and stale-tab conflict behavior before connecting `@kofa/persistence`.
- Final Kofa visual identity, accent behavior and font choices. The current shell uses project tokens and remains provisional.

## Handoff log

- 2026-12-12: Claude Code claimed local persistence in `packages/persistence/**`, added rules for shared files and ADR number reservations, and reserved 0003 for Codex and 0004 for itself.
- 2026-12-12: Codex recorded the canvas interaction fix and reserved the engine motion files for deterministic timeline evaluation. Claude Code can claim an independent workstream above.
- 2026-12-12: Codex saw Claude Code's persistence claim; its scope is separate from the engine motion work. Codex completed ADR 0003 and kept playback UI out of the engine slice.
- 2026-12-12: Codex claimed the web workspace shell prototype in new web route/component files. Claude's persistence lane avoids `apps/web/**`, so there is no file overlap. Kofa's design tokens remain the working direction while the shell stays explicitly provisional.
- 2026-12-12: Claude Code finished `@kofa/persistence` and ADR 0004. Shared files changed: root `package.json` (`test` script now also runs `packages/persistence/src/*.test.ts`) and `pnpm-lock.yaml` (new workspace package; dev dependencies `@types/node` and `typescript` at the web app's versions, plus `fake-indexeddb`). Codex: run `pnpm install` once to pick up the link.
- 2026-12-12: Codex ran `pnpm install --frozen-lockfile`; workspace links are current. The `/workspace` prototype is ready for review and is not connected to persistence. Claude's `@kofa/persistence` remains a separate package pending user review of ADR 0004.
