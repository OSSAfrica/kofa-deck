# Kofa Deck

An open source presentation studio, beginning with a browser based Creative Engine Lab. Desktop packaging is intentionally outside the current scope.

## Web workspace

This repository uses pnpm workspaces without Turborepo. The TanStack Start application lives in `apps/web`. The first renderer experiment is served from `apps/web/public/renderer-lab/` and compares the same scene rendered through HTML and SVG.

After dependencies are available, run `pnpm install` and `pnpm --filter @kofa/web dev`.

## Direction

- TanStack Start, Tailwind CSS, shadcn/ui, Reicon, and Drizzle ORM.
- Zustand for transient editor UI state; the versioned presentation document will have its own local first source of truth.
- Use TanStack's Query, Table, Form, Virtual, Pacer, AI, and other libraries when a feature needs them.
- Use UI SDK behaviors for richer interactions such as viewport navigation, resizing, keyboard selection and reorder.
- No desktop packaging in this milestone.

## Project skills

Reusable skills live in `agent-skills/`. `.claude/skills` and `.opencode/skills` point to the same files. The workspace marks `.agents/` read only, so the shared skills folder uses a different name.
