# ADR 0027: Responsive stack and grid semantics

- Status: Draft
- Date: 2026-12-15
- References: POC-06 in `IDEA.MD`

## Context

The presentation document currently stores fixed slide dimensions and absolute
node transforms. Responsive output needs to reflow without mutating the saved
composition or introducing browser layout dependencies into the engine.

## Decision

- Keep the fixed slide format and authored node transforms as the canonical
  composition while responsive behavior is adopted incrementally.
- Store optional responsive layout rules on slides and groups. A rule is a
  stack or grid with spacing, padding and width breakpoints. Nodes may declare
  growth, minimum dimensions and an aspect ratio.
- Resolve a requested viewport width into fresh node values through the pure
  engine `resolveResponsiveSlideLayout` function. Breakpoints are applied from
  smallest to largest; the final matching rule wins. Layout resolution never
  writes back to the document.
- Keep fixed documents unchanged when they have no responsive rules. Schema 18
  adds the optional metadata; schema 17 documents migrate without content
  changes.
- Do not add arbitrary browser CSS rules to the document model. The resolver
  owns stack and grid placement so editor, playback and export can share the
  same geometry.

## First implementation boundary

The first slices add the serializable model, validator, migration, deterministic
engine resolver, per-slide stack/grid controls, a read-only viewport preview
and width-aware scrollable Present output. The next slice adds one-click Auto
layout: infer reading order from authored positions, stack content below
desktop width, calculate text height for its reflowed width, and preserve the
authored composition at desktop width. Group contents receive nested flow
rules only when a group has its own explicit responsive layout; otherwise the
group stays one item in the parent flow and its children keep their authored
internal arrangement. The generated order and rules remain metadata; resolving
them never changes saved node geometry.

Manual per-viewport editing is a follow-up: users should be able to override
mobile, tablet and desktop independently after the automatic baseline is
available. Fixed-to-responsive conversion, broader constraint editing and
responsive export also remain follow-up work. Responsive conversion must
preserve the original freeform composition and make every generated placement
reversible.

## Consequences

- Existing fixed presentations retain the same render path and geometry.
- Responsive slides can be resolved at different widths without cumulative
  document edits.
- Responsive Present output currently skips transitions whenever either slide
  uses responsive rules; add layout-aware transitions after alternate geometry
  can be authored directly.
- Auto layout uses engine text measurement to estimate wrapped text height;
  further content-specific sizing and mobile image behavior are still needed
  before responsive layouts are considered complete.
