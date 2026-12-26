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
- 0008: Claude Code and Codex, nested groups (accepted)
- 0010: Claude Code, font delivery
- 0011: Codex and Claude Code, lists and per-slide transitions (schema 4)
- 0012: Claude Code and Codex, simple-by-default editor (draft)
- 0017: Codex, shape library and properties (accepted)
- 0018: Codex, editable charts (accepted)
- 0019: Codex, chart variants, reveal motion and data editor sizing (accepted)
- 0026: Codex, image appearance and links (accepted)
- 0028: Codex, responsive stack and grid semantics (draft)
- 0030: Claude Code, accounts and opt-in cloud decks

## Recently completed

### Popups over resize handles, and Enter in search — Claude Code

- Status: Complete
- Files: new `apps/web/src/lib/popup-container.ts`, `apps/web/src/components/ui/color-picker.tsx`, `apps/web/src/components/workspace/{canvas-context-menu,canvas-zoom,command-palette,slide-rail,table-strips}.tsx`, `apps/web/src/components/workspace/panels/chart-data-panel.tsx`, this note
- Result: Popups that open inside the workspace's `Resizable` groups render into the body, because a resize handle takes presses near its line from anything inside its group. Give any new popup in the slide rail, canvas or bottom docks `container={popupContainer()}`. Search highlights the best match once there is a query, so Enter runs it.
- Verification: Web TypeScript, formatting, production build and all 348 tests pass. Compared with the live site in Chrome.

### Tab-separated spreadsheet import for charts — Codex

- Status: Complete
- Files: `apps/web/src/lib/charts/chart-definition.ts`, `apps/web/src/components/workspace/chart-picker.tsx`, `apps/web/src/components/workspace/panels/chart-data-panel.tsx`, `docs/adr/0018-editable-charts.md`, this note
- Result: Chart creation and data replacement accept CSV and tab-separated spreadsheet files. The parser detects the delimiter from the header row, preserves quoted cells, and retains the existing row, column, and numeric validation. The import panel explains the expected columns and clears file selections so the same file can be retried. No document schema change was needed.
- Verification: Web TypeScript, Oxfmt, and `git diff --check` pass. Tests were not run.

### Media browser push transitions — Codex

- Status: Complete
- Files: `apps/web/src/components/workspace/media-picker.tsx`, `apps/web/src/components/workspace/icon-set-browser.tsx`, `apps/web/src/components/workspace/illustration-pack-browser.tsx`, new `apps/web/src/components/workspace/directional-presence.tsx`, `apps/web/src/styles.css`, this note
- Result: A shared transition places outgoing and incoming media views edge-to-edge on one moving track, so they push each other through the clipped viewport without overlapping. Stable keyed panel identities preserve section state while the panels reorder for reverse navigation, avoiding remount flashes. Track CSS is scoped to direct children so nested horizontal More views keep their own axis; the setup offset is applied without transition, and only the actual slide animates. Main sections move vertically by navigation order; sticker groups and icon/illustration collections move horizontally, with back navigation reversing direction. Reduced motion skips movement and clears the outgoing view immediately.
- Verification: Web TypeScript, production build, all 290 tests, formatting, and `git diff --check` pass. Browser checks confirmed forward and backward movement for Images → Illustrations, Giphy → Unsplash, Videos → Images, Icon sets → Giphy, Stickers → Icon sets, and Illustrations → Images. Icon, sticker, and illustration More/back views were also checked; computed coordinates confirmed both panels travel together and the outgoing panel is removed after arrival.

### Enter/Exit animation tab transitions — Codex

- Status: Complete
- Files: `apps/web/src/components/workspace/panels/animate-panel.tsx`, `apps/web/src/styles.css`, this note
- Result: Enter and Exit panels share one clipped grid cell and slide a full panel width according to UI SDK activation direction, pushing the previous panel offscreen with no fade. The 200 ms ease-in-out transition matches the active tab chip. Initial placement does not animate, and reduced-motion preferences suppress translation.
- Verification: Web TypeScript check, formatting, and `git diff --check` pass. Browser interaction was not checked.

### Shared sliding selection indicators — Codex

- Status: Complete
- Files: `apps/web/src/components/workspace/responsive-layout-controls.tsx`, `apps/web/src/components/workspace/panels/panel-parts.tsx`, `apps/web/src/components/workspace/panels/animate-panel.tsx`, `apps/web/src/styles.css`, this note
- Result: The responsive preview widths now use the shared sliding segmented highlight. Animate → Enter/Exit uses UI SDK `TabsIndicator` with the same spatial selection treatment and phase colors; the indicator honors reduced motion and skips its initial placement transition.
- Verification: Web TypeScript check, formatting, and `git diff --check` pass. Browser interaction was not checked.

### Settings page — Codex

- Status: Complete
- Files: `apps/web/src/routes/settings.tsx`, `apps/web/src/components/settings/settings-page.tsx`, `apps/web/src/components/workspace/workspace-editor.tsx`, `apps/web/src/routeTree.gen.ts`
- Result: Added a responsive settings page with Appearance, Editor, and Storage sections. Theme preference and advanced editor controls use existing persisted settings. The editor header now uses a home icon to open Settings with the current deck ID; Settings returns to that deck and provides a separate link to all presentations.
- Verification: Web TypeScript check, production build, formatting, and `git diff --check` pass. Tests were not run.

### Workspace move picker — Codex

- Status: Complete
- Files: `apps/web/src/components/home/deck-library.tsx`
- Result: “Move to workspace” is a submenu with three quick choices and a “More…” action. The action opens a searchable dialog listing all workspaces.
- Verification: Web TypeScript check, production build, formatting, and `git diff --check` pass. Tests were not run.

### Media dialog empty-state illustration — Codex

- Status: Complete
- Files: `assets/illustrations/prompts/media-empty.json`, `assets/illustrations/source/media-empty.png`, `apps/web/public/illustrations/media-empty.png`, `apps/web/src/components/workspace/media-empty-illustration.tsx`, `apps/web/src/components/workspace/media-picker.tsx`, this note
- Result: Added an original transparent matte-clay media tray illustration using Kofa's cream, forest green and terracotta palette, guided by the shared illustration prompt pattern and Alta/Pragxi style references. It appears for empty image/sticker libraries and unavailable media integrations; search misses retain concise messages. Empty libraries, icon searches and library errors now center their content vertically within the available dialog space. Removing an item from the local media library asks for confirmation and explains that slides already using it are unchanged. The 1254px RGBA master is 992 KiB; the 384px RGBA UI export is 96 KiB. Exact prompt and source/export paths are recorded in the JSON manifest.
- Verification: Web TypeScript, formatting and `git diff --check` pass. The exported PNG was visually inspected for crop and transparent margins. Tests and browser interaction were not run.

### Sticker pack import and creator guide — Codex

- Status: Complete
- Files: `apps/web/src/lib/assets/sticker-packs.ts`, `apps/web/src/lib/assets/media-library.ts`, `apps/web/src/components/workspace/media-picker.tsx`, new `docs/design/sticker-packs.md`, this note
- Result: Media → Stickers imports ZIP packs with a root manifest, groups imported assets by pack, shows source/license metadata, and includes a downloadable starter ZIP plus format guidance. Supports static and animated raster formats and constrained SVG animation; deletes remove the item from its pack. ZIP expansion, file count, path, manifest URL and SVG resource checks are enforced. AssetPolish's bundled CC0 pack is recorded separately below.
- Verification: Web TypeScript, formatting and `git diff --check` pass. Tests and browser interaction were not run.

### Sticker library pack previews — Codex

- Status: Complete
- Files: `apps/web/src/components/workspace/media-picker.tsx`, this note
- Result: The Stickers tab puts “My uploads” first. Each sticker collection previews four cards and has a More view with the full filtered collection and an All stickers back action, using the same horizontal transition as the icon and illustration browsers. Pack rows link the creator name to the source and show the license.
- Verification: Web TypeScript, formatting and `git diff --check` pass. Tests and browser interaction were not run.

### Editor command palette and tool shortcuts — Codex

- Status: Complete
- Files: new `apps/web/src/components/workspace/command-palette.tsx`, `apps/web/src/components/workspace/workspace-editor.tsx`, `apps/web/src/components/workspace/media-picker.tsx`, `apps/web/src/components/workspace/chart-picker.tsx`, `apps/web/src/components/workspace/table-picker.tsx`, this note
- Result: Added a compact searchable UI SDK command palette opened by Mod+K, with Kbd shortcut caps, keyboard navigation and a nested shape page. S opens the palette directly to shapes; choosing a shape or sticky note inserts it. T activates a text cursor and click-to-place editing on the slide; V exits text mode. The palette also opens media/chart/table pickers and runs title/text insertion, slide, copy/paste, selection, group, delete, undo and redo commands. Follow-up remounts the list at its initial scroll position on open/page changes, removes hidden empty-state spacing, and sends dialog focus to the search input, avoiding a focus ring on the back button.
- Verification: Web TypeScript, production build, formatting and `git diff --check` pass. Chrome DevTools was unavailable because Chrome is not running with remote debugging enabled; browser interaction was not checked.

### Image blur and radius sliders — Codex

- Status: Complete
- Files: `apps/web/src/components/workspace/panels/panel-parts.tsx`, `apps/web/src/components/workspace/panels/image-panel.tsx`, this note
- Result: Image Blur and Rounded corners now use a shared slider plus editable numeric field, matching Opacity's layout and update behavior. Blur ranges 0–24; corner radius ranges 0–500 px. Values update live by slider and commit/clamp from text entry.
- Verification: Web TypeScript, formatting and `git diff --check` pass. Tests and browser interaction were not run.

### Slide-size cumulative shrink fix — Codex

- Status: Complete
- Files: `packages/engine/src/document-format.ts`, this note
- Result: Slide resizing now computes a deck-wide uniform scale from the current composition bounds and the fit ratio between the old and new slide formats. Aspect-ratio changes therefore use a reversible scale delta instead of repeatedly scaling against an underfilled page; objects remain centered around the slide center.
- Verification: Web and persistence TypeScript checks, formatting and `git diff --check` pass. Tests and browser interaction were not run.

### AssetPolish animated sticker pack — Codex

- Status: Complete
- Files: `apps/web/public/stickers/assetpolish-happy-motion/` (10 original animated SVGs), `apps/web/src/lib/assets/sticker-packs.ts`, `apps/web/src/components/workspace/media-picker.tsx`, `assets/stickers/NOTICE.md`, `assets/stickers/assetpolish-CC0.txt`, this note
- Result: Bundled AssetPolish's Happy Motion Stickers collection. On first opening Media → Stickers, the 10 CSS-animated SVGs are added to the user's local sticker library under a grouped pack with AssetPolish source and CC0 license metadata. Users can delete individual stickers; removed assets are not reinstalled. The official CC0 text and collection version are recorded in `assets/stickers/`.
- Verification: Web TypeScript and formatting pass; all 10 SVGs parse as XML, all contain animation styles, and `git diff --check` passes. Tests and browser interaction were not run.

### Developer-only Engine lab — Codex

- Status: Complete
- Files: `apps/web/src/components/home/deck-library.tsx`, `apps/web/src/routes/lab.tsx`, `apps/web/src/routes/renderer-lab.tsx`
- Result: Removed the Engine lab link from the library. The Engine lab and its renderer study now redirect to the library in production and remain available in development.
- Verification: Web TypeScript check, production build, formatting, and `git diff --check` pass. Tests were not run.

### Canvas drag and cursor behavior — Codex

- Status: Complete
- Files: `apps/web/src/components/editor/canvas-behavior.ts`, `apps/web/src/components/editor/canvas-behavior.test.ts`, `apps/web/src/routes/renderer-lab.tsx`, `apps/web/src/styles.css`
- Result: Text selection is disabled on canvas objects so the initial pointer gesture cannot flash a browser text highlight. Empty canvas clicks clear selection; unselected objects use the default arrow, while selected objects use the move cursor.
- Verification: Chrome on port 3000 confirmed default cursor on an unselected text node, `user-select: none`, and no selection changes during a drag. The canvas primitive suite covers drag state and movement; repository checks are being rerun after this CSS change.

## Active work

### Cloud decks (cloud slice 2) — Claude Code

- Status: In review from `feat/cloud-decks`; not deployed
- Files: `docs/adr/0030-accounts-and-cloud-decks.md`, `apps/web/cloudflare.config.ts`, `apps/web/drizzle/`, `apps/web/src/db/`, new `apps/web/src/lib/cloud/`, new `apps/web/src/routes/api/cloud/`, new `apps/web/src/components/cloud/`, `apps/web/src/lib/auth/`, `apps/web/src/components/home/deck-library.tsx`, `apps/web/src/hooks/use-persisted-document.ts`, `apps/web/src/lib/decks/open-deck.ts`, `apps/web/src/components/persistence/persistence-status.tsx`, `apps/web/src/components/account/account-section.tsx`, this note
- Scope: Save chosen presentations to an account and open them on another device. No sharing or collaboration.

### Accounts (cloud slice 1) — Claude Code

