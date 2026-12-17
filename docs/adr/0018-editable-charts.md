# ADR 0018: Editable charts

- Status: Accepted
- Date: 2026-12-14
- Decision makers: Kofa Deck contributors

## Context

The editor's Chart insert tool is currently only a placeholder. Charts need to
remain editable, persist with the deck, render in the editor and Present, and
print as vector artwork. The presentation engine must remain independent of
React, persistence and browser APIs.

## Decision

- Add a versioned `ChartNode` to the presentation document. It stores a chart
  kind, title, ordered category labels and named numeric series with explicit
  colors. An optional value format controls axis labels. It stores data and
  authored settings, not renderer objects.
- Render those values through TanStack Charts. Use its React SVG adapter in
  the live editor and its renderer-neutral scene-to-SVG API for Present and
  print output. This keeps the document model independent of the chart library.
- The first chart kinds are column, horizontal bar, line and area. Start with
  editable local sample data; data editing and CSV import are part of the first
  editor slice. External sources such as Sheets, Analytics and ChartMogul need
  separate integration and permission work.
- Add schema 8 with an identity migration from schema 7. Validate chart types,
  labels, series dimensions, finite values and colors before a deck is saved.
- Charts remain ordinary scene nodes: they use the existing transforms,
  selection, layers, grouping and animation behavior.

## Consequences

- TanStack Charts is an application renderer dependency; the engine and
  persistence packages do not import it.
- Chart rendering remains vector based in Present and PDF export.
- A later chart feature may add table editing, source imports, legends and more
  marks without storing a TanStack definition in the document.

## First slice

The insert picker presents chart-type cards and sample previews. Selecting a
card inserts a chart with sample data. The Design panel edits title, labels and
chart kind. Selecting a chart opens a bottom data dock for categories, series,
values, colors and number format. CSV, TSV and XLSX files can be imported from
the picker, data dock, or by dropping a file on the slide. Imports show a data
preview, allow selection among workbook sheets, and ask whether to add a chart
or replace data when dropped on an existing chart. Remote integrations are
added as separate slices.
