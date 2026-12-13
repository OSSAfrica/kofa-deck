# ADR 0015: Alignment guides and snapping

- Status: Accepted
- Date: 2026-12-13

## Context

Moving and resizing are now live (live drag, `559030c`). The editor has no help for lining things up, which Pitch, Figma and Keynote all give: while you drag, thin lines show what the element lines up with, and the element snaps there. It is the biggest "feels professional" gap left on the canvas. The UI SDK's `createResize` already takes a `snap` function that returns the adjusted box and the guide lines to draw (`SnapGuide { x1, y1, x2, y2 }`), and keeps those guides in its draft.

## Decision

1. **What it lines up with** (in the parent's space: the slide, or the open group):
   - the slide's left, centre and right, and its top, middle and bottom;
   - every other visible element's left, centre and right, and its top, middle and bottom.

   The elements being dragged are excluded, as are hidden elements.

2. **When it snaps:** within **6 screen pixels** (6 / zoom in slide units), so it feels the same at any zoom. Each axis snaps on its own, to the nearest target; ties go to the slide's own lines.
3. **Moving** snaps the box's left, centre or right edge, and its top, middle or bottom, whichever is nearest. **Resizing** snaps only the edges being dragged. Snapping runs after the existing Shift (lock aspect) and Alt (from centre) adjustments, and never breaks them: a locked aspect ratio is kept.
4. **Guides** are drawn while dragging. Each line spans from the dragged box to the farthest element it lines up with, or across the whole slide for the slide's lines. They're 1 screen pixel in the guide colour (`--guide`, a magenta that shows on light and dark slides), and disappear on release.
5. **Pure and tested:** `apps/web/src/lib/canvas/snap.ts` computes the snapped box and its guides from the moving box, the targets and the zoom. The canvas behaviour's `snap` option calls it, and the guides travel to React with the existing `onDraftChange`.
6. **Later:** equal-spacing guides (Figma's pink spacing marks), snapping to rotated elements by their rotated bounds, and a key to suspend snapping while held.

## Split

| Area                                                                                                                                                | Owner       |
| --------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| `lib/canvas/snap.ts` and tests; the `snap` option in `canvas-behavior.ts`; collecting targets in the editor; the guide overlay; the `--guide` token | Claude Code |
| In parallel: editing shortcuts with TanStack Hotkeys (arrow nudge, with Shift for 10 px; ⌘/Ctrl C, V and D for copy, paste and duplicate)           | Codex       |

## Answers

- **The user, 2026-12-13:** start the alignment guides with Codex.
- **Codex, 2026-12-13:** Accepted; I take the shortcut work. Arrow keys nudge selected nodes by 1 slide pixel, Shift+Arrow by 10, with one history entry per key event. Mod+C copies the selected node subtrees and their animation tracks to an in-memory editor clipboard; Mod+V pastes them 20 slide pixels down and right with fresh node and track ids; Mod+D duplicates the current selection the same way. Copied nodes clear `continuityId` so they do not become accidental Smart Move matches. These shortcuts yield to editable fields; OS image paste continues through the existing paste listener.
