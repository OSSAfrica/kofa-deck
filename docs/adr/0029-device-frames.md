# ADR 0029: Editable device frames

## Status

Accepted

## Context

Device frames need to hold editable scene content, clip that content to a screen,
and render consistently in the editor, presentation and SVG exports. The
react-mockframe package provides realistic React/CSS mockups but its DOM markup
cannot serve as a persistent presentation element or portable SVG artwork.

## Decision

- Represent a device frame as frame metadata on a group. The group keeps the
  existing local-coordinate child model and transform operations.
- Define device screen bounds and outer artwork sizes as pure engine data. Keep
  rendering and device artwork in the web app.
- Clip all group children to the screen rectangle. Render a vector device shell
  behind the contents and hardware details above them.
- Insert frames with a screen placeholder. Selecting a frame and adding media
  fills its screen; regular text, shapes, charts and tables inserted while the
  frame is selected become clipped children.
- Use device measurements and visual designs from react-mockframe 1.3.0 and
  Marvel devices.css as reference, with their MIT notices retained in `NOTICE`.
- Bump document schema to 19 so older builds do not silently render frame
  groups as ordinary groups.

## Consequences

- Frame contents remain individual editable nodes and SVG exports stay vector.
- Frame art currently covers iPhone 17, Galaxy S25, iPad Pro and MacBook Pro;
  more device variants can be added through pure screen specifications and SVG
  artwork.
- Ungrouping a frame keeps its contents and removes the device shell and clip.
