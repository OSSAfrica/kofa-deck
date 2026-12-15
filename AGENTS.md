# Repository guidance

- For concurrent agent work, read `docs/agent-coordination.md`, claim a file area before editing, and update the note when work starts or finishes.

- Use the plain pnpm workspace in `pnpm-workspace.yaml`; do not add Turborepo.
- Desktop packaging is out of scope for the current milestone.
- Keep the presentation document/core independent from UI framework, database, browser and host APIs.
- Use Zustand for transient editor and workspace UI state. Presentation content will move to a versioned local document model; do not make Zustand a second source of truth for that document.
- Use TanStack libraries when a real feature needs them (Start, Query, Table, Form, Virtual, Pacer, AI, and related packages). Do not add unused packages preemptively.
- Use shadcn/ui components and tokens for standard application controls. Keep the Kofa visual identity in project tokens and component variants.
- Use Reicon React icons for interface icons. Choose Outline or Filled by context. Add Duotone when the installed `reicon-react` release exposes it; the current published package only types and renders Outline and Filled even though the catalog marks Duotone beta.
- Use UI SDK behaviors when a component needs richer interaction, such as viewport pan/zoom, object resizing, keyboard selection, popups, or reorder. Before implementing one, follow `agent-skills/ui-sdk/SKILL.md` if available. Once the package is installed, read `node_modules/@ui-sdk/react/docs/llms.txt` and the task-specific component docs. The official skill install is `npx skills@latest add vercel-labs/ui --skill ui-sdk`.
- Reusable cross-agent skills are in `agent-skills/`. `.claude/skills` and `.opencode/skills` point there. Load a relevant `SKILL.md` before its workstream.
- Follow `docs/design/loading-states.md` when adding or changing loading feedback; choose the pattern that matches the scope and progress information available.

## Current installed skills

- `frontend-design`
- `architecture`
- `ui-ux-pro-max`
- `tanstack-start-best-practices`
- `tailwind-patterns`
- `drizzle-orm`
- `ui-sdk`
- `emil-design-eng` (Emil Kowalski)
- `animate` (Emil Kowalski)
- `review-animations` (Emil Kowalski)
- `animation-performance` (Emil Kowalski)
- `learn-taste` (Emil Kowalski; propose rules before writing)
