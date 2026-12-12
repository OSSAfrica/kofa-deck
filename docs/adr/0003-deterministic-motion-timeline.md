# ADR 0003: Evaluate motion timelines deterministically

- Status: Accepted
- Date: 2026-12-12

## Context

Slides need serializable motion that can be evaluated at any time for playback, scrubbing and later export. The first implementation should stay independent of UI frameworks, browser clocks and rendering APIs.

## Decision

- Store motion as ordered tracks with a target node, numeric transform property, delay, duration, easing, trigger and normalized keyframes.
- Evaluate a track at an explicit millisecond time. Clamp before and after its active interval to the first and last keyframe values.
- Resolve `on-enter` to time zero. Resolve `on-click` using its one-based sequence in a supplied list of absolute click times. `with-previous` shares the preceding track's start; `after-previous` starts after that track's delay and duration.
- Treat track order as the source for “previous”. If a click time is missing, leave that track and its dependent tracks unscheduled.
- Use deterministic `linear`, quadratic `ease-in`, quadratic `ease-out`, and smoothstep `ease-in-out` curves.
- Return property samples without mutating the document. A renderer or player decides how to apply samples to nodes.

## Consequences

- Playback and seeking can call the same pure evaluator with the same inputs and receive the same samples.
- The initial evaluator interpolates numeric transform properties only. Color, discrete values, repeated playback, reverse playback, spring curves, per-keyframe easing and visual continuity remain future work.
- Trigger scheduling consumes explicit click times; it does not own interaction state or a playback clock.
