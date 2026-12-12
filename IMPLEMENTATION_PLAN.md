# Implementation plan

Desktop work is deferred. The first target is a browser lab that validates the presentation engine before it becomes a full workspace application. Use pnpm workspaces without Turborepo.

## M0 — Foundations and experiments

1. **Renderer comparison** — Render one canonical scene through DOM and SVG; compare selection, transforms, text and scaling. Current: shared fixture, DOM editing interactions, and matching text layout; SVG remains view and selection only.
2. **Document and geometry** — Define a versioned document shape and test coordinate transforms, groups and zoom. Current: versioned scene nodes, immutable move/resize commands, and UI SDK pan, zoom, move and resize are implemented and covered by interaction tests. Nested groups remain open.
3. **Typography** — Current: typed text styles and shared, measurement-driven line layout feed both DOM and SVG. A Chrome comparison measured matching line positions within 0.5 CSS px. Font choice, mixed styles and export parity remain for follow-up.
4. **Motion** — Add a serializable timeline and deterministic seeking, then test continuity between slides.
5. **Local persistence** — Validate recovery and offline edits in browser storage.
6. **Architecture decisions** — Resolve framework, renderer, document schema, collaboration and license with small prototypes and written ADRs.

## First useful product slice

Build the web editor around a platform independent TypeScript engine. Keep browser storage and browser rendering behind adapters so they do not become engine dependencies. Use Zustand for transient selection and panel state, then add offline save, undo/redo and basic shapes/text before cloud or AI work. Drizzle manages workspace and presentation metadata; it does not replace local presentation content.

## Deferred

- Desktop packaging and native APIs.
- Mobile companion.
- Cloud accounts, hosted sync and multiplayer.
- AI generation and provider configuration.
- PowerPoint and PDF export.
- TanStack Oracle and other testing utilities, until the core experiments are ready for that validation pass.

These are part of the larger product direction but are not needed to learn from the first engine experiments.
