<img src="apps/web/public/favicon.svg" alt="Kofa Deck logo" width="64" height="64">

# Kofa Deck

**An open-source, motion-first presentation studio that works offline and keeps your decks on your device.**

Kofa Deck aims for the creative polish of Pitch, the precision of Figma and the presentation quality of Keynote, with the freedom of open-source software: offline editing, portable documents and independent hosting. The editor is simple by default, with advanced controls one click away for anyone who wants them.

> **Status: early prototype.** The editor, presenting and local PDF/image export work in the browser today. Collaboration, AI and desktop apps are still planned. Expect breaking changes.

## What works today

- **Your decks** (`/`): every deck on this device, with a first-slide thumbnail and when it was last edited. You can create, open, rename, duplicate, present and delete them; delete asks first, because decks live on your device unless you save them to an account.
- **Editor** (`/deck/<id>`):
  - slides you can drag to reorder;
  - text with mixed styles and lists, a catalog of filled and outlined shapes, lines and sticky notes, plus images (upload, paste or drag in; stored on your device, shrunk automatically and available offline);
  - editable column, bar, line, area, pie and donut charts, with grouped or stacked variants, entrance reveals, sample data and CSV import;
  - editable tables with auto-growing rows and a resizable data editor;
  - live moving and resizing, and Pitch-style zoom (Fit slide, zoom in and out, 50/100/200%);
  - nested groups, undo and redo, and a right-click menu;
  - Design, Styles, Layers, Animate and Transition panels on resizable sidebars. Each is simple by default, with exact controls behind an Advanced switch.
- **Styles:** apply a style across every slide, browse categorized presets, create a new black-and-white style, or make a copy of a preset and customize its colors and fonts. Inspect the style tokens, preview them with text, charts and tables, rotate the palette, and undo or revert changes. Custom styles are saved in this browser's style library.
- **Element animations:** each element can have an entrance and an exit, at Slow, Normal or Fast. Choosing one plays it on the canvas, and the Order list can be dragged to change when each plays.
  - **Enter:** Instant, Fade in, Slide up, down, left or right, Grow and Shrink.
  - **Exit:** the same set, leaving instead of arriving.
  - **When they play:** entrances on click, with or after the previous one, or when the slide appears. Exits play after the slide's last click, before the next slide.
- **Slide transitions,** per slide or for all slides:
  - **Push:** the next slide pushes the current one away.
  - **Cover:** the next slide slides over the current one.
  - **Fade.**
  - **None.**
  - **Smart move:** elements linked across slides morph into their new place, for example after Duplicate slide.
