# ADR 0022: Cropping images inside their frame

- Status: Accepted (user request, 2026-12-14)
- Date: 2026-12-14
- Extends: ADR 0014 (images)

## Context

An image either fills its frame (`fit: 'cover'`, centred) or shows whole
(`contain`). With Fill, the author can't choose which part of the picture
shows: a face near the edge of a photo gets cut off. The user asked to
double-click an image and move and zoom the picture inside its frame, as in
Pitch and Keynote.

## Decision

- `ImageNode` gains an optional `crop: { zoom, x, y }`, used with Fill.
  `zoom` runs from 1 (fills the frame exactly) to 8. `x` and `y` are the
  point of the picture, from 0 to 1, shown at the centre of the frame.
  Without a crop, the picture is centred at zoom 1, exactly as before.
- Pure engine functions (`image-crop.ts`) compute where the whole picture is
  drawn in its frame, and clamp a crop so the picture always covers the frame:
  no empty edges at any zoom or frame size. They also pan by a drag and zoom
  about the frame's centre. The canvas, Present, thumbnails, continuity frames
  and PDF draw that rectangle, clipped to the frame.
- **Crop mode:** double-clicking an image, or Adjust crop in the Image panel,
  opens crop mode on the canvas. The whole picture shows faintly around the
  frame. Dragging (or the arrow keys) moves it; the zoom slider, the wheel, or
  plus and minus zoom it. Reset centres it, and Done, Enter, Escape or a click
  elsewhere finishes. Each drag or zoom is one undo step. A Fit image switches
  to Fill when crop mode opens, as its own undo step, because cropping means
  filling the frame. The Image panel also has Reset crop.
- **Smart move** pans and zooms between two crops of the same picture,
  instead of switching at the midpoint.
- **Schema 13**, with an identity migration from 12. The save guard checks
  the zoom range, and that `x` and `y` are within 0 to 1.

## Consequences

- Resizing the frame keeps the same point of the picture centred, clamped so
  the picture still covers the frame.
- Cropping to a shape other than a rectangle (masks) remains future work.
