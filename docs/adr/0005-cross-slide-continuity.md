# ADR 0005: Cross-slide continuity as a pure frame function

- Status: Proposed
- Date: 2026-12-12

## Context

IDEA.MD lists cross-slide continuity as P0. It asks the engine to "match nodes through `continuityId`, calculate their source and destination transforms, interpolate supported properties and gracefully crossfade properties that cannot be interpolated". POC-04 accepts a transition between two slide compositions if it is smooth and deterministic. The engine must stay free of renderer, browser and clock APIs (ADR 0001), and it already evaluates motion as a pure function of time (ADR 0003).

## Decision

- `planContinuity(from, to, options)` pairs visible nodes by `continuityId`. Unmatched visible nodes fade out (source) or fade in (destination). If an id repeats on one slide, the first node in document order is matched and a warning is reported.
- `evaluateContinuityAt(plan, timeMs)` returns render-ready `SceneNode`s ordered back to front, plus an interpolated background. Any renderer that can draw a slide can draw a transition frame, and seeking is free.
- Easing reuses the motion timeline's curves through `evaluateAnimationTrack`, so continuity and animation progress are identical. The defaults are 700 ms and `ease-in-out`.
- Interpolated: x, y, width, height, opacity; rotation in degrees along the shortest arc; hex fills and the background in OKLab (perceptually even midpoints); font size, line height and letter spacing; and corner radius in matching units, or from zero. Stacking order (`zIndex`) switches at the midpoint.
- Crossfaded, with both copies following the moving geometry: a change of node type, text content, font family, weight, alignment or wrapping; non-hex fills; and radii in mixed units. The copies are staggered (out over the first 60%, in over the last 60%), so their combined opacity never exceeds the original.
- Text is scaled, not reflowed. If the caller supplies `textLines`, a measured layout function, then matched text that wraps differently on the two slides crossfades instead of morphing, and each copy scales its box, font size and letter spacing together to keep its own line breaks. Without a measurer, matched text morphs and can reflow mid-transition. The engine has no fonts, so measuring stays with the host.
- The first and last frames reproduce the two slides exactly. Interpolation uses `a·(1−t) + b·t`, which is exact at both ends.

## Consequences

- `/continuity-lab` demonstrates POC-04. In headless Chrome, a 700 ms transition ran 53 consecutive frames at 16.7 ms with none dropped. Tests check end-frame exactness, monotonic 1 ms steps, and that crossfade opacity never exceeds 1.
- Each renderer still needs to apply `rotation`, which no renderer drew before this. The demo wraps layers in an SVG `<g transform="rotate(...)">`.
- Not yet covered: groups and nested nodes (they need the group work in M0 #2), gradients and images, colour formats other than hex, per-node timing and stagger, and path morphing between different shapes. A wide unmatched node can also cross matched ones during a fade. Authoring tools should help users assign `continuityId`s, for example by keeping them when a slide is duplicated.
- Presentation playback and editor previews should call the same functions, so what an author previews is what an audience sees.