- **Presenting** (`/present?deck=<id>`): full screen, keyboard and click navigation, click steps, exits before each transition, deep links to a slide, and fullscreen.
- **Local-first:** decks autosave to the browser with crash recovery, warn when another tab has changed the same deck, and keep working offline after one visit. An in-app prompt offers new versions instead of swapping code under you.
- **Accounts (optional):** sign in and choose which decks to save to your account, then open them on another device. If two devices change the same deck, both versions are kept. Needs [some setup](#accounts-optional).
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

To let supported Chrome versions offer Kofa's experimental AI agent tools without a browser flag, set `VITE_WEBMCP_ORIGIN_TRIAL_TOKEN` at build time. See [the WebMCP notes](docs/architecture/webmcp-bring-your-own-agent.md#origin-trial).

| Route                        | What it is                                                   |
| ---------------------------- | ------------------------------------------------------------ |
| `/`                          | Your decks                                                   |
| `/deck/<id>`                 | The editor for one deck (`/workspace` opens the sample deck) |
| `/present?deck=<id>&slide=3` | Full-screen presenting, from slide 3                         |
| `/lab`                       | The engine lab: the pages below                              |
| `/animate-lab`               | The Animate panel and transition picker on their own         |
| `/continuity-lab`            | Play, scrub and inspect one Smart move transition            |
| `/renderer-lab`              | The same scene in DOM and SVG, side by side                  |

## Cloudflare Workers

The Cloudflare CLI (`cf`) and Cloudflare Vite plugin are the supported path for local
Workers testing and deployment. The typed Worker configuration lives in
[`apps/web/cloudflare.config.ts`](apps/web/cloudflare.config.ts). Start the app with
Cloudflare's local runtime, build without deploying, or deploy after authenticating with
Cloudflare:

```sh
pnpm cf:dev
pnpm cf:build
pnpm cf:deploy
pnpm cf:preview
```

`pnpm cf:deploy` publishes to the account selected by `cf auth login` or
`CLOUDFLARE_ACCOUNT_ID`; it does not run during build or type checks. If your login has
more than one account, copy `apps/web/.env.example` to `apps/web/.env.production` and set
the ID there. Use `pnpm cf:build`
to validate the Cloudflare build without uploading it.

[`apps/web/self-hosting/wrangler.jsonc`](apps/web/self-hosting/wrangler.jsonc) is provided as an alternative for
people self-hosting Kofa Deck in their own Cloudflare account. From `apps/web`, run
`pnpm build` to create the Cloudflare Vite build output, then use
`pnpm dlx wrangler deploy --dry-run --config self-hosting/wrangler.jsonc` to validate it,
or omit `--dry-run` to deploy that output with Wrangler.
The default Cloudflare scripts above use `cloudflare.config.ts` through `cf`.

### Secrets and environment variables

The app runs without any secrets. Accounts are optional and need some. Keep them in
Cloudflare's secret manager for a deployed site, and in `apps/web/.dev.vars` locally. The
checked-in [`.dev.vars.example`](apps/web/.dev.vars.example) lists them without values.
`.dev.vars`, `.env` files, and `.cloudflare` build state are
ignored by Git. Never put secrets in source code, Wrangler config, or variables prefixed
with `VITE_`, because Vite exposes those values to browser code. For CI deployments, add
`CLOUDFLARE_API_TOKEN` to the CI provider's encrypted secrets and scope it to the required
Cloudflare account and Workers permissions.

### Accounts (optional)

To try sign-in locally, from `apps/web`:

1. Copy `.dev.vars.example` to `.dev.vars` and set `BETTER_AUTH_SECRET`.
2. Run `pnpm db:migrate:local`, then `pnpm dev`. Email codes print in the terminal.

For a deployed site, still from `apps/web`:

1. Create a D1 database: `pnpm exec cf d1 create --name kofa-deck`.
2. Fill in the account settings in `.env.production`; `.env.example` explains each one.
3. To let people save decks to their account, turn on R2, create a bucket with
   `pnpm exec cf r2 buckets create --name kofa-deck`, and set `KOFA_R2_BUCKET`.
4. Apply the tables: `pnpm exec cf d1 migrations apply <database ID> --dir drizzle`.
5. Register an app with each provider you want, using the callback address in
   `.dev.vars.example`.
6. Put the secrets in an ignored file such as `.env.secrets` and deploy with
   `pnpm exec cf deploy --secrets-file .env.secrets`.

See [ADR 0030](docs/adr/0030-accounts-and-cloud-decks.md) for the design.

## How it's built

A pnpm workspace (no Turborepo):

- **`packages/engine`** (`@kofa/engine`): the platform-independent core, with no React, DOM or storage. It covers:
  - the versioned document model (schema 18: presentation-wide style tokens, responsive stack and grid rules, nested groups, styled text and lists, solid and gradient fills, shapes and sticky notes, images with crop settings, editable charts and tables, animation timelines and per-slide transitions);
  - editing commands and undo history;
  - text layout;
  - the scene graph (world and local space, group and ungroup, hit-testing);
  - the deterministic motion timeline, animation presets and slide transitions;
  - Smart move continuity;
  - the font registry.
- **`packages/persistence`** (`@kofa/persistence`): revisioned, checksummed snapshots on a small key-value adapter, with crash recovery, schema migrations, a save guard and stale-tab detection. It has memory and IndexedDB adapters.
- **`apps/web`** (`@kofa/web`): TanStack Start with Tailwind CSS, shadcn/ui, Reicon icons, Zustand for UI state and UI SDK for canvas interactions.

Design decisions are recorded as ADRs in [`docs/adr`](docs/adr):

| ADR                                                          | Decision                                      | Status   |
| ------------------------------------------------------------ | --------------------------------------------- | -------- |
| [0001](docs/adr/0001-browser-first-engine-lab.md)            | Browser-first engine lab                      | Accepted |
| [0002](docs/adr/0002-shared-text-layout-for-renderers.md)    | Shared text layout for renderers              | Accepted |
| [0003](docs/adr/0003-deterministic-motion-timeline.md)       | Deterministic motion timeline                 | Accepted |
| [0004](docs/adr/0004-local-persistence-and-recovery.md)      | Local persistence and recovery                | Accepted |
| [0005](docs/adr/0005-cross-slide-continuity.md)              | Cross-slide continuity (Smart move)           | Accepted |
| [0006](docs/adr/0006-offline-app-loading.md)                 | Offline app loading and update prompt         | Accepted |
| [0007](docs/adr/0007-rich-text-runs-and-fonts.md)            | Rich text runs and fonts                      | Accepted |
| [0008](docs/adr/0008-nested-groups.md)                       | Nested groups                                 | Accepted |
| [0009](docs/adr/0009-slide-animation-authoring.md)           | Slide animation authoring                     | Accepted |
| [0010](docs/adr/0010-font-delivery.md)                       | Font delivery                                 | Accepted |
| [0011](docs/adr/0011-lists-transitions-exit-and-scale.md)    | Lists, per-slide transitions, exits and scale | Accepted |
| [0012](docs/adr/0012-simple-by-default-editor.md)            | Simple-by-default editor                      | Accepted |
| [0013](docs/adr/0013-home-screen-and-multiple-decks.md)      | Home screen and multiple decks                | Accepted |
| [0014](docs/adr/0014-images.md)                              | Images and local asset storage                | Accepted |
| [0015](docs/adr/0015-alignment-guides-and-snapping.md)       | Alignment guides and snapping                 | Accepted |
| [0016](docs/adr/0016-pdf-export.md)                          | PDF and image export                          | Accepted |
| [0017](docs/adr/0017-shape-library-and-properties.md)        | Shape library and sticky-note properties      | Accepted |
| [0018](docs/adr/0018-editable-charts.md)                     | Editable charts                               | Accepted |
| [0019](docs/adr/0019-chart-variants-reveal-and-data-dock.md) | Chart variants and entrance motion            | Accepted |
| [0028](docs/adr/0028-responsive-layout-semantics.md)         | Responsive stack and grid semantics           | Draft    |
| [0030](docs/adr/0030-accounts-and-cloud-decks.md)            | Accounts and opt-in cloud decks               | Accepted |

## Roadmap

The current P0 authoring work is complete: marquee selection, timeline scrubbing, gradient fills and custom slide sizes are implemented. The create-to-present reliability pass is underway; deck creation and persistence, chart insertion, Present navigation, standard and custom slide formats, every transition variant, responsive chart resizing, gradients, PDF/image export and offline Present loading have been exercised. The editor and SVG presentation/export renderers share measured text layout; plain text now preserves measured whitespace, and exports wait for font-based layout before capture. A visual cross-browser parity review remains. Responsive presentations are now the active layout workstream: schema 18 adds responsive stack/grid rules, a pure viewport-width resolver, per-slide layout controls, read-only mobile/tablet/desktop previews and responsive Present output with vertical scrolling. Constraint editing, fixed-to-responsive conversion and responsive export remain ahead. Media source connections and video support follow. AI-created interactive slide elements, provisionally called “Studio Blocks,” belong to the later AI phase; the final name is open. See [`IMPLEMENTATION_PLAN.md`](IMPLEMENTATION_PLAN.md) for sequencing and [`IDEA.MD`](IDEA.MD) for the longer-term direction.

## Contributing

The project is in an early, fast-moving phase. Read [`AGENTS.md`](AGENTS.md) for the repository rules: keep the engine free of UI, browser and storage APIs; use shadcn/ui and Reicon for controls; and use plain language in the UI ([`docs/design/ui-copy.md`](docs/design/ui-copy.md)). Two coding agents (Codex and Claude Code) work in this repository at the same time and coordinate through [`docs/agent-coordination.md`](docs/agent-coordination.md); contributors can follow the same convention of claiming an area before editing it. Reusable agent skills live in `agent-skills/`; `.claude/skills` and `.opencode/skills` point to them.

## Licence

[Apache License 2.0](LICENSE), copyright 2026 OSSAfrica. See [`NOTICE`](NOTICE) for third-party material that keeps its own licence: the agent skills from Emil Kowalski (MIT) and Vercel (Apache-2.0), and the open-licence fonts (SIL OFL 1.1).
