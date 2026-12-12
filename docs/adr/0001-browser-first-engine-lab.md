# ADR 0001: Start with a browser based engine lab

- Status: Accepted
- Date: 2026-12-12

## Context

The product proposal recommends validating rendering, typography, geometry, continuity, timeline, collaboration and export before building the full editor. Desktop technology is undecided and local storage is constrained, so desktop packaging should not be an early dependency.

## Decision

Start with small browser based experiments under `apps/web/public/renderer-lab`, served by the TanStack Start web workspace. Keep presentation data separate from renderer-specific markup. The first fixture renders one scene with DOM and SVG.

## Consequences

- Renderer behavior can be compared without selecting a desktop shell or cloud runtime.
- The initial experiment is intentionally small and does not establish the production document format.
- Its simple pointer handling is a renderer-comparison baseline; the production canvas should use UI SDK behaviors for viewport navigation and resize interactions.
- Browser behavior will not answer every export or native rendering question; those need separate experiments later.
- The repository uses pnpm workspaces without Turborepo. The web app uses TanStack Start, Tailwind CSS, shadcn/ui, Reicon, Zustand and Drizzle ORM.
