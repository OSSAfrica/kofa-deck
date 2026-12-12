# ADR 0009: Persist and author slide animation timelines

- Status: Draft
- Date: 2026-12-12

## Context

ADR 0003 defines a deterministic timeline evaluator, and the Present route plays
cross-slide continuity transitions. However, `Slide` does not persist an
`AnimationTimeline`, the workspace cannot author tracks, and Present advances
directly from one slide to the next. The next motion slice should connect the
existing evaluator to saved documents and playback without putting browser
clocks or UI state in the engine.

## Proposed decision

- Each `Slide` owns a required `timeline: AnimationTimeline`. Tracks remain
  ordered, target a node on that slide, animate numeric transform properties,
  and use the existing normalized keyframes, duration, delay, easing and
  trigger types.
- Bump presentation schema version 2 to 3. The 2 → 3 migration gives every
  existing slide an empty `{ tracks: [] }` timeline. The persistence validator
  checks timeline shape, track fields and target IDs before a document opens.
- Keep clocks and playback schedules transient in the player. Do not write
  animation samples back into the authored scene. The engine continues to
  evaluate an explicit time and click-time schedule deterministically.
- The first authoring UI targets one selected node at a time. It can add,
  update and remove tracks for a numeric property, from/to values, duration,
  easing and `on-enter` or `on-click` trigger. Track ordering remains visible
  because `with-previous` and `after-previous` depend on order.
- Present starts `on-enter` tracks when a slide settles. Forward input records
  the next pending click time before advancing to another slide. Backward,
  Home and End navigation remain direct. Continuity transitions finish before
  the destination slide's entry tracks begin. Reduced-motion mode applies
  trigger steps without interpolating frames.
- The editor canvas remains at authored values. Present mode is the first
  preview surface; a dedicated timeline scrubber and editor-canvas preview are
  follow-up work.

## Consequences

- Existing schema 2 documents keep opening through an explicit migration, and
  later saves use schema 3.
- Persisted data stays framework- and browser-independent.
- The first slice does not add arbitrary paths, color animation, loops,
  alternate playback, per-keyframe easing or audio timing.
- The player must coordinate continuity transitions, animation time, click
  steps and URL slide state without changing deterministic engine evaluation.

## Initial ownership proposal

- **Codex:** this ADR and `IMPLEMENTATION_PLAN.md`; engine `Slide` type and
  fixtures; authoring controls; Present integration; end-to-end verification.
- **Claude Code:** separate worktree/branch for the schema 2 → 3 persistence
  migration, structural timeline validation and migration tests, after
  reviewing this proposal. Do not edit engine or workspace files.

## Review points

- Confirm that per-slide required timelines and schema version 3 are the right
  persistence boundary.
- Confirm the first UI scope: one track editor for numeric transforms, with
  `on-enter` and `on-click` triggers.
- Confirm that the first forward input consumes pending click steps before
  advancing, while backward/Home/End remain direct.
