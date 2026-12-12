# Implementation plan

Desktop packaging stays deferred. The active target is the web workspace and
its browser-based presentation engine, using pnpm workspaces without
Turborepo.

## M0 — Foundations and experiments

1. **Renderer comparison — complete for the first editor slice.** The shared
   scene fixture renders through recursive DOM and SVG paths. The workspace
   edits through DOM overlays; SVG is used for thumbnails, playback and the
   renderer lab. Typography layout is shared across both renderers.
2. **Document and geometry — complete for fixed-ratio slides.** The versioned
   schema supports nested groups, local coordinates, immutable deep updates,
   world bounds and transforms, pan, zoom, grouping, reparenting and undo.
   Responsive layouts remain future work.
3. **Typography — complete for the first editor slice.** Rich-text runs,
   font selection, measurement-driven layout and inspector formatting are
   implemented. Bundled fonts and export parity remain open.
4. **Motion — evaluator and continuity complete; authoring integration next.**
   Deterministic numeric timelines and cross-slide continuity are implemented.
   The next slice persists per-slide tracks, lets users author a basic track,
   and plays click-triggered animations in Present mode. See ADR 0009.
5. **Local persistence and offline use — complete for the web slice.**
   IndexedDB snapshots, schema migration, recovery, autosave, conflict
   handling and production offline loading are implemented.
6. **Architecture decisions — initial web architecture established.** The
   repo uses TanStack Start, pnpm workspaces, a framework-independent engine,
   Zustand for transient editor state and versioned local documents. Desktop,
   cloud collaboration, licensing and CRDT choices remain open.

## First useful product slice — implemented, still a prototype

The web workspace supports local editing of text and shapes, rich-text
formatting, nested groups, layer selection, undo/redo, duplicate-slide
continuity authoring, autosave and offline reopening. Present mode plays
cross-slide continuity. This is a functional vertical slice, not yet the full
professional editor described in `IDEA.MD`.

## Next slice — saved animation authoring and playback

1. Add `AnimationTimeline` to each slide and migrate document schema 2 to 3.
2. Add simple selected-layer controls for a numeric property, start/end values,
   duration, easing and `on-enter` or `on-click` trigger.
3. Apply evaluated samples in Present mode without mutating the saved scene.
   Forward input consumes pending click-trigger steps before changing slides;
   direct navigation and reduced-motion behavior must remain predictable.
4. Verify migration, invalid/missing targets, exact start/end frames, click
   sequencing, continuity transitions, undo/redo and storage recovery.

Implementation details and agent ownership are in
[`docs/adr/0009-slide-animation-authoring.md`](docs/adr/0009-slide-animation-authoring.md)
and [`docs/agent-coordination.md`](docs/agent-coordination.md).

## Deferred

- Desktop packaging and native APIs.
- Mobile companion.
- Cloud accounts, hosted sync and multiplayer.
- AI generation and provider configuration.
- PowerPoint and PDF export.
- TanStack Oracle until the core editor and playback flows stabilize.
