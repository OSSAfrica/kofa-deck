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
4. **Motion — complete for the first authoring slice.** Schema 3 stores
   per-slide tracks; the workspace can author them; Present plays entry and
   click-triggered tracks with continuity and reduced-motion support. See ADR 0009. A dedicated timeline scrubber and canvas preview remain follow-up work.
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

## Completed slice — saved animation authoring and playback

1. Schema 3 timelines, the 2 → 3 migration, save validation and track cleanup
   are integrated.
2. The workspace inspector can add and edit x/y/rotation/opacity tracks.
3. Present playback consumes click steps before advancing, starts each timeline
   after continuity settles, and supports reduced motion.
4. The author-to-Present flow was browser checked; migration and persistence
   recovery are covered by tests.

Implementation details and agent ownership are in
[`docs/adr/0009-slide-animation-authoring.md`](docs/adr/0009-slide-animation-authoring.md)
and [`docs/agent-coordination.md`](docs/agent-coordination.md).

## Completed slice — motion, lists and a deck library

1. Schema 4 (ADR 0011):
   - bulleted and numbered lists, with engine-placed markers;
   - per-slide and deck-wide transitions (Push, Cover, Fade, None, Smart move);
   - exit animations, played after the last click and before the transition;
   - visual scale for Grow and Shrink.
2. The simple-by-default editor (ADR 0012):
   - Design, Layers and Animate tabs on resizable sidebars;
   - Enter and Exit animation cards with an on-canvas preview;
   - a draggable animation order and a draggable slide rail.
3. The deck library (ADR 0013): a home screen with create, open, rename, duplicate, present and delete. Each deck has its own URL (`/deck/<id>`), and the sample deck appears on first run.
4. Browser-checked end to end: Home, then a new deck, a list, an entrance and an exit, a transition, Present, and back.

## Next

- **Custom cursors**, as part of the visual identity, while preserving the default pointer when nothing is selected.
- **Charts and data visualization**, starting with a small set of editable chart types and local data; IDEA.MD marks charts and diagrams as P0.
- **Timeline scrubbing**, so animation can be inspected and adjusted without repeatedly entering Present mode.

Recently completed after the first product slice: nested groups, image insertion and offline asset storage, the shape and sticky-note library, PDF and image export, canvas snapping, editor copy/paste/duplicate and nudge shortcuts, context menus, and multi-selection alignment.

## Deferred

- Desktop packaging and native APIs.
- Mobile companion.
- Cloud accounts, hosted sync and multiplayer.
- AI generation and provider configuration.
- PowerPoint export.
- TanStack Oracle until the core editor and playback flows stabilize.
