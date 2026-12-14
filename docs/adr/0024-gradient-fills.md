# ADR 0024: Gradient fills

- Status: Accepted (user request, 2026-12-14)
- Date: 2026-12-14
- Extends: ADR 0017 (shapes and sticky notes), ADR 0020 (tables are excluded), ADR 0014 (slide backgrounds)

## Context

Shapes, sticky notes and slide backgrounds currently store one solid colour.
The user asked for linear and radial gradients with at least two stops, and
expects Smart move, thumbnails, Present, PDF and image export to keep them.

## Decision

- Add a serializable `Fill` union: existing colour strings remain valid; a
  gradient stores `type` (`linear` or `radial`), an angle for linear fills,
  and two or more ordered colour stops with offsets from 0 to 100.
- Use gradients on shapes, sticky notes and slide backgrounds. Text, borders,
  tables, charts and image effects remain solid-colour controls in this slice.
- Schema 14 keeps existing solid fills unchanged through an identity migration
  from schema 13. The save guard validates gradient type, angle, stop count,
  colour and offset ordering.
- Interpolate compatible gradients during Smart move: same type and stop
  count, with stop offsets, colours and linear angle moving smoothly. When
  types or stop counts differ, crossfade the two rendered fills with the
  existing matched-node crossfade. Slide backgrounds use the same rule.
- Keep the document model independent of UI and renderer APIs. Web helpers
  produce CSS gradients for DOM and SVG gradient definitions for the canvas,
  Present, thumbnails and static export.
- The fill control offers Solid, Linear and Radial modes. Gradient stops can
  be edited with the existing colour picker, and users can add or remove stops
  while keeping at least two.

## Consequences

- Older documents keep their exact appearance and require no content rewrite.
- Gradient previews and print output use the same stop values as the editor.
- Rendering definitions must have stable, unique ids within each SVG surface.
- Gradient text, strokes, meshes and multi-stop easing remain future work.
