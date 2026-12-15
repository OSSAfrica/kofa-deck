# ADR 0027: Presentation styles

## Status

Accepted

## Context

Presentations need a reusable visual starting point that can be selected now and
edited by a future style creator or AI. The style must belong to the versioned
presentation document so it is saved with the deck and does not create a second
source of truth in transient workspace state.

## Decision

- Store one `PresentationStyle` on each presentation. It has stable semantic
  color roles, heading and body font families, a name, category, and unique id.
- Keep built-in presets as immutable app source data. Applying a preset writes a
  deep copy with a new id and `sourcePresetId`, so later edits can never mutate
  the built-in definition.
- Start with corporate, lifestyle, marketing, and creative preset categories.
  Presets include complementary accents and chart colors. The Styles panel
  displays generated shades and a WCAG contrast ratio as guidance.
- Applying a style updates colors and fonts across existing slides and their
  text, shapes, charts, tables, and editable artwork while preserving slide
  content, geometry, and animation. The apply operation is one document-history
  step, so Undo restores the exact prior document; Revert reapplies the style
  that was active before the current choice.
- Keep style data and validation in `@kofa/engine`; keep preset catalog and UI
  in the web app. This makes the document model independent of React, storage,
  and browser APIs, while keeping AI operations grounded in named fields.

## Consequences

- Presentation schema 17 adds the required style field; schema 16 documents
  migrate to the `Paper & Ink` default.
- A selected preset is saved as a presentation copy and records its source id.
- New content uses the current style, and style choices update existing slide
  colors and typography as well. A future style builder can offer per-role
  overrides on top of the palette.
- The initial built-in palettes come from the user-supplied swatches. Future
  external palette sources can be added with source and license metadata.
