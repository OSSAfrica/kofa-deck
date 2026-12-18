# ADR 0028: Responsive stack and grid semantics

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
bands are mobile through 480px, tablet from 481px to 959px, and desktop from
960px, matching the viewport preview device categories and the width at which
Auto layout returns to the authored composition. Group contents receive nested flow rules only when a group has its own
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

## Resolution rules (2026-12-18)

- When the authored composition applies, the resolver returns mode
  `authored` with the deck's format size. Editor previews and Present scale
  it to fit like any fixed slide, so desktop output is never cropped or
  left unscaled, whatever the slide size. Reflowed output is mode `flow`, one
  unit per CSS pixel.
- In a flow, text, tables, charts, groups with their own layout and items
  that grow fill their slot. Other items, such as shapes, sticky notes,
  pictures, device frames and illustration groups, keep their size and
  proportions, shrink only to fit, and are centred.
- Standalone shapes carry no text and are treated as decoration: by default
  they take at most 40% of the width, and never less than 64px.
- `layoutItem.sizing` overrides these defaults per element: `fill` takes the
  full width, `keep` keeps size and proportions. It is optional metadata
  that older builds ignore and the validator checks, so it needs no schema
  version.
- A group that would shrink below 60% is checked for columns, such as a row
  of cards. If it has them, the columns stack and connector lines between
  them are dropped.
- Rotated items take their rotated bounding box in the flow.
- Tables get the height their rows need, and their text scales with the
  layout.
- Callers may pass real text measurement. Without it, heights are estimated.
- Reading order uses recursive XY cuts: horizontal bands, then columns.
  Neighbouring columns whose items pair up row by row read across rows.
  Elements added after Auto layout take their reading position.
- The Design panel lists the slide's top-level elements in their
  smaller-screen order (`responsiveOrderForSlide`), and dragging a row
  rewrites `responsiveLayout.order`. Clicking an element in the device
  preview selects it, so its sizing and visibility can be set for that
  screen. A phone or tablet screen can then be arranged by hand
  (`responsiveLayout.screens`, see below).
- A hand-made screen stores top-level element frames at the width it was
  arranged at, starting from the automatic arrangement there
  (`createCustomScreen`). Widths in the same band scale it; text, tables,
  charts and sticky notes rewrap at their frame size, and other elements
  scale into it. Elements without a frame, such as ones added later, follow
  below the arrangement in reading order. Desktop always shows the authored
  slide, and removing a screen returns it to auto layout. The field is
  optional metadata that older builds ignore, so it needs no schema version.
- `responsiveIssuesForWidth` reports what a reader would notice at a reflowed
  width: nothing left to show, a scroll longer than three phone screens,
  an element under half its size (a group is judged by its contents, so
  stacked cards are not flagged), table columns under 64px, and text under
  12px. The Design panel lists these for phones; each one selects its
  element. A deck-wide action applies Auto layout to every slide that has
  none.
- Visibility always follows the viewport, including inside nested layouts.
- Present only skips transitions when a slide reflows at the current width.

## Consequences

- Moving the tablet band's upper edge from 800px to 959px changes saved
  visibility rules between 801px and 959px: an element hidden on desktop now
  shows there, and one hidden on tablet is now hidden there. The earlier
  bands were live for about a day (deployed 2026-12-17), so no migration was
  added; affected decks can be checked in the 801–959px preview.
- Existing fixed presentations retain the same render path and geometry.
- Responsive slides can be resolved at different widths without cumulative
  document edits.
- Responsive Present output skips transitions between slides that reflow at
  the current width; add layout-aware transitions after alternate geometry can
  be authored directly.
- Auto layout scales text conservatively and uses engine measurement to
  estimate wrapped height. More content-specific sizing and mobile image
  behavior are still needed before responsive layouts are considered complete.
