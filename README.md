<img src="apps/web/public/favicon.svg" alt="Kofa Deck logo" width="64" height="64">

# Kofa Deck

**An open-source, motion-first presentation studio that works offline and keeps your decks on your device.**

Kofa Deck aims for the creative polish of Pitch, the precision of Figma and the presentation quality of Keynote, with the freedom of open-source software: offline editing, portable documents and independent hosting. The editor is simple by default, with advanced controls one click away for anyone who wants them.

> **Status: early prototype.** The editor and presenting work in the browser today. Accounts, collaboration, AI, export and desktop apps are planned but not built yet. Expect breaking changes.

## What works today

- **Editor** (`/workspace`): slides, text and shapes, nested groups, mixed text styles, undo and redo, and a right-click menu. Animations and slide transitions are chosen from picture cards, with exact controls behind an Advanced switch in each section.
- **Element animations:** Fade in and Slide up, down, left or right, at Slow, Normal or Fast. Each can play on click, with or after the previous one, or when the slide appears; there's an order list and an in-panel preview.
- **Slide transitions:**
  - **Push:** the next slide pushes the current one away.
  - **Cover:** the next slide slides over the current one.
  - **Fade.**
  - **None.**
  - **Smart move:** elements linked across slides morph into their new place, for example after Duplicate slide.
- **Presenting** (`/present`): full screen, keyboard and click navigation, animation steps, deep links to a slide, and fullscreen.
- **Local-first:** decks autosave to the browser with crash recovery, warn when another tab has changed the same deck, and keep working offline after one visit. An in-app prompt offers new versions instead of swapping code under you.
- **Fonts:** a bundled open-licence core set (Fraunces, Source Serif 4, Instrument Sans, Bricolage Grotesque, Plus Jakarta Sans, IBM Plex Mono), more families downloaded on first use, and system fallbacks. Everything is served from Kofa's own origin.

## Run it

Requires Node 22+ and pnpm 10.

```sh
pnpm install
pnpm dev                         # http://localhost:3000
pnpm test                        # engine, persistence and web unit tests
pnpm format:check                # oxfmt
pnpm build                       # production build into apps/web/dist
pnpm --filter @kofa/web start    # serve the production build
```

Offline support registers only in production builds, so try it with `build` and `start`.

| Route             | What it is                                           |
| ----------------- | ---------------------------------------------------- |
| `/workspace`      | The editor                                           |
| `/present`        | Full-screen presenting (`?slide=3` opens slide 3)    |
| `/animate-lab`    | The Animate panel and transition picker on their own |
| `/continuity-lab` | Play, scrub and inspect one Smart move transition    |
| `/renderer-lab`   | The same scene in DOM and SVG, side by side          |
| `/`               | Lab home                                             |

## How it's built

A pnpm workspace (no Turborepo):

- **`packages/engine`** (`@kofa/engine`): the platform-independent core, with no React, DOM or storage. It covers:
  - the versioned document model (schema 3: nested groups, styled text runs, per-slide animation timelines);
  - editing commands and undo history;
  - text layout;
  - the scene graph (world and local space, group and ungroup, hit-testing);
  - the deterministic motion timeline, animation presets and slide transitions;
  - Smart move continuity;
  - the font registry.
- **`packages/persistence`** (`@kofa/persistence`): revisioned, checksummed snapshots on a small key-value adapter, with crash recovery, schema migrations, a save guard and stale-tab detection. It has memory and IndexedDB adapters.
- **`apps/web`** (`@kofa/web`): TanStack Start with Tailwind CSS, shadcn/ui, Reicon icons, Zustand for UI state and UI SDK for canvas interactions.

Design decisions are recorded as ADRs in [`docs/adr`](docs/adr):

| ADR                                                       | Decision                              | Status   |
| --------------------------------------------------------- | ------------------------------------- | -------- |
| [0001](docs/adr/0001-browser-first-engine-lab.md)         | Browser-first engine lab              | Accepted |
| [0002](docs/adr/0002-shared-text-layout-for-renderers.md) | Shared text layout for renderers      | Accepted |
| [0003](docs/adr/0003-deterministic-motion-timeline.md)    | Deterministic motion timeline         | Accepted |
| [0004](docs/adr/0004-local-persistence-and-recovery.md)   | Local persistence and recovery        | Accepted |
| [0005](docs/adr/0005-cross-slide-continuity.md)           | Cross-slide continuity (Smart move)   | Accepted |
| [0006](docs/adr/0006-offline-app-loading.md)              | Offline app loading and update prompt | Accepted |
| [0007](docs/adr/0007-rich-text-runs-and-fonts.md)         | Rich text runs and fonts              | Accepted |
| [0008](docs/adr/0008-nested-groups.md)                    | Nested groups                         | Accepted |
| [0009](docs/adr/0009-slide-animation-authoring.md)        | Slide animation authoring             | Accepted |
| [0010](docs/adr/0010-font-delivery.md)                    | Font delivery                         | Accepted |
| [0012](docs/adr/0012-simple-by-default-editor.md)         | Simple-by-default editor              | Accepted |

ADR 0011 (lists, per-slide transitions, Exit animations, Grow and Shrink, as one schema bump) is being planned.

## Roadmap

Next up: bullet and numbered lists, per-slide transitions, Exit animations, and a home screen of recent decks. Later: images and media, export to PDF and PowerPoint, real-time collaboration, an AI collaborator inside the workspace, and desktop apps. The full product direction is in [`IDEA.MD`](IDEA.MD), and the phased plan is in [`IMPLEMENTATION_PLAN.md`](IMPLEMENTATION_PLAN.md).

## Contributing

The project is in an early, fast-moving phase. Read [`AGENTS.md`](AGENTS.md) for the repository rules: keep the engine free of UI, browser and storage APIs; use shadcn/ui and Reicon for controls; and use plain language in the UI ([`docs/design/ui-copy.md`](docs/design/ui-copy.md)). Two coding agents (Codex and Claude Code) work in this repository at the same time and coordinate through [`docs/agent-coordination.md`](docs/agent-coordination.md); contributors can follow the same convention of claiming an area before editing it. Reusable agent skills live in `agent-skills/`; `.claude/skills` and `.opencode/skills` point to them.

## Licence

[Apache License 2.0](LICENSE), copyright 2026 OSSAfrica. See [`NOTICE`](NOTICE) for third-party material that keeps its own licence: the agent skills from Emil Kowalski (MIT) and Vercel (Apache-2.0), and the open-licence fonts (SIL OFL 1.1).
