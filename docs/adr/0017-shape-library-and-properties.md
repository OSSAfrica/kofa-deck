# ADR 0017: A useful shape library and contextual shape properties

- Status: Accepted (scope approved; implementation details resolved below)
- Date: 2026-12-13
- References: the user-provided Pitch Shape picker and Shape properties screenshots.

## Context

The insert menu currently creates rectangles, rounded rectangles and circles in four preset colors. The Design panel does not expose shape styling. The Pitch references show a categorized shape picker, filled and outlined variants, and a contextual panel for fill, border, corner radius, opacity and shadow.

The document model stores only a fill string and optional corner radius on `ShapeNode`. Additional geometry and appearance have to survive reload, work the same in the DOM canvas, SVG preview and Present, and remain valid under persistence and continuity. The user approved including sticky notes in the first slice.

## Proposal

### 1. Shape model (schema 6)

Add optional `geometry` to `ShapeNode`; absence means `rectangle` for old schema 5 documents. The initial geometries are `rectangle`, `rounded-rectangle`, `ellipse`, `triangle`, `diamond`, `star` and `line`.

Extend `style` with optional:

- `stroke`: color, width, and `solid` or `dashed` style;
- `line`: start and end markers (`none`, `arrow`, `circle`, or `bar`) for line geometry;
- `shadow`: preset (`none`, `soft`, `regular`, `retro`) and strength from 0 to 100.

Keep `fill` as a string; `transparent` means an outline-only shape. Keep `borderRadius` for rounded rectangles. Existing schema 5 documents migrate to schema 6 as identity and render as rectangles with their current fills and radii.

Add `StickyNoteNode` as a separate scene-node type. It has `text`, `fill`, `textColor`, the existing `TextStyle`, `verticalAlign` (`top`, `middle`, `bottom`), `shrinkToFit`, and the shared shadow style. New notes start with “Add a note…” and one of six soft preset colors. Variable binding is deferred until the document model has variables.

The validator checks known geometry, stroke and marker values, positive finite stroke width, bounded finite shadow strength, and valid colors. Styling remains optional so existing and newly inserted shapes can rely on defaults.

### 2. Rendering and continuity

DOM and SVG renderers share the same geometry definitions. Simple filled and outline shapes and sticky notes render consistently in the editor, thumbnails, continuity and Present. A geometry change between linked shapes crossfades; the same geometry interpolates fill, stroke, radius, opacity and shadow strength where the existing continuity model supports it. Lines use their stroke rather than fill. Sticky-note text edits use the same canvas text-editing interaction, and changed text crossfades during Smart move.

### 3. Shape picker

The Shape tool opens a two-column catalog: categories on the left and a visual grid on the right. The first categories are **Essential**, **Lines** and **Sticky notes**. Essential shows the six non-line geometries in filled and outline rows. Lines shows solid and dashed lines with common endpoint markers. Sticky notes show the six preset colors. Choosing an item inserts it immediately and closes the picker.

Do not show inactive categories. Buttons and labels, and process shapes are follow-up catalog sections.

### 4. Design panel

Selecting a shape shows its properties in the Design panel:

- common actions: To front, To back, Group;
- Fill color, Border toggle and color;
- corner style for rectangle shapes;
- Opacity;
- Shadow cards (None, Soft, Regular, Retro) and strength.

Keep common choices visible and put exact stroke width, exact corner radius and other fine controls behind the existing per-section Advanced affordance. Opacity uses `transform.opacity`, already shared by all renderers.

Selecting a sticky note shows its fill, text color, font family, size and weight, shrink-to-fit, horizontal and vertical alignment, opacity and shadow. Keep the “Use variable” control out until variable data is supported.

## Migration and delivery

One atomic schema 6 change includes `ShapeNode`, the 5→6 identity migration, validator, fixtures and default-rectangle compatibility. Then land DOM/SVG rendering and continuity, followed by the picker and Design controls. No database or external image dependency is needed.

## Proposed split

| Work                                                                                                      | Owner |
| --------------------------------------------------------------------------------------------------------- | ----- |
| Engine model, schema 6, persistence migration and validator, fixtures and engine tests                    | Codex |
| DOM and SVG shape and sticky-note drawing, continuity rendering, picker, inline editing and Design panels | Codex |

## Answers

- **User, 2026-12-13:** Include sticky notes in the first slice.
- **Codex:** Essential shapes, Lines and Sticky notes ship first. Buttons and process shapes follow later. Sticky notes are a first-class scene node so their content and typography edit cleanly without a nested group workaround.
