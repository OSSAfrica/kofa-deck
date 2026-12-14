# ADR 0025: Deck-wide slide sizes

- Status: Accepted (user request, 2026-12-14)
- Date: 2026-12-14
- Extends: ADR 0012 (editor), ADR 0016 (PDF export)

## Context

The editor currently presents a fixed 960 × 540 slide. The document already
stores fixed width and height in `format`, and the canvas, Present, thumbnail,
PDF and image-export paths consume those dimensions. The user asked for deck-
wide 16:9, 4:3, portrait 9:16 and custom sizes.

## Decision

- Keep the existing `{ type: 'fixed', width, height }` document format. Named
  presets resolve to dimensions; custom sizes use the same fields. No schema
  bump is needed because no new document field or meaning is introduced.
- Store size at deck level. Changing it applies to every slide.
- Uniformly scale every slide's composition to fit inside the new page, then
  centre it. Preserve proportions and text metrics; do not crop, stretch or
  rearrange items. Existing off-page objects keep their relative off-page
  position. A same-size choice is a no-op and one size change is one
  undo step. Empty slides stay empty.
- Limit custom dimensions to 320–7680 px per side and no more than 33,177,600
  pixels total. Validate the same limits when saving and in the editor.
- Add the size control to slide properties when no element is selected. Use
  the stored dimensions to size the canvas skeleton and keep all display and
  export surfaces driven by `document.format`.

## Consequences

- Existing 960 × 540 decks keep their size and do not need migration.
- Aspect changes may leave more empty space around the composition. Authors
  can adjust items after changing size.
- Raster export cost grows with the selected dimensions, so custom-size limits
  apply to both sides and total area.
