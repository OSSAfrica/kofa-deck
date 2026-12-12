# ADR 0009: Persist and author slide animation timelines

- Status: Accepted
- Date: 2026-12-12

## Context

ADR 0003 defines a deterministic timeline evaluator, and the Present route plays
cross-slide continuity transitions. However, `Slide` does not persist an
`AnimationTimeline`, the workspace cannot author tracks, and Present advances
directly from one slide to the next. The next motion slice should connect the
existing evaluator to saved documents and playback without putting browser
clocks or UI state in the engine.

## Decision

- Each `Slide` owns a required `timeline: AnimationTimeline`. The first authoring
  slice supports `x`, `y`, `rotation` and `opacity`, using existing normalized
  keyframes, duration, delay, easing and trigger types. Keyframes for position
  and rotation are offsets from the authored transform; opacity values are
  absolute values from 0 to 1. Offsets keep motion intact when group transforms
  change coordinate space.
- Bump presentation schema version 2 to 3. The 2 → 3 migration gives every
  existing slide an empty `{ tracks: [] }` timeline. Persistence validates
  timeline shape, fields, unique track IDs and contiguous click sequences.
  Missing targets are inert rather than a document error; playback skips them
  so an old or malformed track cannot make the whole deck unreadable.
- Structural edits maintain track targets: `duplicateSlide` remaps copied
  tracks to fresh copied node IDs and gives the tracks fresh IDs; removing or
  ungrouping a tracked node drops its tracks. Grouping and reparenting preserve
  node IDs and their tracks.
- Persistence rejects malformed new saves before writing, moving the head or
  pruning revisions. Load still migrates and validates each older snapshot and
  falls back to the newest valid one. A malformed migration input must not
  throw before the loader can try another snapshot.
- Keep clocks and playback schedules transient in the player. A pure
  `poseSlide(slide, timeMs, schedule)` helper applies evaluated samples to a
  copied scene tree, including descendants, without mutating the saved slide.
  Scheduled samples apply in track order; the last sample takes precedence.
  The first UI prevents adding a second track for a target/property to avoid
  ambiguous authoring.
- Before an `on-click` trigger fires, its first keyframe is the node's visible
  value. `poseSlide` supplies this initial value because the evaluator returns
  no sample until a click time is present. Forward input fires click sequences
  in contiguous order; deleting a click step renumbers the remaining steps.
- Present uses the source slide's settled pose and the destination slide's
  time-zero pose for continuity. After transition completion, the destination
  timeline clock starts at zero. Re-entering a slide restarts its timeline.
  Reduced-motion playback applies each triggered step immediately without
  interpolating frames. Backward, Home and End navigation remain direct.
- Claude Code owns the playback integration in `apps/web/src/routes/present.tsx`
  and `apps/web/src/components/present/presenter.tsx`; Codex owns the engine
  document types and fixtures, workspace authoring controls, and integration
  verification. This follows Claude Code's proposal and avoids overlapping
  edits to the Present files.
- The workspace inspector can add, update and remove a track for a selected
  node. Present is the first preview surface; a dedicated timeline scrubber and
  editor-canvas preview are follow-up work.

## Consequences

- Existing schema 2 documents keep opening through an explicit migration, and
  later saves use schema 3.
- Persisted data stays framework- and browser-independent.
- The first slice does not add arbitrary paths, color animation, loops,
  alternate playback, per-keyframe easing or audio timing.
- The player must coordinate continuity transitions, animation time, click
  steps and URL slide state without changing deterministic engine evaluation.

## Ownership

- **Codex:** this ADR and `IMPLEMENTATION_PLAN.md`; engine `Slide` type/schema
  and fixtures; workspace authoring controls; integration, formatting and
  verification.
- **Claude Code:** schema 2 → 3 migration, persistence validator and migration
  tests, validated save guard, pure `poseSlide` helper, track cleanup/remapping
  in the engine, and Present playback integration. Keep Present changes in its
  existing worktree while the playback integration is in progress.

## Review points

- The chosen coordinate rule is additive offsets for x/y/rotation and absolute
  values for opacity.
- Missing targets are inert; editor structural operations still clean them up.
- The first authoring UI supports one track per target/property, while ordered
  tracks remain supported by the engine.