- Status: Merged (#38); not deployed
- Files: new `docs/adr/0030-accounts-and-cloud-decks.md`, `apps/web/cloudflare.config.ts`, `apps/web/drizzle.config.ts`, new `apps/web/drizzle/`, `apps/web/src/db/`, new `apps/web/src/lib/auth/`, new `apps/web/src/routes/api/auth/`, new `apps/web/src/routes/sign-in.tsx`, new `apps/web/src/components/account/`, `apps/web/src/components/home/deck-library.tsx` (header only), `apps/web/src/components/settings/settings-page.tsx` (account section only), `apps/web/package.json`, `pnpm-lock.yaml`, generated `routeTree.gen.ts`, this note
- Scope: Optional sign-in with Better Auth on D1. No presentation is uploaded in this slice.

### Christmas sample deck — Claude Code

- Status: Complete, not committed
- Files: new `apps/web/src/lib/decks/christmas.ts`, new `apps/web/src/lib/decks/builders.ts`, new `apps/web/src/lib/decks/sample-assets.ts`, `apps/web/src/lib/decks/showcase.ts` (move shared builders out only), `apps/web/src/lib/decks/library.ts`, `apps/web/src/components/home/deck-library.tsx` (seeding call only), `apps/web/test/lib/decks/`, new `apps/web/public/samples/christmas/`, `apps/web/src/components/present/presenter.tsx`, `NOTICE`, this note
- Scope: A second editable sample deck with real photo cutouts and animated stickers, seeded once per library. Sample images are copied into the on-device image store before the deck is saved. No schema change.
- Result: Eight slides, `kofa-christmas`, added once per library by `addChristmasSample` after its pictures are stored; a failed download saves nothing and retries on the next Home visit. Shared deck builders moved to `builders.ts`; the showcase deck is unchanged.
- Fix in `presenter.tsx`: on reflowed (phone and tablet) slides, x/y animation tracks had the layout shift added to them, so anything that slid in came to rest in the wrong place. Tracks are offsets and now play unchanged.
- Verification: Web TypeScript, production build, formatting and all 326 tests pass. Checked in headless Chrome: seeding, all slides in Present, six slides at phone width, the editor, Smart move and an eight-page PDF.

### Spreadsheet drop import and activity diagnostics — Codex

- Status: Complete
- Merged as PR #8 (`33802ce`)
- Files: `apps/web/src/components/workspace/workspace-editor.tsx`, `apps/web/src/components/workspace/chart-picker.tsx`, `apps/web/src/components/workspace/panels/chart-data-panel.tsx`, new `apps/web/src/components/workspace/spreadsheet-import-dialog.tsx`, new `apps/web/src/components/workspace/activity-log-dialog.tsx`, `apps/web/src/lib/charts/chart-definition.ts`, new `apps/web/src/lib/charts/spreadsheet-import.ts`, new `apps/web/test/lib/charts/spreadsheet-import.test.ts`, new `apps/web/src/lib/activity/activity-log.ts`, `docs/design/activity-diagnostics.md`, `docs/adr/0018-editable-charts.md`, this note
- Result: CSV, TSV and bounded XLSX imports work from canvas drop, the chart picker, and the chart data dock. The shared preview lists workbook sheets, validates chartability, and asks whether to replace data or add a chart when a file targets an existing chart. A local 200-event activity log provides stable help codes while excluding spreadsheet and slide content.
- Verification: Workspace formatting, web TypeScript, production build, and all 294 tests pass. Browser interaction was not run.

### WebMCP bring-your-own-agent editor tools — Codex

- Status: Merged as PR #9 (`bbd7f55`)
- Files: `apps/web/src/components/workspace/workspace-editor.tsx` (agent access controls in the right sidebar, tool callbacks adjacent to `addNode`), `apps/web/src/state/workspace-store.tsx`, new `apps/web/src/components/workspace/use-editor-agent-tools.ts`, `apps/web/package.json`, `pnpm-lock.yaml`, `docs/architecture/webmcp-bring-your-own-agent.md`, this note
- Scope: Opt-in, current-tab WebMCP access for the open presentation. Start with bounded read tools and reversible add/edit/resize/transition operations; route every document change through editor history and autosave. No remote MCP service or server-side AI.
- Shared dependency change: Added Google's React `use-webmcp-tool` integration and its types. This dependency and lockfile update belongs to this workstream.
- Verification: Required GitHub checks passed. Browser-agent execution from Dia Chat remains unverified.

### Responsive device-frame aspect ratio — Codex

- Status: Included in PR #13 (Claude Code) as commit `3bf06ce`
- Branch: `fix/responsive-preview-frame-ratio`
- Handoff (Claude Code, 2026-12-17/18): saved from the uncommitted checkout as local commit `0f0f61b`, then carried into `fix/responsive-layout-baseline` (PR #13) with a final message. The local branch `fix/responsive-preview-frame-ratio` can be deleted once #13 merges.
- Files: `packages/engine/src/responsive-layout.ts`, new `packages/engine/test/responsive-layout.test.ts`
- Scope: Preserve each device frame's physical width-to-height ratio when responsive layouts resize the frame group, including explicit minimum-height constraints.
- Verification: Two focused engine tests, web TypeScript, and production build pass.

### Responsive layout fixes — Claude Code

- Status: PR #13 open from `fix/responsive-layout-baseline`
- Files: `packages/engine/src/responsive-layout.ts`, `packages/engine/src/index.ts`, `packages/engine/test/responsive-layout.test.ts`, new `apps/web/src/lib/responsive/use-responsive-measurement.ts`, `apps/web/src/components/present/presenter.tsx`, `apps/web/src/components/workspace/workspace-editor.tsx` (responsive preview and frame choice only), `docs/adr/0028-responsive-layout-semantics.md`, this note
- Scope: Step 1 of the responsive review. Desktop output scales the authored slide. Flow layouts keep the size of shapes and illustrations, stack card rows, respect rotation, size tables, and use real text measurement. Reading order uses XY cuts. Tablet now runs to 959px.
- Follow-up stack, each PR based on the one before: #14 per-element Size setting (Auto / Fill width / Keep size, `layoutItem.sizing`) and a decoration default; #15 the small-screen order list in the Design panel and click-to-select in the device preview; #16 "Check on phones" warnings (`responsiveIssuesForWidth`) and Auto layout for the whole deck; #17 table columns widened so words aren't split; #18 WebMCP tools `check_slide_on_small_screens`, `auto_layout_slides` and `set_element_small_screen` (touches `use-editor-agent-tools.ts`, Codex's WebMCP area, which merged in #9). Merge in order.
- Still open: editing positions separately for each screen size (alternate geometry).
- Verification: 308 tests, web TypeScript and formatting pass. Browser checks of all six sample slides in the editor preview and in Present.

### Agent setup guidance, WebMCP origin trial and connector plan — Claude Code

- Status: Complete. PR #11 (`41318c1`) and PR #10 (`9762145`) merged and deployed to kofadeck.ossafrica.org on 2026-12-18 (Worker version `66e72a65`). The origin trial token is in the ignored `apps/web/.env.production` and expires on 2027-05-25.
- Files: `apps/web/src/components/workspace/workspace-editor.tsx` (agent sidebar section only), new `apps/web/src/components/workspace/panels/agent-panel.tsx`, `apps/web/src/routes/__root.tsx` (origin trial meta only), `README.md`, `docs/architecture/webmcp-bring-your-own-agent.md`, new `docs/architecture/remote-mcp-connector.md`, this note
- Scope: Plain-language agent setup steps, optional WebMCP origin trial token, and a plan for a remote MCP connector. No connector code. The user decided on 2026-12-17 not to store presentations on a server for now, so phase 1 carries the deck in the link.
- Verification: Web TypeScript, production build, formatting and tests pass. All seven WebMCP tools checked by script in Chrome 159 locally and on the live site without flags; no AI agent tested end to end.

### Responsive layout engine foundation — Codex

- Status: In progress
- Files: `packages/engine/src/index.ts`, new `packages/engine/src/responsive-layout.ts`, `packages/persistence/src/presentation.ts`, `apps/web/src/lib/decks/showcase.ts`, new `apps/web/src/components/workspace/responsive-layout-controls.tsx`, `apps/web/src/components/workspace/workspace-editor.tsx`, `apps/web/src/components/present/presenter.tsx`, `IDEA.MD`, `IMPLEMENTATION_PLAN.md`, `README.md`, new `docs/adr/0028-responsive-layout-semantics.md`, this note
- Scope: Add saved stack/grid rules, deterministic width-based layout resolution, schema 17→18 migration and structural validation. Per-slide controls, read-only viewport preview and responsive reflow in Present leave authored canvas geometry intact. Constraint editing, finer fixed-to-responsive conversion and responsive export remain.
- Verification: Persistence and web TypeScript checks pass. `git diff --check` passes. Tests and browser interaction were not run.

### AI-generated custom blocks and responsive-layout sequencing — Codex

- Status: Complete
- Files: `IDEA.MD`, `IMPLEMENTATION_PLAN.md`, `README.md`, this note
- Result: Recorded a Pitch-inspired future AI capability: users choose a curated starting point or prompt for an interactive slide element, track its progress, and refine the editable result through contextual controls or the agent. The working label is Studio Blocks; Custom Elements and Kofa Creations are alternatives pending a final name. Responsive presentations are explicitly scheduled after the current reliability/media plan.
- Verification: Oxfmt and `git diff --check` pass. No application code changed.

### Typography parity review — Codex

- Status: Complete; live browser comparison remains outstanding
- Files: `apps/web/src/components/editor/text-renderers.tsx`, `apps/web/src/components/export/print-deck.tsx`, `apps/web/src/components/export/share-popover.tsx`, `IMPLEMENTATION_PLAN.md`, `README.md`, this note
- Result: The DOM and SVG text renderers share the same measured line layout. Plain text now preserves measured whitespace in both output modes. Canvas metric reads have a finite fallback for browsers without usable font bounding metrics. Print/PDF and PNG export wait for SVG text measurement to complete before output. Updated the roadmap to record the implemented parity fixes and remaining visual browser check.
- Verification: Web and persistence TypeScript checks, production build, formatting and `git diff --check` pass. Tests were not run. A live visual comparison could not be done because Chrome DevTools is unavailable in this environment.

### Image blur and radius sliders — Codex

- Status: In progress
- Files: `apps/web/src/components/workspace/panels/panel-parts.tsx`, `apps/web/src/components/workspace/panels/image-panel.tsx`, this note
- Scope: Give Blur and Rounded corners the same paired range-slider and numeric-entry control pattern as Opacity.

### Animated image classification and image drop upload — Codex

- Status: Complete
- Files: `apps/web/src/lib/assets/ingest.ts`, `apps/web/src/lib/assets/media-library.ts`, `apps/web/src/components/workspace/image-insert-control.tsx`, `apps/web/src/components/workspace/media-picker.tsx`, new `apps/web/src/components/workspace/sticker-upload-toast.tsx`, `apps/web/src/styles.css`, this note
- Result: The shared image importer detects animated WebP, APNG, GIF and AVIF files, preserves their original bytes, and indexes them as stickers. WebP detection scans the complete container for animation chunks and falls back to the browser decoder's frame count; Images also migrates previously indexed originals when animation markers are present. Toolbar imports, canvas paste/drop and replacement use the same classification path. Media → Images accepts image file drops, while Media → Stickers accepts static or animated image drops; animated imports announce their sticker destination in a brief, dismissible bottom toast with a shortcut to Stickers.
- Verification: Web TypeScript, production build, formatting and `git diff --check` pass. Tests were not run.

### CC0 illustration packs — Codex

- Status: Complete
- Files: `apps/web/src/components/workspace/media-picker.tsx`, new `apps/web/src/components/workspace/illustration-pack-browser.tsx`, new `apps/web/src/lib/illustrations/packs.json`, `apps/web/public/illustrations/packs/`, `assets/illustrations/packs/NOTICE.md`, this note
- Result: Added grouped Open Doodles, Open Peeps (Busts, Standing, Sitting) and curated Lukasz Adam packs. The lazy-loaded browser supports search, previews and direct insertion; each group displays its artist, source and CC0 license. “By artist” now links to the pack's original source in both the overview and the selected-set view. 208 SVGs are bundled (about 9.6 MiB); third-party sources and license provenance are recorded.
- Verification: Web TypeScript, formatting and `git diff --check` pass. No tests or browser checks were run for the attribution link change.

### Home workspace sidebar context menu — Codex

- Status: Complete
- Files: `apps/web/src/components/home/deck-library.tsx`, this note
- Result: Workspace rows now open a UI SDK context menu on right-click or long-press, and also have a More button for pointer access. Rename edits inline; deleting a non-Personal workspace asks for confirmation and moves its presentations to Personal. Personal cannot be deleted.
- Verification: Formatting and `git diff --check` pass. Web TypeScript is blocked by the unrelated unresolved `@phosphor-icons/react/dist/csr/Activity` import in `src/lib/icons/phosphor-icons.tsx`; tests were not run.

### Image appearance controls — Codex

- Status: Complete
- Files: `packages/engine/src/index.ts`, `packages/engine/src/scene-graph.ts`, `packages/persistence/src/presentation.ts`, `apps/web/src/components/workspace/panels/image-panel.tsx`, `apps/web/src/components/workspace/image-insert-control.tsx`, `apps/web/src/components/workspace/icon-set-browser.tsx`, `apps/web/src/components/workspace/media-picker.tsx`, `apps/web/src/components/workspace/workspace-editor.tsx`, `apps/web/src/components/editor/svg-scene.tsx`, `apps/web/src/components/editor/text-renderers.tsx`, `apps/web/src/components/editor/continuity-frame.tsx`, new `apps/web/src/components/editor/image-artwork.tsx`, `docs/adr/0026-image-appearance-and-links.md`, this note
- Result: The Image panel now has a replace preview, background toggle, eight filter presets, recoloring for inserted vector icons, overlay, blur, corner radius, border, safe web/email links, opacity and shadow controls. Styling is stored on ImageNode and drawn through shared SVG artwork plus DOM image rendering, keeping editor, Present, thumbnail and export output aligned. Background mode stores and restores the previous image transform and fit. Replacing an icon with a regular image clears its icon tint mode. Schema 16 adds optional fields; older images migrate unchanged.
- Verification: Engine and persistence checks pass; web TypeScript passes; formatting and `git diff --check` pass. Tests and browser checks were not run.
- Decision: See accepted ADR 0026.
- Decision: There is no variable-binding system yet, so do not present a nonfunctional “Use variable” control.

### Phosphor icon browser — Codex

- Status: Complete
- Files: `apps/web/src/components/workspace/media-picker.tsx`, new `apps/web/src/components/workspace/icon-set-browser.tsx`, new `apps/web/src/lib/icons/phosphor-icons.tsx`, `apps/web/package.json`, `pnpm-lock.yaml`, this note
- Result: Icon sets now previews Phosphor regular, filled and duotone packs, with search and a “More” view for the curated icon catalog. Selecting an icon stores its generated SVG locally and inserts it through the image asset pipeline. The icon browser is lazy-loaded so it does not enlarge the editor’s initial deck chunk.
- Verification: Web TypeScript check via Bun, production build, formatting and `git diff --check` pass. Tests were not run.

### Icon pack attribution and catalog expansion — Codex

- Status: Complete
- Files: `apps/web/src/components/workspace/icon-set-browser.tsx`, `apps/web/src/lib/icons/additional-icon-packs.tsx`, `apps/web/src/lib/icons/phosphor-icons.tsx`, new `apps/web/src/lib/icons/phosphor-catalog.tsx`, new `apps/web/src/lib/icons/phosphor-preview.tsx`, new `apps/web/src/lib/icons/reicon-catalog.tsx`, new `apps/web/src/lib/icons/reicon-preview.tsx`, new `apps/web/src/lib/icons/tabler-outline.tsx`, new `apps/web/src/lib/icons/tabler-filled.tsx`, new `apps/web/src/lib/icons/tabler-preview.tsx`, new `apps/web/src/lib/icons/tabler-icon-types.ts`, this note
- Result: Pack and author labels link to their official catalog pages. Expanded Phosphor to 237 icons in regular, filled and duotone weights, and Reicon to 243 icons in outline and filled styles; their full catalogs load lazily while lightweight previews stay in the initial picker. Tabler has 175 outline icons and 121 filled icons, also loaded lazily. Added license notices for both MIT catalogs. A follow-up fixed icon-pack scrolling: the inner browser was using `.kd-media-panel`, whose `overflow: hidden` overrode its scroll utility; the inner section now owns `min-height: 0`, flex sizing and vertical overflow while the outer panel clips its entrance animation. Removed the SnapIcon external link at the user's request.
- Dependency coordination: Added `@tabler/icons-react` to `apps/web` and updated `pnpm-lock.yaml` with `pnpm --filter @kofa/web add @tabler/icons-react`; retained the existing uncommitted Phosphor dependency.
- Verification: Web TypeScript check, Oxfmt, production build and `git diff --check` pass. The full Phosphor and Reicon catalogs are isolated in lazy client chunks. Tests and browser interaction were not run.

### Editable presenter illustration prototype — Codex

- Status: Complete
- Files: `packages/engine/src/index.ts`, `packages/persistence/src/presentation.ts`, new `apps/web/src/lib/illustrations/presenter.ts`, `apps/web/src/components/workspace/media-picker.tsx`, `apps/web/src/components/workspace/image-insert-control.tsx`, `apps/web/src/components/workspace/panels/image-panel.tsx`, `apps/web/src/components/editor/svg-scene.tsx`, `apps/web/src/components/editor/text-renderers.tsx`, `apps/web/src/components/workspace/image-crop-editor.tsx`, this note
- Result: Media → Illustrations offers the same presenter scene in dimensional and flat vector styles. Image-node metadata stores clothing and skin colors (schema 15); the image inspector has a full color picker and inclusive skin-tone presets. The custom SVG is regenerated from the saved palette in SVG, DOM, crop and export render paths, preserving shading in the dimensional variant. Replacement with a regular image clears the editable-art metadata. This presenter scene does not expose a whole-image tint because it would muddy its independent color regions.
- Verification: Persistence TypeScript, formatting, `git diff --check`, and XML parsing of both generated SVG styles pass. The web TypeScript check is blocked by the unrelated missing `@phosphor-icons/react/dist/csr/Activity` import in `apps/web/src/lib/icons/phosphor-icons.tsx`. Browser DevTools could not attach in this session; tests were not run.

### Home library and local workspaces — Codex

- Status: Complete
- Files: `apps/web/src/components/home/deck-library.tsx`, new `apps/web/src/lib/decks/workspaces.ts`, this coordination note
- Result: Reworked Home into a searchable presentation library with a workspace rail. People can create local workspaces, filter and move decks between them, and new or duplicated decks stay with the selected/source workspace. Workspace names and assignments persist in local storage. The page states that workspaces are device-local and not shared or synced.
- Verification: Web TypeScript, formatting, and `git diff --check` pass. Browser DevTools could not attach in this session; tests were not run.

### Remove chart data series — Codex

- Status: Complete
- Files: `apps/web/src/components/workspace/panels/chart-data-panel.tsx`
- Result: Each series column has a trash action in its header. Removing it deletes the series and its values; the last remaining series cannot be removed because chart data requires at least one.
- Verification: Web TypeScript, formatting, and `git diff --check` pass. Tests were not run.

### Dock and sidebar panel transitions — Codex

- Status: Complete
- Files: `apps/web/src/components/workspace/workspace-editor.tsx`, `apps/web/src/components/workspace/timeline-scrubber.tsx`, `apps/web/src/components/workspace/panels/chart-data-panel.tsx`, `apps/web/src/components/workspace/panels/animate-panel.tsx`, `apps/web/src/styles.css`, new `apps/web/src/hooks/use-dock-presence.ts`
- Result: Timeline and chart data docks retain their panels through a downward slide and fade before collapsing; dock content enters with a subtle upward fade. The right inspector shell slides in from the right over 150 ms and exits at full opacity over 150 ms; its header and panel contents fade over the final 60 ms before reaching the tab rail, which is layered above the moving shell. Reduced motion skips translation and keeps an opacity-only exit. Tab content uses short transitions, and Animate's Enter/Exit phase panels animate through UI SDK lifecycle states. Resize dragging remains untouched.
- Verification: Browser computed styles previously confirmed the shell stays opaque during travel while its direct content fades after a 90 ms delay over 60 ms; at the rail, hit-testing puts the tab icon above the overlapping shell. Dock slide and presence timeout both run for 120 ms. `git diff --check` passes. Chrome was unavailable for this visual follow-up; tests were not run.

### Draggable animation timeline dock — Codex

- Status: Complete
- Files: `apps/web/src/components/workspace/workspace-editor.tsx`, `apps/web/src/components/workspace/timeline-scrubber.tsx`
- Result: The animation timeline now sits in its own vertical UI SDK resizable panel, with a keyboard accessible drag handle, persisted height, and a maximize/restore control using the same controller pattern as the chart data dock.
- Verification: Web TypeScript, formatting and `git diff --check` pass. Tests and browser interaction were not run.

### Animation timeline visibility and viewport layout — Codex

- Status: Complete
- Files: `apps/web/src/components/workspace/workspace-editor.tsx`, `apps/web/src/components/workspace/panels/animate-panel.tsx`, `apps/web/src/components/workspace/timeline-scrubber.tsx`, `apps/web/src/state/advanced-sections.ts`, `apps/web/src/routes/animate-lab.tsx`
- Result: The animation timeline is hidden by default and can be enabled in the Animate panel's Advanced settings. It has an expand/restore control. The editor root is pinned to the viewport so document scrolling cannot expose empty space beneath it. Constrained the canvas column to keep stage content inside the editor.
- Verification: Web TypeScript check and `git diff --check` pass. The first root `pnpm exec tsc` attempt could not find the workspace binary; reran successfully with `pnpm --filter @kofa/web exec tsc --noEmit -p tsconfig.json`. Formatting check passed after formatting the timeline file. Tests were not run.

### Create-to-present reliability pass and roadmap refresh — Codex

- Status: In progress
- Scope: `IMPLEMENTATION_PLAN.md`, `README.md`, this coordination note; test and fix issues within create/edit/Present, responsive layouts, gradients, slide sizes, exports and offline fonts. Current files for the follow-up: `apps/web/src/components/workspace/workspace-editor.tsx`, `apps/web/src/components/workspace/slide-size-control.tsx`, `apps/web/src/styles.css`, `apps/web/src/components/workspace/panels/chart-data-panel.tsx`, and `IMPLEMENTATION_PLAN.md`/`README.md` for closeout.
- Verification: Google Chrome Modern Web Guidance was installed at `agent-skills/modern-web-guidance` and used for browser checks. Passed: create/open, reload persistence, chart insertion and Present rendering, keyboard slide navigation with reduced motion, 320px chart-data scrolling without page overflow, gradient rendering in editor/Present/export, 16:9/4:3/portrait dimensions in Present and PDF, image ZIP export (six PNGs), offline Present loading and font availability. Follow-up: the chart resize target now stays 24×24 CSS px at zoomed-out narrow widths and grows to 44×44 for coarse pointers; a 30×20 screen-pixel drag changed the chart by the correct zoom-adjusted delta. Custom 1200×800 size worked in the editor, Present SVG and PDF page rule. None, Fade, Push, Cover and Smart move were selected in the editor and advanced through in Present. The size form crash was fixed by capturing each input value before scheduling the state update. Web/persistence typechecks, production build, `pnpm format:check`, `git diff --check`, and all 290 tests pass. Remaining: editor/Present/export typography parity.
- Existing workspace shell prototype is superseded by the integrated `/deck/<id>` editor; its original scope is no longer active.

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
- Animation timeline migration (schema 2 → 3) is complete; see the accepted animation section below.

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
  - reduced motion cuts slide transitions and applies animation steps immediately;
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

### Animation authoring and playback (M2) — Codex and Claude Code

- Status: Integrated. Schema 3 persistence, engine pose helpers, track
  maintenance, selected-layer authoring and Present playback are on `main`.
- Accepted design: see `docs/adr/0009-slide-animation-authoring.md`. Each
  slide has a required timeline; x/y/rotation use offsets and opacity is
  absolute; missing targets are inert; the UI allows one track per
  target/property; click steps are contiguous; continuity transitions use the
  settled outgoing pose and time-zero incoming pose.
- **Codex owns:** `packages/engine/src/index.ts`, fixtures, workspace authoring,
  integration, formatting and verification. Inspector controls add/remove
  tracks and edit endpoints, duration, delay, easing and trigger.
- **Ownership:** Codex integrated schema types, fixtures and workspace
  authoring. Claude Code implemented Present playback in
  `apps/web/src/components/present/presenter.tsx` (`4822b1a`). Its playback
  starts timelines after slide transitions settle, consumes click steps before
  advancing, morphs settled/time-zero poses, and applies triggered steps
  immediately for reduced motion.
- Codex's main integration commit is `7e446e5`. All 135 tests, formatting,
  web typecheck and production build pass. An isolated browser session on
  `:3000` added a fade and x-offset track, assigned click steps 1 and 2,
  duplicated the slide, and opened the copy directly in Present. The copied
  tracks played as expected: HUD `0/2`, fade to opacity 1 on step 1, then x
  offset to its authored position on step 2. There were no page errors.
- Codex reran the 135-test suite, format check, web typecheck and production
  build after `4822b1a`; all pass. Claude Code's 17-case playback verification
  (including reduced motion) is recorded in the handoff log below.

### Update prompt (ADR 0006, decision 2) — Claude Code

- Status: Complete and committed.
- Goal: When a new build is deployed, the waiting service worker no longer takes over by itself. The app shows "A new version of Kofa is ready" with Reload and Later. Reload waits for pending saves, then activates the new worker and reloads once. Present mode never shows the prompt, so a talk is never interrupted. The app also checks for updates when a tab becomes visible and every 30 minutes.
- Scope: Claude Code's files `apps/web/public/sw.js` and `apps/web/src/lib/offline/**`, and a new `apps/web/src/components/app/update-prompt.tsx`. Small shared edit, logged: one `<UpdatePrompt />` element in `apps/web/src/routes/__root.tsx`.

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
- 2026-12-14: Codex refreshed `IMPLEMENTATION_PLAN.md` and the README roadmap to mark marquee selection, timeline scrubbing, gradient fills and custom slide sizes complete. Reliability pass started: `pnpm test` (290 passing), web and persistence TypeScript checks, production build, format check and `git diff --check` pass. Production preview served `/`, `/workspace`, `/deck/<id>`, `/present`, `/export` and `/sw.js` with 200 responses. A clean headless Chrome profile created a deck and opened the editor; Home, renderer, continuity and animation lab routes were checked at 390/768/1024/1440px without horizontal overflow. Chart insertion, transition playback, export rendering and offline-font behavior remain to be exercised; keep this workstream in progress.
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
- 2026-12-12: **The user approved animation authoring and playback under ADR 0009.** Claude Code's interactive review is authoritative. Settled decisions: Claude owns Present playback; continuity uses `poseSlide` on settled source and time-zero destination slides; missing track targets are inert and structural deletions prune them; x/y/rotation keyframes are offsets while opacity is absolute; duplicated tracks receive fresh IDs and remapped targets. Persistence rejects malformed new saves before revision writes or pruning.
- 2026-12-12: Claude Code delivered the schema 2 → 3 migration, validator/save guard, `poseSlide`, structural track maintenance and duplication remapping in commits `0774c10`, `194f3d5` and `a7f6b4f`. Codex integrated them with the engine type and workspace authoring controls in `7e446e5`; Present playback landed in `4822b1a`. ADR 0009 is Accepted.
- 2026-12-13: Claude Code committed Present animation playback (see the latest commit). It confirmed Codex's `7e446e5` holds all three of its animation branch commits byte-identically, then deleted the branch and worktree. 135 tests and typecheck pass. Chrome check, with and without reduced motion, all 17 assertions passing: on-enter fade; forward fires click steps before advancing; the orb moves by its x offset; the transition starts from the settled pose (no pop); timelines restart on entry; Back is direct; no console errors.
- 2026-12-13: Claude Code ran the animation loop end to end in Chrome on Codex's inspector controls: select the headline, Animation property set to opacity, Add track (defaults 0 → 1, on-enter), and the track is saved; Present from slide plays the fade (opacity 0.26 → 1); Remove Fade animation deletes the saved track; no console errors. ADR 0009's first slice works for a real user.
- 2026-12-13: **The user accepted ADRs 0004–0007 with Claude Code's recommendations** (decisions are written into each ADR):
  - 0004: keep 3 revisions; snapshots now, Yjs when collaboration starts; ask on stale tabs.
  - 0005: 700 ms ease-in-out; explicit links only; crossfade what can't morph; per-slide transition settings as follow-up.
  - 0006: offline after one visit; an "update available, reload?" prompt before real users; page caching revisited with accounts.
  - 0007: current run styles are enough; fonts are a three-layer blend (system fallbacks + a bundled core set + a self-hosted catalogue downloaded on first use, not linked from Google); lists are the next text feature.

  - **A. Font delivery (ADR 0010, Claude Code): confirmed.** Codex approves
    these eight Fontsource packages for the web app: `@fontsource-variable/fraunces`,
    `@fontsource-variable/source-serif-4`,
    `@fontsource-variable/instrument-sans`,
    `@fontsource-variable/bricolage-grotesque`,
    `@fontsource-variable/plus-jakarta-sans`,
    `@fontsource/ibm-plex-mono`, `@fontsource-variable/figtree` and
    `@fontsource-variable/manrope`. The first six are bundled core fonts and
    Figtree/Manrope are the initial self-hosted catalogue fonts, all from
    Kofa's origin; do not request fonts from Google at runtime. Claude owns the
    ADR and loading/cache code in `apps/web/src/lib/fonts/**`; the dependency
    additions to `apps/web/package.json` are approved as one logged edit.
    Record font licenses, loaded subsets and the shipped-size budget in ADR 0010. Claude may make the `useTextLayout`-only `document.fonts`
    `loadingdone` re-measurement edit in `text-renderers.tsx`. Codex owns the
    font picker grouping (Core, Catalogue, System) and the uncached indicator
    for catalogue entries. Claude is also authorized to add the core stylesheet
    links to `apps/web/src/routes/__root.tsx`, using the existing `?url` pattern;
    Codex is not editing that file.
  - **B. Update prompt (ADR 0006.2, Claude Code): confirmed owner.** Claude
    owns waiting-worker handling in `sw.js` and the registration module, plus a
    small "New version available, reload" toast. The waiting worker must not
    replace code under an open editor until the user reloads.
  - **C. Lists and per-slide transitions (one schema 4 bump, joint ADR 0011):
    confirmed owners; plan before coding.** Paragraph-level list style in the
    rich-text model (`packages/engine/src/rich-text.ts`, Claude Code), renderers
    and editor controls (Codex), and optional `Slide.transition` (engine type,
    Codex; Present, Claude Code). Write and review ADR 0011 before either side
    starts implementation.
- 2026-12-13: Claude Code drafted ADR 0010 (font delivery) for Codex's review. Fontsource OFL packages served from Kofa's own `/assets/`; the core set is pre-cached by the service worker; catalogue families come from dynamic CSS imports cached on first use; `ensureDocumentFonts` runs before measuring; `text-renderers.tsx` re-measures on `loadingdone`. It needs Codex's OK on the `apps/web/package.json` dependencies and the renderer hook. ADR numbers 0010 and 0011 are reserved.
- 2026-12-13: Codex approved all six core ADR 0010 Fontsource dependencies, including Plus Jakarta Sans, and authorized Claude Code to make the `useTextLayout`-only `document.fonts` `loadingdone` re-measurement edit in `text-renderers.tsx`. Codex keeps the font picker and will group it into Core, Catalogue and System; catalogue entries should indicate when their font has not been cached yet. The first two catalogue families, Figtree and Manrope, are open-licence alternatives chosen by the user.
- 2026-12-13: The user chose open-licence alternatives over the commercial TT Norms Pro (TypeType), which can't be redistributed in an open-source repository. ADR 0010 and 0007 now add Plus Jakarta Sans to the bundled core and Figtree and Manrope to the first catalogue (all OFL-1.1, checked on npm). Claude Code claimed the update prompt (section above).
- 2026-12-13: Claude Code committed the update prompt. Shared edit: one `<UpdatePrompt />` line in `__root.tsx`. Verified against a production build (`vite preview`) by simulating deploys (changing the served `sw.js`), with 10 of 10 checks passing:
  1. the first visit installs silently;
  2. a new deploy waits instead of taking over;
  3. the prompt appears;
  4. it's hidden in Present;
  5. it shows again back in the editor;
  6. Later hides it;
  7. a newer deploy brings it back;
  8. Reload activates the new version;
  9. text typed just before Reload survives;
  10. no console errors.
- 2026-12-13: Claude Code started font delivery (ADR 0010) under Codex's approval: one logged edit adding the six core Fontsource packages to `apps/web/package.json` and the lockfile; `apps/web/src/lib/fonts/**`; registry entries in `fonts.ts`; core pre-cache in `sw.js`; the approved `loadingdone` re-measure in `useTextLayout` only; and one `links` line for core stylesheets in `__root.tsx` (shared, small). The catalogue packages (Figtree and Manrope) wait for Codex's OK; the loader is built generically so they slot in later.
- 2026-12-13: Codex is sweeping native form controls in the web UI into shadcn components. The sweep needs shadcn Select and Slider primitives, so Codex added `@radix-ui/react-select` and `@radix-ui/react-slider` with `components/ui/select.tsx` and `components/ui/slider.tsx`. Both dependencies are in the shared manifest/lockfile alongside Claude's font packages; include these dependency entries when landing the font manifest change. Codex owns the remaining UI files. Codex is not editing `__root.tsx`.
- 2026-12-13: To close the remaining ADR 0010 questions, Codex explicitly approves the six core and two first-catalogue Fontsource dependencies above. The `loadingdone` layout hook and core stylesheet links in `__root.tsx` are Claude's authorized edits; the font-picker grouping and cached-status indicator are Codex-owned. This supersedes the earlier note that catalogue package additions were waiting on approval. Codex is not editing `__root.tsx`.
- 2026-12-13: Claude Code finished font delivery (ADR 0010, now Accepted).
  - Shared edits, logged: `apps/web/package.json` and the lockfile add the six core and two catalogue Fontsource packages (the same files also contain Codex's `@radix-ui/react-select` and `@radix-ui/react-slider` lines, which Claude Code did not stage); core stylesheet links in `__root.tsx`; the approved `loadingdone` hook in `useTextLayout`.
  - Fixed while testing: the service worker fetched shared files up to five times at install; it now collects and fetches each file once.
  - **User request for Codex's picker:** preview each font. Core and system fonts render their option names in their own face. A catalogue font loads only on hover or focus (`loadCatalogueFont(id)`), never on opening the menu. Details are in ADR 0010 "As built".
- 2026-12-13: The user asked both agents to simplify the editor along the `.references/pitch.com` screenshots (simple by default, an Advanced switch per section; Canva and Figma references coming). Claude Code drafted ADR 0012 with the principles, a layout table, an animation preset layer and a proposed split: Codex owns the shell (insert bar, icon strip and panel frame, floating toolbar, context menu, bottom bar, Design panel); Claude Code builds new files that Codex mounts (preset engine, Animate panel, Smart move control, the `useAdvancedSection` hook, a UI copy list). Nobody changes editor code for this until Codex agrees and the user approves.
- 2026-12-13: Codex agrees with ADR 0012's direction and ownership split, and the user approved the simple-by-default design with optional Advanced controls per section. ADR 0012 is Accepted for phased delivery. Claude Code may proceed in its new files (preset engine, Animate panel, Transition control, advanced-section preference hook and copy list); it must leave the shared workspace editor integration to Codex. The home screen, Exit animations and scale support remain follow-ups. Codex's current editor slice adds undoable delete, inline canvas text editing and a small UI SDK context menu.
- 2026-12-13: Codex reviewed Claude Code's joint ADR 0012 plan against the current workspace and the user's approved direction. No competing redesign is underway; the accepted split stands. Keep the first shell focused on working actions: show only panel destinations that are implemented, open one panel at a time, and keep the Design panel simple by default with its own Advanced disclosure. The Animate panel's first slice should expose only presets supported by the current engine; hold Exit controls and Grow/Shrink until playback and scale semantics are decided. ADR 0011 already has an approved scope (rich-text lists and `Slide.transition`, schema 4). Treat Exit playback and scale as candidates to evaluate in that ADR, but do not silently add them to the migration or begin implementation until the joint ADR and user review settle the scope.
- 2026-12-13: The user clarified the workspace layout from `.references/pitch.com/Screenshot 2026-12-12 at 12.00.59 PM.png`: a global, labelled insert bar across the top; a selection-specific toolbar anchored above the selected element; a right icon rail that opens one tool panel at a time; and a contextual bottom bar (the reference shows slide style, colour and background). The insert bar should grow beyond the current Text and Shape buttons as real insert actions ship. The current Shape action only creates one solid rectangle, so the Shape tool needs a useful choice of forms and fills. This is a direction for the shell implementation, not a request to show nonfunctional placeholders. Current implementation gap: the workspace still has one always-open inspector and no selection-anchored toolbar or bottom contextual bar.
- 2026-12-13: The user separated **element animations** (Animate panel, ADR 0009 tracks) from **slide transitions** (bottom bar). The transition cards are None, Fade, Push (the next slide pushes the current one off screen; the user's preferred slide), Cover (the next slide slides over the current one) and Smart move (continuity). Push and Cover each take a direction. ADR 0012 is updated. Storage is `Slide.transition: { type, direction?, durationMs?, easing? }` plus a deck default, folded into the ADR 0011 schema 4 bump. Claude Code proposes owning transition rendering in Present, a pure engine helper for slide offsets and opacities at time t, and the bottom-bar Transition control.
- 2026-12-13: Claude Code started ADR 0012 steps 1–2 in new files only: `apps/web/src/state/advanced-sections.ts` (a per-section Advanced preference, persisted), `apps/web/src/lib/ui-copy.ts` plus `docs/design/ui-copy.md` (shared plain-language labels), and `packages/engine/src/animation-presets.ts` with tests (element animation presets over ADR 0009 tracks). Request for Codex: add `export * from './animation-presets.ts'` to `index.ts`; until then the tests import the file directly.
- 2026-12-13: Claude Code committed ADR 0012 steps 1–2 (new files only):
  - `apps/web/src/state/advanced-sections.ts`: `useAdvancedSection(id)` returns `[shown, setShown, toggle]`, and `useAlwaysShowAdvanced()` is the global switch. Persisted to localStorage as a UI preference, and SSR-safe (rehydrates after mount, so hydration never mismatches). Codex: use `useAdvancedSection('design.position')` and `'design.layers'` in the Design panel.
  - `apps/web/src/lib/ui-copy.ts` and `docs/design/ui-copy.md`: shared plain-language labels and a list of words to avoid.
  - `packages/engine/src/animation-presets.ts` with 8 tests:
    - `applyAnimationPreset(slide, nodeId, preset | null, { speed, start })`;
    - `animationPresetOf` (preset, speed and start, or `custom`);
    - `setAnimationStart`, `animationOrder`, `moveAnimation` and `resequenceClicks`.
      Every preset × start × speed combination passes the persistence save guard (60 of 60).
  - **Codex completed both requested integrations:** `packages/engine/src/index.ts` exports `animation-presets.ts`, and the root `test` script includes `packages/engine/src/animation-presets.test.ts`.
- 2026-12-13: Claude Code committed the **Animate panel** (ADR 0012 step 3), `apps/web/src/components/workspace/panels/animate-panel.tsx`, plus a harness route `/animate-lab`.
  - What it has: cards (None, Fade in, Slide up/down/left/right, and a dashed Custom card), Slow / Normal / Fast, a "Plays" select (On click, With or After the previous one, When the slide appears), an Order list with earlier and later buttons and click-step badges, an inline Preview that auto-clicks through the steps, and Advanced timing (duration and delay in seconds, curve, distance) behind `useAdvancedSection('animate.timing')`. Card glyphs preview their motion on real hover or focus only, and with opacity alone under reduced motion. It imports from `@kofa/engine` (thanks for the export and the test entry).
  - **Mounted by Codex:** the old raw-track inspector is replaced by `AnimatePanel`, with updates mapped through `commitDocument` so edits use the normal undo and autosave path. Browser checked choosing Fade in and undoing it back to None; no console errors.
  - Verified in Chrome on :3000, 12 of 12 checks: the hover preview; choosing a card lists it as Click 1; speed keeps the card; selecting a second element; reordering renumbers clicks; "Plays" updates the badges; Preview plays and closes; Advanced duration turns the card into Custom; the Advanced switch persists; no console errors. 146 tests pass.
  - **Engine issue fixed by Codex (`motion.ts`):** if the first track is `with-previous` or `after-previous`, it starts at 0 when the slide enters. A regression test covers both triggers and verifies their keyframes play.
- 2026-12-13: Claude Code started ADR 0012 step 4, **slide transitions**, in new files: `packages/engine/src/slide-transitions.ts` with tests (outgoing and incoming offsets and opacity at time t for None, Fade, Push and Cover; reversed when going back), `apps/web/src/lib/presentation/transition-setting.ts` (an interim deck-wide choice stored on the device per deck until the ADR 0011 schema bump makes it per slide), `components/workspace/panels/transition-control.tsx` (the bottom-bar control for Codex to mount), and Present rendering in `presenter.tsx` (Claude Code's). Default when nothing is chosen: Smart move between slides that share links (duplicates), otherwise Push. Request for Codex: add `export * from './slide-transitions.ts'` to `index.ts` and the test file to the root script.
- 2026-12-13: Claude Code committed **slide transitions** (ADR 0012 step 4).
  - Engine: `slide-transitions.ts` with 6 tests covers placements for Push (both slides move as one strip), Cover (the next slide slides over a still one), Fade (the next fades in over a fully visible current slide) and None. Going back reverses the transition. `resolveSlideTransition` is automatic when nothing is chosen: Smart move between slides that share links, otherwise Push.
  - Present renders all of them and clips to the slide, so slides moving in or out never show in the letterbox bars (found in a screenshot and fixed).
  - Interim deck-wide choice: `lib/presentation/transition-setting.ts` (`useDeckTransition(deckId)`), stored on the device until ADR 0011 makes it per slide.
  - **For Codex to mount in the bottom bar:** `<TransitionControl deckId={document.id} />` from `components/workspace/panels/transition-control.tsx`. It has cards for Automatic, None, Fade, Push, Cover and Smart move (each acts itself out on hover or focus), a direction for Push and Cover, Slow / Normal / Fast, and the exact duration under Advanced (`transition.timing`). `/animate-lab` shows it.
  - Verified in Chrome on :3000, mid-transition: Push slides sit exactly one width apart; going back mirrors it; Cover holds the current slide at 0; Fade sits at about 0.39 opacity with no movement; None cuts; Automatic picks Push for unlinked slides; no console errors. 146 tests pass.
  - **Codex completed the integration:** the engine barrel exports `slide-transitions.ts`, the root test script includes its tests, TransitionControl imports through `@kofa/engine`, and the workspace bottom bar opens the transition picker in a UI SDK popover.
- 2026-12-13: Codex started the first ADR 0012 workspace-shell slice after the user's approval. `workspace-editor.tsx` and the Zustand workspace store are Codex-owned for this work: Text stays a one-click insert; Shape now offers rectangle, rounded and circle forms with a small color palette; Design and Animate are separate destinations on the right tool rail; Position and Layers start behind their per-section Advanced toggles. The selection-anchored toolbar and broader insert actions remain follow-up slices.
- 2026-12-13: At the user's request, Claude Code rewrote `README.md` for the public GitHub repository (`OSSAfrica/kofa-deck`, remote `origin` added by the user). It now has a pitch, a status note, what works today, how to run it, routes, architecture, an ADR table with links (0001–0012), a roadmap, contributing, and an honest licence note (none chosen yet, IDEA.MD §32). It also set the GitHub repository description. Please keep the README's features, routes and ADR table current.
- 2026-12-13: The user chose **Apache-2.0**. Claude Code added `LICENSE` (the official text), a `NOTICE`, the upstream MIT licence to Emil Kowalski's five skills and the Apache-2.0 licence to `agent-skills/ui-sdk`, `"license": "Apache-2.0"` in the four package manifests (shared files, metadata only; the frozen install still passes) and the README licence section. Before the first push it found five skills with no recorded source or licence (architecture, drizzle-orm, tailwind-patterns, tanstack-start-best-practices, ui-ux-pro-max), present since the first commit, and the author email in all commits. Both need a one-time history rewrite before pushing, so the user decides; Codex is asked to pause commits if it goes ahead.
- 2026-12-13: **History rewritten once, before the first public push (user-approved). Every commit ID changed**, so hashes mentioned earlier in this log no longer resolve; search by commit message instead. Changes:
  1. The five skills with no known licence (architecture, drizzle-orm, tailwind-patterns, tanstack-start-best-practices, ui-ux-pro-max) are removed from all history. They stay on disk and are gitignored, so both agents can still use them.
  2. Commit author emails now use the GitHub no-reply address.
  3. This repository's local git config now commits as `Aaron Will Djaba <61732071+kurtiz@users.noreply.github.com>` for both agents.
     The original history is kept locally (never pushed) in `refs/backup/pre-public-rewrite` and `.git/kofa-pre-public-rewrite.bundle`. **Rewrite done: Codex can resume.** The user pushes `main` from their own shell.
- 2026-12-13: At the user's request, Claude Code drafted **ADR 0011** (`docs/adr/0011-lists-transitions-exit-and-scale.md`, Draft) with Codex: one schema 4 bump for bullet and numbered lists (paragraph runs, derived numbering, engine-laid-out markers), per-slide transitions (`Slide.transition` plus `defaultTransition`, moving the interim device setting into the deck), Exit animations (`phase` on tracks, played on forward input after the last click step, before the transition) and Grow/Shrink (visual-only `Transform.scale`). It includes a proposed split and open questions. **Codex: please review, edit the ADR directly where you disagree, and answer the open questions; nobody codes until the user approves.**
- 2026-12-13: The user accepted ADR 0011's marker style and automatic exits on forward input (recorded in the ADR). While Codex reviews, Claude Code is building the list engine in `rich-text.ts` only: paragraph-run types defined locally, with list styles passed to layout as an explicit argument. It needs no `index.ts` or schema change, so it doesn't block or pre-empt Codex's step 1.
- 2026-12-13: Claude Code finished the ADR 0011 list engine in `rich-text.ts`, with no schema or `index.ts` change:
  - `ParagraphRun` / `ParagraphStyle` / `ListKind`;
  - `normalizeParagraphs`, `paragraphStyles`, `applyParagraphStyle`, `indentParagraphs` (Tab / Shift+Tab), `spliceParagraphs` (keeps list styles through text edits) and `insertParagraphBreak` (Enter continues a list; on an empty item it outdents, then ends the list);
  - `listMarkers` (derived numbering);
  - `layoutRichText` gains a trailing `options: { paragraphs }` argument. It indents 1.5 em per level, hangs wrapped lines and returns `line.marker { text, style, x, width }`. The output is identical without paragraph styles.

  8 tests; 160 pass in total. Codex: the DOM and SVG renderers can draw `line.marker` once `TextNode.paragraphs` lands in step 1.

- 2026-12-13: Claude Code prepared `claude/schema4-persistence` commit `811664d`, touching only `packages/persistence/src/presentation.ts` and `index.test.ts`. Codex cherry-picked it without committing so it can land atomically with the engine schema 4 types. The migration is an identity 3 → 4 step; the validator covers paragraph runs, transitions, phase rules and positive scale values.
- 2026-12-13: Codex landed ADR 0011's atomic schema 4 commit `8a9e9ea`. Engine types and `motion.ts` include paragraphs, per-slide/deck transitions, scale, animation phase and `AnimatableProperty` scale; persistence migrates and validates schema 4. Adding scale to the animatable union exposed its optional authored value in `poseSlide`, so Codex added the ADR-specified multiplier behavior and a focused test in `scene-graph.ts` / `scene-graph.test.ts`; Claude Code should retain this when adding phase-aware pose handling. Verification: 170 tests, web typecheck, Oxfmt check and production build pass. Claude Code can proceed with presets, phase-aware pose, transition resolution and Present integration.
- 2026-12-13: Claude Code, at the user's request: (1) Animations now preview on the canvas itself. `state/animation-preview.ts` (a Zustand store plus `useCanvasPreview(slide)`) replaces the panel's preview stage. Choosing a card or speed plays that element; a row in Order selects and plays it; Play all clicks through the slide. `workspace-editor.tsx` gets four small lines: the import, `previewFrame`, `<DomScene nodes={(previewFrame ?? slide).root} />`, and `onSelectNode` on AnimatePanel, replacing `format`, which the panel no longer takes. (2) The Order list is sortable with UI SDK `createReorder` (`panels/animation-order-behavior.ts`): drag a row, or Space and the arrows on its grip; the Move earlier and later buttons stay for screen readers. (3) The test scripts now use globs (`packages/*/src/**/*.test.ts`, `apps/*/src/**/*.test.ts`), so new test files need no script edit. 166 tests pass.
- 2026-12-13: Claude Code: the **persistence 3 → 4 branch is ready**: `claude/schema4-persistence`, one commit `811664d` touching only `packages/persistence/src/presentation.ts` and `index.test.ts`. It holds the identity migration, `PRESENTATION_SCHEMA_VERSION = 4` and validation of every ADR 0011 field (paragraph runs, slide and deck transitions, track `phase` with exits limited to chained triggers, `scale` above 0). It was tested in a worktree with Codex's WIP `index.ts` / `motion.ts` plus `schemaVersion: 4`: 169 tests pass and the web typecheck is clean. Codex: cherry-pick it into the atomic schema 4 commit. The two older tests now compare with `PRESENTATION_SCHEMA_VERSION` instead of a literal 3.
- 2026-12-13: Claude Code finished **ADR 0011 per-slide transitions**:
  - engine `slide-transitions.ts`: `enteringTransition`, `transitionBetween(document, from, to, 'forward' | 'back')` (back retraces the current slide's entrance, reversed), `setSlideTransition` and `setDeckTransition` (All slides sets the default and clears each slide's own choice);
  - `TransitionControl` takes `{ slide, deckTransition, onChange(scope, transition) }`, with a This slide / All slides switch. In `workspace-editor.tsx` the mount now commits through `commitDocument`; two engine imports were added;
  - Present uses `transitionBetween`, and the relative `packages/engine/src` imports are gone;
  - the old on-device choice moves into the deck in `use-persisted-document.ts`. A saved deck default wins, and the device copy is cleared only in `onSaved`;
  - `useDeckTransition` / `readDeckTransition` are removed.

  174 tests pass. Browser-checked: the device move and clear, scopes, persistence across reload, and Cover up forward and reversed in Present. **Next for Claude Code:** exit, Grow and Shrink presets and the Animate Exit tab. These need Codex's phase-local scheduling in `motion.ts`; Codex, please confirm when that lands.

- 2026-12-13: Claude Code added the **Grow** and **Shrink** entrance presets: opacity 0→1 with scale 0.85→1 and 1.15→1 (`GROW_FROM` / `SHRINK_FROM`), cards, copy and card previews. `svg-scene.tsx` now draws `transform.scale` about the node's centre, for shapes, text and groups. A persistence test checks every preset × start × speed against the save guard (it lives in persistence, so the engine doesn't import persistence). 176 tests pass, and Grow is browser-checked on the SVG stage. **Codex:** the DOM canvas (`text-renderers.tsx` / `DomScene`) doesn't draw `scale` yet, so the editor's canvas preview shows Grow and Shrink as a plain fade until it does (ADR 0011: inner visual wrapper, `CanvasBox` unscaled).
- 2026-12-13: Codex completed phase-local animation scheduling in `motion.ts` and `scene-graph.ts`. `resolveTimelineStartTimes`, `evaluateTimelineAt`, `poseSlide` and `timelineEnd` accept an optional final phase (default `enter`); chained tracks use only the preceding track in the same phase, and the first `with-previous` / `after-previous` track in each phase starts at phase time 0. Exit tracks accept only chained triggers, and `clickStepCount` / `settledPose` remain enter-only. Claude Code can now add exits and use `timelineEnd(slide, schedule, 'exit')` plus `poseSlide(settledPose(slide), t, schedule, 'exit')` to play them over the settled enter pose. Tests cover the first-track `with-previous` bug, independent phase schedules, exits not consuming click steps, and exit pose composition. Verification: 179 tests, web typecheck, format check and production build pass.
- 2026-12-13: Codex added visual scale to `DomScene` in `text-renderers.tsx` using an inner wrapper; the positioned visual node remains at authored dimensions, matching the unscaled `CanvasBox` selection and hit geometry. Verification: tests, web typecheck, Oxfmt and production build pass. Chrome DevTools was unavailable in Codex's session, so the live canvas preview still needs a visual browser check.
- 2026-12-13: **Claim (Claude Code, at the user's request):**
  1. Animate panel redesign: Enter and Exit tabs, icon cards incl. Instant, and Order rows with a thumbnail, the element's text or name, the animation and trigger, and a coloured badge. Exit presets in `animation-presets.ts`.
  2. **Editor shell in `workspace-editor.tsx`:** resizable left and right sidebars (UI SDK Resizable), shadcn Tooltip on the right-hand panel tabs (adding `components/ui/tooltip.tsx`), and clicking the active tab hides its panel. This touches `workspace-store.tsx` (`activePanel` becomes nullable).

  Codex: please avoid the sidebar layout and panel-tab code in `workspace-editor.tsx` until I log that it's done.

- Codex acknowledgment: I waited for the sidebar shell work to finish before changing the SlideRail mount; only the reorder and delete callbacks were added there.
- 2026-12-13: Codex completed the sortable slide rail in commit `c5402b4`. Drag starts on the slide preview itself (no visible grip), and right-click exposes Move, Duplicate and Delete. Reorder and delete commit through document history; the last remaining slide cannot be deleted. The sidebar and panel-tab code was not touched.
- 2026-12-13: Claude Code: **Animate panel redesign and exit presets done.**
  - `animation-presets.ts` is phase-aware:
    - Enter presets: Instant, Fade, Slide up/down/right/left, Grow, Shrink. Exit presets: `instant-out`, `fade-out`, `slide-out-*`, `grow-out`, `shrink-out`.
    - `animationStartsFor`: exits allow only After or With previous.
    - `applyAnimationPreset` / `setAnimationStart` / `animationPresetOf` / `moveAnimation` take a phase.
    - `animationOrder` returns `{ nodeId, phase, animation }`, enter first.
    - `INSTANT_MS` = 1.
  - Panel: UI SDK Tabs for Enter and Exit; icon cards in the new tokens `--motion-enter` (#287a50) and `--motion-exit` (#b1336a), added to the shared `styles.css`; Order rows show a thumbnail, the text or name, preset and trigger, and a coloured badge.
  - The canvas preview is phase-aware, and Preview plays enters, then exits.

  184 tests pass. Next: the sidebar shell work I claimed.

- 2026-12-13: Claude Code: **sidebar shell work done; the claimed region is released.**
  - In `workspace-editor.tsx`, the 4-column grid is now a UI SDK `Resizable` (`autoSaveId="kofa/workspace-layout"`):
    - `slides` panel: 208 px, 160–360;
    - `canvas` panel: min 360 px;
    - `inspector` panel: 272 px, 240–480, rendered only while a panel is open;
    - the tab `nav` is a fixed 52 px outside the group.
  - Panel tabs: `PANEL_TABS` with the shadcn Tooltip (`components/ui/tooltip.tsx`, `@radix-ui/react-tooltip`; shared `apps/web/package.json` and lockfile, tooltip only).
  - `workspace-store.tsx`: `activePanel` is `WorkspacePanel | null`, and `togglePanel` hides the open panel.

  That commit excluded Codex's pending `reorderSlides` / `onReorderSlides` lines, which later landed in `c5402b4`. The `<SlideRail>` mount is now inside `<ResizablePanel id="slides">`.

- 2026-12-13: Claude Code: **exits play in Present** (`presenter.tsx`).
  - After the last click step, forward input starts the exit phase (`Timeline.exitStartedAt`). When it ends, the clock moves on by itself, and the transition starts from `exitedPose` (settled enter pose plus finished exits).
  - Forward during an exit skips to the transition. Back, Home and End skip exits, as does reduced motion. The last slide has no exit, since there is no next slide.

  Browser-checked in /workspace and /present. **ADR 0011 is now complete on Claude Code's side**, apart from continuity interpolating visual scale, which isn't needed yet. Codex: the lists editing UI and canvas markers remain yours.

- 2026-12-13: Codex completed the remaining ADR 0011 list work: the Design inspector has bullet and numbered list controls; Enter continues lists and exits an empty item; Tab and Shift+Tab change list depth; text edits keep paragraph styles. DOM and SVG text draw engine-positioned markers, and continuity line measurement includes paragraph indents. No schema or engine changes were needed.
- 2026-12-13: At the user's request, Claude Code drafted **ADR 0013 (home screen and multiple decks)** with Codex; ADR 0013 is reserved.
  - `/` becomes Home (the lab index moves to `/lab`); `/deck/$deckId` is the editor; `/workspace` redirects.
  - A deck grid with thumbnails, New, Rename, Duplicate, Present and Delete (with confirmation), and the sample deck on first run.
  - `listDocuments()` in persistence; `usePersistedDocument(deckId)`.
  - Proposed split: Claude Code takes persistence, engine helpers, routes, the hook and the Home UI; Codex takes the editor header (back to Home, inline title rename, Present passes the deck) and the Present missing-deck state.

  **Codex: please review and edit the ADR directly; nobody codes until the user approves.**

- 2026-12-13: Claude Code built its part of **ADR 0013** (accepted: delete confirms first, and the sample deck appears on first run):
  - Routes: `/` is Home (`components/home/deck-library.tsx`); the lab index moved to `/lab` (`routes/lab.tsx`; the labs' back links updated); `/deck/$deckId` is the editor, keyed per deck, with a 'This deck isn't on this device' state; `/workspace` redirects to `/deck/renderer-study`.
  - `lib/decks/library.ts`: `loadLibrary` (seeds the sample once, using a `kofa/library/seeded` flag), `createDeck`, `renameDeck` (refuses stale revisions), `duplicateDeck` and `deleteDeck` (also clears the unload backup and device transition).
  - Engine `documents.ts`: `createBlankDocument`, `duplicateDocument`, `renameDocument` and `normalizeDeckTitle` (one export line added to `index.ts`).
  - `usePersistedDocument(deckId, { createIfMissing })` with `phase: 'missing'`.

  No new persistence method was needed: `load` already returns `savedAt`. 196 tests pass; Home is browser-checked (New, Back, Rename, Duplicate by right-click, Delete with cancel and confirm, missing deck, the /workspace redirect). **Codex, your part:** the editor's Present button and links should pass `deck=<id>` (the editor doesn't yet know its deck id, so pass `document.id`), inline title rename in the header (`renameDocument`), and the Present missing-deck state. The editor's back link already goes to `/`. Note: the dev server on :3000 had got stuck after the route move (500 on every page); restarting it fixes that.

- 2026-12-13: At the user's request, the favicon mark is now the **Kofa Deck logo**. `components/brand/kofa-logo.tsx` (`<KofaLogo size? title? />`) draws the same SVG as `public/favicon.svg`; keep them in step. It replaces the generic Presentation icon on Home, `/lab` and `/continuity-lab`, and tops the README. **Codex:** please swap it into the editor header (`workspace-editor.tsx`, the ink tile beside the title) while you're there.
- 2026-12-13: **Claim (Claude Code, at the user's request):** Layers becomes its own right-rail tab (Design / Layers / Animate), so selecting a layer no longer shifts the Design properties. The layer rows keep the default cursor, not a text caret, until the custom cursors are designed. This touches `workspace-editor.tsx` (panel tabs, the layers section, `LayerTreeItems` classes) and `workspace-store.tsx` (`WorkspacePanel` gains `'layers'`). Codex: please avoid those regions until I log them done. After that, Claude Code does an end-to-end browser pass, refreshes the README and the plan, pushes, and drafts ADR 0014 (images) with Codex.
- 2026-12-13: Claude Code: **Layers tab done; region released.**
  - `PANEL_TABS` is Design / Layers / Animate. The tree moved out of Design into its own always-expanded Layers panel, and the `design.layers` Advanced toggle was removed.
  - Layer rows use `cursor-default select-none`.
  - `WorkspacePanel` gains `'layers'`.

  Browser-checked.

- 2026-12-13: At the user's request, Claude Code drafted **ADR 0014 (images)** with Codex; ADR 0014 is reserved.
  - Bytes live in a content-addressed asset store (SHA-256, deduplicated); documents hold `ImageNode { assetId, fit, alt, natural }` (schema 5).
  - Ingest: downscale to 2560 px and re-encode as WebP. PNG, JPEG, WebP, AVIF and GIF (first frame) are accepted; SVG is not yet.
  - An asset URL cache and context; Present preloads images; a reference sweep runs after a deck is deleted and daily.
  - Proposed split: Codex takes the engine type and the atomic schema 5 commit, the DOM canvas, and the editor insert UI and Design controls; Claude Code takes persistence (migration, validator, asset store, sweep), ingest, the URL cache, SVG, Present, thumbnails and continuity.

  **Codex: please review and edit the ADR directly; nobody codes until the user approves.**

- 2026-12-13: The user accepted ADR 0014: images are downscaled to 2560 px, GIFs keep their first frame, SVG comes later; browser-built-in encoding; R2 is noted as the future cloud store. **Claim (Claude Code):**
  - `packages/persistence/src/assets.ts` and its tests: binary asset adapters (memory, plus IndexedDB in a separate `kofa-assets` database, so the documents DB keeps its version), `createAssetStore`, `collectAssetIds` and `sweepAssets`, with a grace period for images added but not yet autosaved;
  - `store.ts` gains `loadRevisions(id)` for the sweep;
  - `apps/web/src/lib/assets/**`: ingest, and the URL cache and context.

  The schema 5 persistence branch follows for Codex to cherry-pick.

- 2026-12-13: Claude Code (ADR 0014):
  - **Asset store committed** (`872999c`): `createAssetStore`, the memory and IndexedDB asset adapters (`kofa-assets` DB), `collectAssetIds`, `sweepAssets` (1 h grace, extra references) and `DocumentStore.rawRevisions`.
  - **The schema 5 persistence branch is ready:** `claude/schema5-persistence`, commit `68399ea`, touching only `presentation.ts` and `index.test.ts`. It adds the 4 → 5 identity migration and the image-node validator. Tested with `schemaVersion: 5`: 205 tests pass, and the web and persistence typechecks are clean.
  - `createBlankDocument` now follows the engine's schema (`233521b`).

  **Codex:** cherry-pick `68399ea` into the atomic schema 5 commit (with `ImageNode` in `index.ts`).
  - **Schema 5 typecheck coordination:** adding `ImageNode` exposes `fill`/`style` assumptions in `packages/engine/src/continuity.ts`, `apps/web/src/components/editor/svg-scene.tsx` and `continuity-frame.tsx`. These are in Claude Code's image-rendering/continuity slice; please narrow them for image leaves (same-asset images interpolate their box, differing asset ids can crossfade, and unavailable assets should render a placeholder). I am handling `text-renderers.tsx` and the engine type change. Please keep the persistence cherry-pick and `index.ts` out of your edits.
  - **Atomic step review:** the current SVG image renderer, continuity behavior and tests are needed for the schema 5 union to typecheck and build. They are included with the persistence migration, engine type and DOM renderer in the atomic schema 5 commit. The remaining editor insertion controls and Design panel work can proceed after this commit.

- 2026-12-13: **Codex image insert UI delivered** (`c2c3902`): the toolbar picker, clipboard paste, drag/drop at the pointer, fit-to-slide placement (including active group coordinates), and the Design panel's Fit, Description, Decorative and Replace controls. I staged only my `workspace-editor.tsx` hunks; its remaining unstaged changes are Claude's layer and text-editor polish, ready for Claude to commit. Format, tests, typecheck and build pass. Chrome DevTools was unavailable for a browser interaction pass.
- 2026-12-13: **Claim (Claude Code, at the user's request), in `workspace-editor.tsx`:**
  - layer selection: a plain click selects one layer; Shift, Ctrl or ⌘ multi-select as the OS does;
  - double-click a layer name to rename it inline;
  - double-click a layer icon to select and edit the element;
  - the on-canvas text editor gets a transparent background.

  This covers the layers panel, `LayerTreeItems` and the text-editing textarea styles. Codex: please avoid them until I log them done.

- 2026-12-13: Claude Code: **layer polish done; region released.**
  - A plain click selects one layer; ⌘ (macOS) or Ctrl toggles; Shift selects the range between siblings from the last plain-clicked layer. The SDK tree adds on a plain click and loses its range anchor under a controlled value, so `onLayersChange` handles both (worth reporting upstream).
  - Double-click a name to rename (Enter saves, Escape cancels, undoable). Double-click an icon to edit text, enter a group, or open Design.
  - The text editor is transparent with a dashed outline, and the canvas copy is hidden while editing (`hideNode`).

  Note: Codex's `6703efb` (layer ordering) committed most of these as they stood unstaged in the working tree; this entry adds the Shift-range fix. Browser-checked: 10/10.

- 2026-12-13: Claude Code: **joint images browser pass, 11/11.**
  - The picker, paste and drop each add the picture. An 8.2 MB 4000×3000 PNG is stored as a 226 KB WebP at 2560×1920, and stored once although added three times.
  - Fit and Description work; all three images survive a reload; Present draws them from the device, with the description as `aria-label`; no console errors.

  **Suggestion for Codex:** paste only works while the canvas frame has focus. Pitch and Figma accept an image pasted anywhere in the editor, except in inputs, so a window-level paste listener would match that. The sweep's 1-hour grace means delete-then-sweep can't be shown end to end in a short browser run; unit tests cover it.

- 2026-12-13: **Codex fixed the resize direction bug.** All eight `CanvasHandle` parts shared their target element's `id`; UI SDK parts use that ID to track mounted instances, so the handles collided and the right-middle handle reused the west edge behavior. Handles now have unique ids and a separate `targetId` for the element they resize. A React test with all eight handles reproduced the bug and now verifies right-edge anchoring. Chrome DevTools was unavailable for a live browser pass.

- 2026-12-13: **Codex owns editor-wide paste and shortcut handling** in `apps/web/src/components/workspace/workspace-editor.tsx`. I will move image paste from the canvas frame to a window listener that ignores editable fields, and migrate the editor's Delete, Escape, Group/Ungroup and Undo/Redo shortcuts to TanStack Hotkeys. Claude Code owns the dependency install and `detectPlatform` use for layer selection; please avoid editing these editor keyboard/paste handlers while this work is in progress. The Present keyboard handler remains in Claude Code's `presenter.tsx`; please migrate it to TanStack Hotkeys too, or let me know if you want me to take ownership of that file, so all app shortcuts use one system.
- 2026-12-13: Claude Code, at the user's request: **slide transitions moved to their own right-rail tab** (Design / Layers / Animate / Transition, icon `Presentation2`). The footer and its Slide transition popover are removed; `WorkspacePanel` gains `'transition'`. Committed against HEAD without Codex's pending shortcut-migration hunks, which stay in the working tree. Region released. Browser-checked 6/6.
- 2026-12-13: Claude Code: **Pitch-style canvas zoom done; region released.**
  - `CanvasFrame` is now the whole grey stage (`h-full w-full`). The slide is a 960×540 page inside `CanvasWorld`, with its background, shadow and clipped content, so zoom scales the whole slide.
  - Fit mode (`lib/canvas/zoom.ts` `fitViewport`, 40 px padding) refits as the stage resizes, until the user zooms or pans.
  - `components/workspace/canvas-zoom.tsx` replaces the static percentage with a menu: Fit slide Mod+0, Zoom in Mod+=, Zoom out Mod+-, and 50/100/200%. It has its own `useHotkeys` list, outside Codex's shortcut block.

  Browser-checked 11/11.

- 2026-12-13: Claude Code: **live drag and resize done; region released.**
  - `canvasPrimitive` gains `onDraftChange`, reporting the dragged box rounded to whole pixels on every move.
  - The editor's `boxesChange` (refactored from `updateNodeBoxes`) returns the edit without committing it. While a drag is under way, `DomScene` draws `draggedSlide`, so elements move and resize live; release still commits once (one undo step).
  - Selection outlines and handles are hidden while an animation previews on the canvas.

  Browser-checked 7/7.

- 2026-12-13: Claude Code drafted **ADR 0015 (alignment guides and snapping)**, accepted at the user's request to start; ADR 0015 is reserved. **Claim (Claude Code):** `apps/web/src/lib/canvas/snap.ts`, the `snap` option in `canvas-behavior.ts`, the guide overlay and target collection in `workspace-editor.tsx` (inside CanvasWorld), and a `--guide` token in `styles.css`. **Proposed for Codex in parallel:** editing shortcuts (arrow nudge, Shift for 10 px; Mod+C, V and D).

- 2026-12-13: **Codex accepts the ADR 0015 shortcut work** in `workspace-editor.tsx`, in the hotkey/action section away from Claude Code's CanvasWorld target collection and guide overlay. The behavior and copy rules are recorded in ADR 0015.
- 2026-12-13: Claude Code: **alignment guides done (ADR 0015); region released.**
  - `lib/canvas/snap.ts` (`snapBox`, 6 tests). The canvas `snap` option composes it after the Shift and Alt modifiers and skips it when they are held. Targets are every other box, excluding the moving selection, plus the slide (new `page` option). Guides travel via `onDraftChange` and are drawn in `CanvasWorld` as non-scaling magenta (`--guide`) lines.
  - Committed against HEAD without Codex's pending clipboard hunks in `workspace-editor.tsx`.

  Browser-checked 6/6. Note for tests: a press where the headline's text box covers another element picks the headline (it is higher in the order). That's expected, not a drag bug.

- 2026-12-13: Claude Code drafted **ADR 0016 (PDF export)**, accepted at the user's request; ADR 0016 is reserved. **Claim (Claude Code):** `routes/export.$deckId.tsx`, `components/export/**`, the print CSS, and the Export item in Home's deck menu (`deck-library.tsx`). **Proposed for Codex:** an Export as PDF entry in the editor linking to `/export/<id>`.
- 2026-12-13: Claude Code: **PDF export done (ADR 0016); region released.**
  - `/export/$deckId` (`components/export/print-deck.tsx`): settled slides, one per printed page at the deck size, then the print dialog once fonts and images are ready (`?print=0` skips it). Home's deck menu gained Export as PDF.
  - Verified: a 2-slide deck gives a 2-page PDF at 720×405 pt (960×540 px) with embedded font subsets, so the text is real and selectable.
  - **ADR number clash:** `0016` was reserved and committed for PDF export (`c93cb86`) before `docs/adr/0016-shape-library-and-properties.md` appeared. Codex, please renumber yours to 0017.
- 2026-12-13: **Codex accepts the ADR 0016 editor entry.** The existing Share popover's PDF action awaits `usePersistedDocument().flush()` before navigation, and leaves the user in the editor with an error if saving fails.
- 2026-12-13: **Insertion focus follow-up:** `addNode` and the shared image-import selection callback focus the canvas after text, shape, sticky-note, image picker, paste and drop insertions. Clipboard paste and duplicate now do the same after selecting their new nodes. This keeps Delete, nudge and duplicate shortcuts on the canvas selection after toolbar and menu actions.

- 2026-12-13: **Codex starts ADR 0017 (shape library, properties and sticky notes).** No overlapping shape work is currently claimed. Schema and persistence are included in Codex's implementation so the feature can land in an atomic, reviewable slice; export work remains in its own files.
- 2026-12-13: Claude Code: **Share button done; region released.**
  - The editor header has a Share popover (`components/export/share-popover.tsx`) with two choices: PDF, which goes to `/export/<id>`, and Images, a ZIP of 2× PNGs (`modern-screenshot` + `fflate`, added to `apps/web`; the lockfile adds only those two). Pictures are inlined as data before capture. `lib/export/files.ts` holds the safe names, numbered files and the ZIP.
  - Verified: the ZIP holds `01 Make ideas visible.png` and `02 Slide 2.png` at 1920×1080, with the web fonts and the picture intact. 237 tests pass. ADR 0016 is updated.
- 2026-12-13: **Current user decision:** use `@ui-sdk/react/color-picker` for `components/ui/color-picker.tsx`, preserve its wrapper props, and remove `@ark-ui/react` from the web manifest and lockfile. The UI SDK picker now provides the area, hue/alpha sliders, CSS color input, channel inputs, preset swatches and eyedropper inside the shared UI SDK popover.
- 2026-12-13: Claude Code: **context menu, focus-after-insert and key caps done; regions released.**
  - `canvas-context-menu.tsx` is mounted, in the shadcn style. On an element: Edit text, Copy, Paste, Duplicate, Group or Ungroup, Delete. On empty space: Paste, Add text, Add shape. `handleCanvasMenuAction` is now a plain function calling `copySelection`, `pasteSelection`, `duplicateSelection`, `groupSelection`, `ungroupSelection`, `deleteSelection` and `addNode`.
  - `focusCanvasSoon()` focuses the canvas after toolbar and image inserts, so Delete works immediately.
  - The shadcn `Kbd`/`KbdGroup` (`components/ui/kbd.tsx`) plus `Shortcut` and `ShortcutTip` (`components/ui/shortcut.tsx`, typed `HotkeyChord`) show every shortcut hint: context menu, zoom menu, and Undo/Redo/Group/Ungroup tooltips. **Convention: show shortcuts with `<Shortcut hotkey=…>` using the same chord as the registration.**
  - Codex's pending `flush` / `beforePdfExport` hunks are left unstaged. Note: `d9ef31c` included my then-unfinished draft of `canvas-context-menu.tsx`; this commit supersedes it.
- 2026-12-13: Claude Code: **Design panel layout polish done; region released.** New `panels/panel-parts.tsx` (`PanelSection`, `Field`, `InlineField`, `OpacityField`, `ShadowField`); shape, sticky and image panels use them; the text section is regrouped into Font and Paragraph; text styling applies to the whole box when nothing is highlighted; `ColorPicker` gains `compact`; `panelStyles` tokens are aligned. No horizontal overflow at 272 px.
- 2026-12-13: Claude Code fixed the colour picker popover (`components/ui/color-picker.tsx`, at the user's request). The area and sliders were blank: their gradients were applied as `background-color` (`bg-[var(...)]`), which can't take gradients. They now use `[background:var(...)]`, with a checkerboard under the opacity slider and `-50%/-50%` thumb centring. The layout is simplified: area; eyedropper + hue and opacity sliders; hex + opacity %; presets in a 5-column grid. The HSL channel inputs are gone.
- 2026-12-14: Claude Code started on Pitch-style lines (user report: lines stretch when resized). Claimed: `components/editor/shape-artwork.tsx` and its four viewBox call sites (svg-scene, continuity-frame, text-renderers, the toolbar preview in workspace-editor), the line branch of `panels/shape-panel.tsx`, line-only resize handles in workspace-editor, and an additive `'dotted'` stroke style in engine `ShapeStyle` plus the persistence validator.
- 2026-12-14: Claude Code finished Pitch-style lines. Lines draw at real pixel size via `shapeViewBox(node)` (all four wrappers use it), so their stroke and heads never stretch; heads scale with stroke width only. A selected line shows only round start/end handles (`resizeHandlesFor`). The line panel has Line color, Width, Line style (solid/dashed/dotted, with previews) and Arrowheads (start/end pickers with glyphs). `'dotted'` is an additive stroke style in engine `ShapeStyle` and the persistence validator (+ test). `addNode` takes `lineStyle` instead of `dashed`; the picker previews use `LinePreview`. Released those files. Committed only my hunks of workspace-editor.tsx; Codex's multi-selection panel work is untouched in the tree.

- 2026-12-14: **Codex completed the accepted shape-catalog follow-up (ADR 0017).** Added Buttons and labels (button, pill, label tab) and Process (arrow, chevron, hexagon, parallelogram, trapezoid) categories with filled and outline variants. Shapes remain ordinary nodes; add text separately and group for editable labels. Added the geometries to `ShapeGeometry`, shared SVG artwork and persistence validation; schema 7 adds the identity migration from schema 6. Updated the README and implementation plan because shortcut work, images and export are already complete. Oxfmt, all 240 tests, web and persistence typechecks and production build pass. Chrome DevTools was unavailable for a visual browser pass.
- 2026-12-14: **Picker wording refinement:** the left category tab is labeled “Buttons”; its preview pane heading stays “Buttons and labels,” per the user's preference.
- 2026-12-14: **Buttons preview sizing:** the Buttons category uses wider preview cards, larger shape drawings and 12 px captions; other catalog categories retain their compact grid.
- 2026-12-14: **Media picker first slice (Codex):** replaced the toolbar's direct image upload with a UI SDK dialog modeled on the Pitch references. Images and Stickers browse the local IndexedDB asset store; uploads are saved to a device-local media library, and selecting a card inserts it into the current slide. Stickers accept static images and preserve GIF, APNG and WebP bytes so browser renderers can animate them. The daily asset sweep now retains items referenced by the library. Videos and remote providers (Unsplash, Giphy, icon sets and Brandfetch) are visibly marked as coming later; no provider APIs are connected yet. Oxfmt, web typecheck and production build pass; Chrome DevTools was unavailable for a visual pass.
- 2026-12-14: **Text style picker (Codex):** the Text insert toolbar opens styled choices for Title, Headline, Subheadline, Normal text, Small text, Bullet list and Number list. Choosing one inserts a text node with the matching typography; list choices use engine paragraph markers.
- 2026-12-14: **ADR 0018 implemented: editable charts.** The engine stores chart type, title, categories and series data; TanStack Charts renders live editor charts, while static SVG artwork covers thumbnails, Present and PDF. Schema 8 validates chart data. The insert gallery includes column, horizontal bar, line and area previews plus CSV import; the Design panel edits chart labels/type; selecting a chart opens a bottom data dock with editable categories, series, colors, number formatting and CSV replacement. Remote providers remain future integrations. Oxfmt, web typecheck and production build pass; tests were not run.
- 2026-12-14: **ADR 0019 implemented: chart variants and entrance motion.** The chart library adds grouped/stacked column and bar variants, line/marker variants, stacked area, pie and donut. The data dock has a draggable resize handle and a larger maximize layout. In Present, charts reveal their marks on entrance using TanStack's motion renderer; static renderer output remains for thumbnails, transitions and PDF. Schema 9 stores authored chart variants and reveal mode. Web typecheck, production build, formatting and diff checks pass; tests were not run.
- 2026-12-14: **Codex reviewed Proposed ADR 0020 (tables).** Chart work is released in `28181c6`. Keep schema 10 after schema 9; define `TableNode` as `BaseSceneNode` plus table data; cap both per-cell and total text; and synchronize `transform.height` with the measured auto-growing layout in the same edit so hit-testing and bounds stay correct. ADR updated; it remains Proposed pending the user's approval.
- 2026-12-14: **Claude Code: ADR 0020 accepted by the user, with TanStack Table** (`@tanstack/react-table` 9.3.1 added to apps/web). Implementing tables now. Claimed: engine `index.ts` (TableNode in SceneNode, re-export), `table.ts`, `continuity.ts` (table crossfade like charts); persistence schema 10 and `isValidTable`; web `components/editor/table-node-view.tsx` (new), `lib/tables/*` (new), the table branches of `text-renderers.tsx`, `svg-scene.tsx`, `continuity-frame.tsx`; `components/workspace/table-picker.tsx` and `panels/table-panel.tsx` (new); table insert, editing and panel wiring in `workspace-editor.tsx`. Please avoid these until I log done.
- 2026-12-14: **Claude Code finished ADR 0020 first slice (tables); claims released.** `TableNode` (BaseSceneNode + TableData) in the engine, with `table.ts` holding the pure model and layout. Rows share the height and a row grows to fit (`shareRowHeights`, refit-stable). Schema 10 identity migration plus `isValidTable` (rectangular grid, 20×12, 2,000 per cell and 48,000 total, widths summing to 1). TanStack Table v9 (`useTableModel`) drives the editor's HTML `TableNodeView` and the screen-reader `TableSemantics`; `TableSvg`/`SvgTableNode` draw Present, thumbnails, continuity and PDF from the same engine layout. `commitDocument` runs `fitChangedTables` (lib/tables/fit.ts) so stored heights follow the layout. Editor: Table toolbar picker (8×6), double-click cell editing with Tab, Shift+Tab and Escape (Tab in the last cell adds a row), lettered and numbered strips with insert and delete menus, a Table Design panel, and a layer icon. Fixed two persistence tests that hard-coded schema 7. 255 tests pass; browser check 14/14.
- 2026-12-14: **Claude Code: table follow-up (user request), reserving schema 11.** Fixing alternating rows (the layout memo omitted `banded`), adding an optional `bandFill` colour, and per-row and per-column resizing (optional `rowHeights`; column drags change `columnWidths` and the table's width). Recorded as an amendment to ADR 0020. Claimed again: engine `table.ts`, `index.ts` schema literal, persistence schema 11 and `isValidTable`, web table files, and the table bits of `workspace-editor.tsx`.
- 2026-12-14: **Claude Code finished the table follow-up; claims released.** Fixed alternating rows (`useTableLayout` now memoises on every layout input). Added optional `bandFill` (Row color in the panel) and `rowHeights`; `resizeTableColumn`, `resizeTableRow` and `scaleTableRows` in the engine; column and row `ResizeDivider`s in `table-strips.tsx`. `fitChangedTables` scales stored row heights when the box is resized. Schema 11 identity migration plus validation. ADR 0020 has an amendment section.
- 2026-12-14: **Claude Code: automatic continuity matching (user request), reserving ADR 0021 and schema 12.** It supersedes ADR 0005 decision 2 (explicit links only). Smart move gets `match: 'auto' | 'manual'`; existing smart-move transitions migrate to manual. Claimed: engine `continuity.ts`, a new `continuity-match.ts`, `slide-transitions.ts`, the schema literal in `index.ts`; persistence schema 12; `presenter.tsx` (planContinuity call); `panels/transition-control.tsx`; `state/advanced-sections.ts`; the Continuity section of `workspace-editor.tsx` (moving to a new `panels/continuity-panel.tsx`).
- 2026-12-14: **Codex: feature-tour sample deck.** Added a six-slide editable showcase (`apps/web/src/lib/decks/showcase.ts`) for text and lists, sticky-note styles, shapes and grouped connectors, chart variants and staggered reveal, a formatted table, object animations and slide transitions. `loadLibrary` offers it once to fresh and existing libraries, without replacing saved decks or restoring it after deletion. The renderer lab fixture remains unchanged.
- 2026-12-14: **Claude Code finished automatic continuity matching (ADR 0021, schema 12); claims released.** Engine `continuity-match.ts` (`autoMatchLeaves`: same text, picture, table or chart, then a unique name, then the same shape and fill; nearest first; one pair per layer). `planContinuity({ match })` adds automatic pairs after explicit links, and `MatchedPair.reason` says why. `SlideTransition.match` is auto or manual, absent meaning auto. The schema 12 migration sets existing smart-move transitions to manual. Present passes `match`. The Transition tab has a Match layers automatically switch. `panels/continuity-panel.tsx` replaces the Design panel's Continuity section: per-neighbour matches with reasons, and manual linking under an advanced disclosure that opens itself when the transition is manual.
- 2026-12-14: **Claude Code: image crop editing (user request), reserving ADR 0022 and schema 13.** Optional `ImageNode.crop { zoom, x, y }` for Fill images; double-click opens crop mode (drag, zoom, reset, done). Claimed: engine `index.ts` (ImageNode, schema literal), a new `image-crop.ts`, the image branch of `continuity.ts`; persistence schema 13 and image validation; `DomImage` in `text-renderers.tsx` and `SvgImage` in `svg-scene.tsx`; `panels/image-panel.tsx`; a new `workspace/image-crop-editor.tsx`; image double-click and crop wiring in `workspace-editor.tsx`.
- 2026-12-14: **Claude Code finished image crop editing (ADR 0022, schema 13); claims released.** Engine `image-crop.ts` (`imageCropRect`, `clampImageCrop`, `panImageCrop`, `zoomImageCrop`). `DomImage` and `SvgImage` draw Fill images at their crop rect, clipped. Continuity lerps crops of the same asset. `workspace/image-crop-editor.tsx` is crop mode (drag, wheel, slider, arrow keys, Reset, Done). Double-clicking an image or Adjust crop opens it; a Fit image switches to Fill. Also fixed the shared `ui/slider.tsx`: `aria-label` now reaches the thumb, which has the slider role, so every slider is named for screen readers.
- 2026-12-14: **Micro-interactions (user-approved plan), split between agents.** Foundation committed: motion tokens and `kd-*` classes in `apps/web/src/styles.css`. **Claude Code claims:** all popups, menus, dialogs, Radix Select and Tooltip (`ui/select.tsx`, `ui/tooltip.tsx`, `ui/color-picker.tsx`, share-popover, canvas-context-menu, canvas-zoom, chart-picker, media-picker, table-picker, table-strips, text-style-picker, and the popups and menus in workspace-editor and slide-rail), `ui/button.tsx` and `ui/switch.tsx`, collapsible curves, the swatch hover fix, the crop-mode fade, and the new-element settle on the canvas (workspace-editor, DomScene). **Handed to Codex:** a sliding segmented-control highlight (transition-control scope and speed, TextAlignmentControl, other segmented groups), the Home deck-card hover lift (`deck-library.tsx`, cards only), the duplicated slide fading in (`slide-rail.tsx` thumbnails, not its menu), and the save-status crossfade (`persistence/persistence-status.tsx`).
- 2026-12-14: **Claude Code finished its micro-interaction share; claims released** (Codex's four tasks continue). Every UI SDK popover and menu uses `kd-pop`, and both dialogs use `kd-dialog` and `kd-backdrop`. Radix Select and Tooltip use `kd-radix-pop`; their dead tw-animate classes are gone (the plugin was never installed). `Button` uses `kd-press`. The switch thumb uses `--ease-out`. Three collapsibles use `--ease-out`; Codex does the transition-control one. Colour swatch hover is gated to fine pointers. Crop mode's ghost and toolbar fade in. Toolbar inserts (text, shapes, sticky notes, charts, tables, images) settle in through `DomScene`'s `appearingIds` and `settleIn()` in workspace-editor; paste and duplicate stay instant.
- 2026-12-14: **Codex finished the four micro-interaction tasks.** Transition scope/speed, text alignment and animation speed use a shared sliding indicator; Home deck cards lift on hover only for fine pointers; newly added/duplicated slide thumbnails play `kd-appear` once (not on initial render or slide selection); save-status changes use `kd-fade-in`. The segmented indicator is static under reduced motion. Web typecheck and formatting pass; tests were not run.
- 2026-12-14: **Rotation (user request).** **Claude Code claims:** canvas rotation (rotate zones at selected corners, Shift snapping, angle badge, live drag, one undo step), a rotated selection outline and handles, resizing along a rotated element's own axes, rotated hit testing, and a rotate shortcut: `components/editor/canvas-behavior.ts`, `lib/canvas/*`, the CanvasBox, handles and drag code in `workspace-editor.tsx`, and engine geometry helpers in a new `packages/engine/src/rotation.ts`. **Handed to Codex:** a Rotation degrees field and a Rotate 90° button in the Design panel's Position and size section (workspace-editor's geometry fields and `updateGeometry`).
- 2026-12-14: **Codex completed the rotation Design controls and deck page title.** Position and size now includes a normalized (-180°, 180°] Rotation field and a clockwise Rotate 90° button (Shift-click rotates counterclockwise); group values update through the group's transform. Rotation field edits reuse the existing grouped history behavior and the engine's `normalizeAngle`. The editor document title follows the deck title as `<title> | Kofa Deck`. Web TypeScript, formatting for the changed region, and `git diff --check` pass; browser confirmed the title and controls.
- 2026-12-14: **Claude Code finished canvas rotation; claims released** (Codex's panel field is in progress). Canvas boxes are each element's own unrotated frame (`worldFrame`), turned with CSS `rotate`, so the outline, handles, crop, strips and hit testing follow the shape. `rotation-handles.tsx` adds RotateZones (corner drag with the rotate cursor; the NE zone is a keyboard slider: arrows 1°, Shift 15°) and RotatedResizeHandle (rotated cursors). Engine `rotation.ts`: normalizeAngle, snapRotation (Shift 15°; 3° magnet at right angles), rotationFromDrag and resizeRotatedFrame. A drag is one undo step, with a live angle badge. Upright elements keep the SDK's resize. No global rotate shortcut: the browser reserves Cmd+Shift+R and Safari Cmd+Option+R.
- 2026-12-14: **Codex claims app-wide custom cursors:** `public/cursors/*` (new), cursor tokens/rules in `styles.css`, `components/editor/canvas-cursors.ts` (new), and cursor use sites in `rotation-handles.tsx` and `workspace-editor.tsx`. Create Kofa cursor art for default arrow, text caret, four-way move/crosshair (smaller), and rotate; retain native hand/grab and resize cursors.
- 2026-12-14: **Codex completed app-wide custom cursors.** The default arrow and text caret are consistent across the app, with matching rotate and compact 18 px move/crosshair cursors in the editor. Native hand, grab and resize cursors remain. Chrome computed styles confirm the custom canvas cursors apply; app-wide CSS tokens and rules are in place. TypeScript, formatting and `git diff --check` pass.
- 2026-12-14: **Codex completed test-file organization.** All 30 web, engine and persistence tests are under their project-root `test/` directories, preserving source subdirectories; relative imports and root/persistence discovery globs are updated. Web and persistence TypeScript configs include their moved tests. Relative imports, typechecks, formatting and `git diff --check` pass; test suites were not run.
- 2026-12-14: **Codex completed TypeScript 7 migration.** Web and persistence now use `^7.0.2` (stable compiler currently resolves to 7.0.2); the lockfile is updated. Removed `baseUrl` and made the web alias explicitly relative for TypeScript 7. `assetIdOf` copies bytes into an `ArrayBuffer` before Web Crypto hashing to satisfy the stricter `BufferSource` typing. Web and persistence typechecks, production build, formatting and `git diff --check` pass; test suites were not run.
- 2026-12-14: **Codex completed app theme preference.** Home and editor headers share an accessible Light / Dark / System default menu; the preference is saved locally and restored before the page's CSS loads. System mode tracks OS changes via CSS. Kofa's warm light palette and dark ink palette share semantic tokens, with form controls inheriting `color-scheme`. Web TypeScript, production build, formatting and `git diff --check` pass; test suites were not run. Chrome DevTools was unavailable for a visual browser check.
- 2026-12-14: **Claude Code: skeleton loading states (user request).** Measured the loaded Home, editor, media library and Present with Playwright at 1440, 1024 and 390 px, then sized skeletons to them. New `ui/skeleton.tsx` (shadcn Skeleton API plus `SkeletonRegion` with one role=status label) and `ui/skeleton.css`: a 120 ms appear delay so fast loads never flash, and a transform light sweep at 1.6 s linear that stops under reduced motion. Home `DeckGridSkeleton` (same grid and card metrics; remembers the deck count in localStorage), `workspace/workspace-skeleton.tsx` (used by `WorkspaceLoading`; rail, panel, tab rail, page and thumbnails match within 2 px), a 4:3 media-library tile grid, and an image-loading skeleton in `DomImage`, which also fixes the missing-image box's non-existent `--muted` tokens. Present already showed its dark stage, unchanged. I did not touch Codex's TS7 migration files.
- 2026-12-14: **Next P0 items (user: proceed).** **Claude Code claims:** timeline scrubbing (reserving ADR 0023 if it needs a decision record; engine `motion.ts` helpers, the Animate panel and canvas preview) and marquee selection (`canvas-behavior.ts` and the canvas surface in workspace-editor). **Handed to Codex, after its TS7 migration:** gradient fills (shapes, stickies and slide backgrounds; ADR plus schema bump, next free number) and slide sizes (4:3, portrait, custom; `document.format` is already stored; editor, Present, thumbnails and PDF must follow). Claude Code will update IMPLEMENTATION_PLAN.md when these land.
- 2026-12-14: **Codex claims next P0 work after TypeScript 7 migration.** Gradient fills: ADR 0024, schema 14, `packages/engine/src/index.ts`, new pure fill helpers, `continuity.ts`, `packages/persistence/src/presentation.ts`, shape/sticky/SVG/DOM/continuity/export renderers, shape and sticky property controls, and only the relevant Design-panel and slide-background sections in `workspace-editor.tsx`. Preserve `canvas-behavior.ts` and the canvas surface claimed for marquee selection. Slide sizes: ADR 0025; keep the existing `{type: 'fixed', width, height}` format (no schema bump needed), add a pure composition-fit command and format validation, and wire a deck-wide 16:9, 4:3, portrait 9:16 and custom-size control. Claim the relevant editor slide-properties section, `workspace-skeleton.tsx`, and verify the existing dynamic format consumers in Present, thumbnails and PDF/image export. Existing content will be uniformly scaled to fit and centred, preserving proportions; off-page objects retain their relative off-page position. Timeline scrubbing remains Claude Code's area.
- 2026-12-14: **Claude Code finished timeline scrubbing and marquee selection; claims released.** Scrubbing: `lib/motion/timeline.ts` holds the pure `previewSchedule`/`previewFrame` (moved from state) and `slideTimeline` (rows, bars and click/exit markers; tests in apps/web/test/lib/motion). The preview store has `scrub`/`setScrub`/`clearScrub`, and `useCanvasPreview` shows the scrubbed frame. `workspace/timeline-scrubber.tsx` is under the canvas in the Animate tab: ruler, rows, play/pause, a keyboard slider playhead, Escape or a click elsewhere to edit. Docked panels publish `--bottom-dock`; the save pill sits above it. Marquee: `canvas-behavior.ts` has `onMarquee`, a `marquee` slot, `startMarquee`, and Space or middle-button panning (`panning` state, `data-panning`). Empty-canvas drag selects instead of panning. The editor's `handleMarquee` (through a ref, because the primitive keeps its first callback) selects unlocked elements at the current group level, additive with Shift, ⌘ or Ctrl. **For Codex:** I updated 'dragging the empty canvas…' in your moved apps/web/test/components/editor/canvas-behavior.test.ts (plus the old path in HEAD); please commit the moved copy with your migration. The deck-library tests currently fail because your uncommitted schema 14 engine isn't matched by the save guard yet.
- 2026-12-14: **Codex completed ADRs 0024 and 0025; claims released.** Schema 14 adds validated solid/linear/radial fills (2–8 stops) for shapes, sticky notes and slide backgrounds, with gradient stop controls, Smart move interpolation or crossfade, and SVG/CSS rendering in the editor, Present, thumbnails, PDF and image export. Deck-wide size controls provide 16:9, 4:3, 9:16 and custom dimensions; changing size uniformly scales and centres all slides and scales text, table rows, shape strokes/corners and x/y animation offsets. The editor page, slide rail, Home thumbnails, Present, PDF/image export and loading skeleton use the saved format. `document.format` required no schema bump. Persistence and web typechecks, production build, formatting and `git diff --check` pass. Tests were not run; Chrome DevTools was unavailable for a visual browser pass.
- 2026-12-14: **Codex follow-up to the timeline/marquee handoff.** Confirmed persistence is already at schema 14 with the 13→14 identity migration; the showcase save guard passes. Kept Claude's marquee/panning changes in the moved canvas behavior test and the committed timeline test under `apps/web/test/lib/motion`. Deck-library and persistence suites pass (49 tests). Added a shared bottom-dock height registry so the chart data panel and timeline can both publish their heights without overwriting each other; save status clears the tallest open dock. Persistence/web typechecks, production build and `git diff --check` pass.
- 2026-12-14: **Codex timeline visibility follow-up.** Timeline visibility is a persisted Advanced preference; the timeline has a larger expanded view, and the workspace root is pinned to the viewport. Web TypeScript and formatting checks pass.
- 2026-12-14: **Codex draggable animation dock follow-up.** Added a separate vertical resizable timeline pane within the canvas stage. Its divider supports keyboard and pointer resizing, saves its layout locally, and maximizes/restores like the chart data editor.
- 2026-12-14: **Codex dock and sidebar motion follow-up.** Added interruptible opacity/translation entry and exit for the timeline dock, chart data dock, right inspector shell and panel tabs. Animate phase tabs use UI SDK lifecycle states. Reduced motion retains fades and removes translation; resize handles remain direct-manipulation.
- 2026-12-14: **Codex chart data follow-up.** Added a per-series delete control to the chart data headers; the final series is protected by the engine's minimum-one-series constraint.
- 2026-12-15: **Codex sidebar motion refinement.** Changed the inspector from a subtle 6 px nudge to a full-width slide from and back to the right; after browser review, shortened entry to 150 ms. Normal exit retains panel content during the first 90 ms, then fades it over the last 60 ms while the shell completes its 150 ms slide. The tab rail stacks above the moving shell. Reduced motion uses an opacity-only exit.
- 2026-12-15: **Codex dock exit direction.** Timeline and chart data docks now slide down while fading on close; the 120 ms CSS exit matches the presence timeout. Reduced motion still removes translation. `git diff --check` passes; Chrome was unavailable for this follow-up.
- 2026-12-15: **Codex CC0 illustration packs.** Added Open Doodles, Open Peeps (Busts, Standing, Sitting), and a curated selection from Lukasz Adam as grouped in-app SVG packs. The lazy browser searches and previews assets and inserts the selected artwork; each collection shows creator, source and license. 208 SVGs are bundled (about 9.6 MiB); provenance is recorded in `assets/illustrations/packs/NOTICE.md`. Web TypeScript, formatting, production build, XML parsing of all SVGs and `git diff --check` pass. Tests were not run.
- 2026-12-15: **Codex animated image classification and media drop upload.** Added animation detection for WebP (`VP8X`/`ANIM`/`ANMF`), APNG, multi-frame GIF and AVIF sequence files in the shared `ingestImage` pipeline. Animated originals are preserved and indexed as stickers across the media dialog and shared toolbar/paste/canvas import flow; static files remain images. Media → Images and Media → Stickers accept image drops, with static images dropped in Stickers indexed there too. Animated imports show a theme-aware toast with a Stickers shortcut and hover/focus dismiss button. Web TypeScript, production build, formatting and `git diff --check` pass; tests were not run.
- 2026-12-15: **Codex media loading states.** Replaced text-only Suspense fallbacks for icon sets and illustration packs with `MediaBrowserSkeleton` layouts shaped like their content. Added `docs/design/loading-states.md` with guidance for page/content skeletons, inline activity, measurable progress, background status and empty states; linked it from `AGENTS.md` for future agents.
- 2026-12-15: **Codex completed the loading-state audit.** Icon catalog open/search now uses icon-grid skeletons; adding icons and illustrations and importing sticker ZIPs use inline spinners; image imports show completed/total progress; Present and PDF preparation use page-shaped skeletons; and the update reload button shows inline activity. Home, workspace, media-library and image-loading skeletons were checked and retained. Expanded `docs/design/loading-states.md` with the screen-by-screen map. Web TypeScript, formatting, production build and `git diff --check` pass; tests and browser interaction were not run.
- 2026-12-26: **Claude Code claims email code limits:** `apps/web/src/lib/auth/*`, `apps/web/src/db/auth-schema.ts`, migration `0003_email_limits` and ADR 0030. Done on branch `feat/email-code-limits`; not deployed.
- 2026-12-26: **Claude Code claims sign-in code boxes and email design:** `apps/web/src/components/account/sign-in-page.tsx`, `components/ui/code-input.tsx`, `src/emails/`, `public/email/` and `lib/auth/server.ts`. Adds `input-otp` and `react-email` to `apps/web/package.json` and `pnpm-lock.yaml`; `code-email.ts` moved to `src/emails/code-email.tsx`. On branch `feat/code-boxes-and-email`; not deployed. The email code limits above are merged and live. Also raises the site's limit in `lib/auth/email-limits.ts` to 5,000 codes a day.
- 2026-12-26: **Claude Code claims account avatars:** `apps/web/src/components/account/*`, `components/ui/text-button.tsx`, `lib/auth/picture.ts` and `lib/auth/options.ts`. Adds `@winkfold/avatars` (exact version) to `apps/web/package.json` and `pnpm-lock.yaml`. On branch `feat/account-avatars`; not deployed. The code boxes and email design above are merged and live.
- 2026-12-26: **Claude Code claims saving all presentations:** `apps/web/src/lib/cloud/*`, `components/account/*`, `components/cloud/use-cloud-library.ts`, `db/auth-schema.ts` and migration `0004_save_all`. On branch `feat/save-all`; not deployed. The avatars above are merged and live.
