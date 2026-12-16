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
and width-aware scrollable Present output. One-click Auto layout infers reading
order, stacks content below desktop width, scales text and calculates its
wrapped height for narrower screens, then preserves the authored composition
at desktop width. A selected node can be marked hidden on mobile, tablet or
desktop; a group visibility rule applies to the complete group. These viewport
bands are mobile through 480px, tablet from 481px to 800px, and desktop above
800px, matching the viewport preview device categories. Group contents receive nested flow rules only when a group has its own
explicit responsive layout; otherwise the group stays one item in the parent
flow and its children keep their authored internal arrangement. Generated
order, visibility and layout rules remain metadata; resolving them never
changes saved node geometry.

Manual per-viewport geometry editing is a follow-up: users should be able to
override mobile, tablet and desktop independently after the automatic baseline
is available. Fixed-to-responsive conversion, broader constraint editing and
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
- Auto layout scales text conservatively and uses engine measurement to
  estimate wrapped height. More content-specific sizing and mobile image
  behavior are still needed before responsive layouts are considered complete.
