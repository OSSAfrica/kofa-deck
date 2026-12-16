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
3. **Typography — implemented; portability review remains.** Rich-text runs,
   font selection, measurement-driven layout, inspector formatting, bundled
   core fonts and an on-demand catalogue are implemented. Offline catalogue
   loading and typography parity across editor, Present and export still need
   end-to-end review.
4. **Motion — authoring and playback implemented.** The versioned document
   stores per-slide tracks; the workspace authors entry and exit motion; Present
   plays click-triggered timelines with continuity and reduced-motion support.
   The Animate panel includes timeline scrubbing and an on-canvas preview. See
   ADRs 0009 and 0011.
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

## Recently completed — P0 authoring

- Marquee selection and canvas panning, including additive selection.
- Scrubbable animation timelines with a live canvas preview.
- Schema 14 solid and gradient fills for shapes, sticky notes and slide
  backgrounds, rendered through editing, Present, thumbnails and export.
- Deck-wide 16:9, 4:3, 9:16 and custom slide sizes, with composition fitting
  carried through editing, Present, thumbnails and export.

See ADRs 0024 and 0025 and the completion notes in
[`docs/agent-coordination.md`](docs/agent-coordination.md).

## Next

- **Create-to-present reliability pass (in progress):** Modern Web Guidance
  browser checks passed for deck creation and reload persistence, chart
  insertion and Present rendering, keyboard navigation with reduced motion,
  gradients, standard 16:9 / 4:3 / portrait sizing, PDF and image export, and
  offline Present loading. At 320px the chart data table scrolls in its named,
  keyboard-operable region without causing page overflow. Editor landmark and
  table semantics were improved during the pass. Custom 1200×800 dimensions
  were verified through editing, Present and PDF export. None, Fade, Push,
  Cover and Smart move were selected in the editor and played through in
  Present. Chart resize hit areas remain 24×24 CSS px when zoomed out and
  44×44 for coarse pointers; a narrow-screen drag was verified. The editor and
  SVG Present/export paths share measured text layout. Plain text preserves
  the whitespace used by measurement, export waits for font-based layout, and
  canvas font metrics have a browser-safe fallback. A visual cross-browser
  typography comparison remains. Fix issues found along the flow.
- **Typography portability:** confirm downloaded catalogue fonts remain
  available offline and match between the editor, Present and export.
- **Responsive presentations (POC-06, now in progress):** establish responsive
  stack/grid semantics, a pure viewport-width resolver, per-slide layout
  controls and read-only mobile/tablet/desktop preview without changing saved
  freeform geometry. Present mode now reflows opted-in slides to the browser
  width and supports vertical scrolling. One-click Auto layout now infers
  reading order, stacks content below desktop width, scales text for narrower
  screens, and preserves the authored desktop composition. Users can mark
  individual objects or groups hidden on mobile, tablet or desktop. Next add
  manual per-viewport layout so users can override mobile, tablet and desktop
  geometry independently. Follow with constraint editing,
  fixed-to-responsive conversion and responsive export. Transitions across
  responsive slides currently navigate directly; add layout-aware transitions
  after responsive geometry is editable. Require predictable, reversible
  reflow without content loss.
- **Media workflows:** after the responsive layout slice, add real
  import/source connections and video support.
- **Later AI phase — custom interactive slide elements:** working label
  “Studio Blocks” (product name open). Users can choose a curated starting
  point or describe an element such as a puzzle, carousel, sound experience or
  mini-game. The agent reports progress, creates an editable result with a
  contextual design panel, and supports refinement through controls or the
  agent. Build from validated primitives; keep every change inspectable and
  undoable.

The earlier cursor, chart-catalog, data-dock and micro-interaction milestones
are complete. Other completed work includes nested groups, images and offline
asset storage, shapes and sticky notes, tables, snapping, clipboard and nudge
shortcuts, context menus, multi-selection alignment, element rotation, themes,
PDF/image export, timeline scrubbing, marquee selection, gradient fills and
custom slide sizes.

## Presentation workflow ideas to revisit

These are candidate patterns from presentation-product research, not committed roadmap items or requirements to match another product.

### Useful workflow patterns

- **Searchable slide gallery:** browse reusable slide compositions by purpose and content type, such as data, diagrams, comparisons and people.
- **AI creation flow:** accept a prompt and optional source files, then show a numbered outline users can review before generating designed slides.
- **Contextual slide editing:** show controls that fit the selected content, such as format and icon choices on a data visualization.
- **Live theme editing:** edit theme colors and separate heading, title and body fonts beside a live slide and deck preview.
- **Contextual image editing:** make image replacement, removal and crop or adjustment controls easy to find near the selected image.
- **Team workflows:** version history, viewer analytics, centralized assets, permissions, presenter videos and shared libraries are possible later capabilities; they require a clear collaboration and sharing model.

### Kofa fit and suggested order

1. **Finish responsive layouts, then build a searchable layout gallery.** Start with one-click Auto layout for smaller screens, using the visual reading order and content-aware text sizing while preserving the authored desktop composition. Next add manual per-viewport overrides for mobile, tablet and desktop. Then use the stack/grid semantics as a foundation for curated, editable starting layouts. Let people search by purpose and content type, preserve a freeform path, and make every inserted layout easy to edit.
2. **Improve content-aware layout behavior.** Continue the responsive POC with constraints and text-aware sizing beyond Auto layout before promising automatic resizing for every content type. Make reflow predictable and reversible, and preserve the authored freeform composition.
3. **Make chart creation easier with imported data.** Charts and tables already exist; explore importing spreadsheet data and placing it into an editable chart. Prompting with source files is a useful later extension, not a reason to couple AI to chart editing.
4. **Extend themes into reusable brand kits.** Presentation styles already exist. A future workspace-level kit could include logos and named color/font roles, then apply them across a deck or a shared team's decks. This depends on shared workspace storage.
5. **Build on existing media controls.** Image import, crop and replacement foundations exist. Improve source discovery and replacement before considering generated-image providers; keep licenses and offline behavior clear.
6. **Add AI outline-to-deck and focused rewrite tools in the later AI phase.** Let users provide a prompt and optional source files, review and revise the outline, then generate editable slides. AI should use the same document operations as people, explain its changes, and keep edits reviewable and undoable. Provider choice, privacy and source attribution need decisions first.
7. **Defer hosted team capabilities until collaboration foundations are planned.** Comments, simultaneous editing, permissions, shared libraries and cloud version history depend on hosted storage, identity and conflict handling. Viewer analytics and embedded presenter video should follow a clear sharing workflow and privacy model.

Kofa already has animation authoring and playback, transitions, themes, chart/table editing, image crop, local asset storage and responsive layout work in progress. Treat these ideas as workflow inspiration; speed and quality claims are not product requirements.

## Deferred

- Desktop packaging and native APIs.
- Mobile companion.
- Cloud accounts, hosted sync and multiplayer.
- AI generation and provider configuration, including Studio Blocks.
- PowerPoint export.
- TanStack Oracle until the core editor and playback flows stabilize.
