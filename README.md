# Kofa Deck

An open source presentation studio, starting as a browser-based Creative Engine Lab. Desktop packaging is intentionally out of scope for this milestone.

## Run it

```sh
pnpm install
pnpm dev            # web app on http://localhost:3000
pnpm test           # engine, persistence and web unit tests (Node test runner)
pnpm format:check   # oxfmt
pnpm build          # production build into apps/web/dist
pnpm --filter @kofa/web start   # serve the production build (vite preview)
```

The offline service worker only registers in production builds, so try offline behaviour with `build` and `start`, not `dev`.

## What's here

| Route             | What it is                                                                                                                                                                                                                        |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/workspace`      | The editor prototype: slide rail, canvas, inspector, rich text formatting, undo and redo, and autosave to this device with recovery and stale-tab conflict handling.                                                              |
| `/present`        | Full-screen presenting with continuity transitions and saved animation timelines. Advancing with arrows, Space, Enter or click fires animation steps before changing slides. `?slide=` deep links; F for fullscreen, Esc to exit. |
| `/continuity-lab` | Play, scrub and inspect one continuity transition.                                                                                                                                                                                |
| `/renderer-lab`   | The same scene rendered through DOM and SVG, for comparison.                                                                                                                                                                      |
| `/`               | Lab home.                                                                                                                                                                                                                         |

Decks are saved in the browser (IndexedDB) and the app keeps working offline after one online visit.

## Packages

- **`packages/engine`** (`@kofa/engine`): the platform-independent core, with no React, DOM or storage.
  - The versioned document model: schema 3, with nested groups and per-slide animation timelines.
  - Editing commands and undo history.
  - Text layout, including styled runs.
  - The deterministic motion timeline.
  - Cross-slide continuity, including duplicate, link and unlink.
  - The scene graph: matrices, world and local space, group, ungroup, reparent and hit-testing.
  - The font registry.
- **`packages/persistence`** (`@kofa/persistence`): revisioned, checksummed local snapshots on a small key-value adapter, with crash recovery, schema migrations and stale-tab detection. It ships memory and IndexedDB adapters.
- **`apps/web`** (`@kofa/web`): the TanStack Start app, using Tailwind CSS, shadcn/ui, Reicon, Zustand for transient UI state, and UI SDK for canvas interactions.

## Decisions

Architecture decisions are recorded in [`docs/adr`](docs/adr):

| ADR  | Topic                            | Status   |
| ---- | -------------------------------- | -------- |
| 0001 | Browser-first engine lab         | Accepted |
| 0002 | Shared text layout for renderers | Accepted |
| 0003 | Deterministic motion timeline    | Accepted |
| 0004 | Local persistence and recovery   | Accepted |
| 0005 | Cross-slide continuity           | Accepted |
| 0006 | Offline app loading              | Accepted |
| 0007 | Rich text runs and fonts         | Accepted |
| 0008 | Nested groups                    | Accepted |
| 0009 | Slide animation authoring        | Accepted |

## Working on this repository

- pnpm workspaces, no Turborepo. Keep the engine free of UI framework, browser, database and host APIs.
- Two coding agents (Codex and Claude Code) work here at the same time. Read [`docs/agent-coordination.md`](docs/agent-coordination.md) and [`AGENTS.md`](AGENTS.md) before editing: claim a file area first, and log any change to shared files.
- Reusable agent skills live in `agent-skills/`; `.claude/skills` and `.opencode/skills` point to them.
