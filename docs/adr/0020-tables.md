# ADR 0020: Tables

- Status: Proposed
- Date: 2026-12-14
- Decision makers: Kofa Deck contributors

## Context

Presentations often need a small grid of words and numbers: a comparison, a
pricing summary, a timeline. A grid built from text boxes and lines can't be
edited as one thing: rows don't grow with their text, and adding a column
means moving everything by hand. Pitch's table is the reference. It has a
hover grid to insert a table of a chosen size, lettered columns and numbered
rows around a selected table, and a Design panel for rows, background, font,
alignment, header, alternating rows, borders and opacity.

Tables must render the same way in the editor, Present, thumbnails and PDF,
like every other node (ADR 0002). The engine stays free of React, the DOM and
browser APIs.

## Decision

- Add a versioned `TableNode` to the presentation document. It stores:
  - `cells`: rows of plain-text cells (`string[][]`), every row the same length;
  - `columnWidths`: one fraction per column, summing to 1;
  - text style for the whole table: font family, size, weight, colour,
    horizontal alignment and vertical alignment;
  - `fill` for cell backgrounds (or `transparent`);
  - `header`: the first row is emphasised (bold, tinted fill);
  - `banded`: alternate rows are tinted;
  - `borders`: visible, colour and width.

  Opacity, position, rotation, grouping, layers and animation come from the
  ordinary node transform and timeline, as for charts (ADR 0018).
- **Rows grow to fit their text.** Each row is at least an even share of the
  table's authored height, and grows to fit its tallest cell. The table's
  drawn height is the sum of its rows. A pure engine function lays a table
  out (cell boxes and wrapped lines) from a text measurer, through the shared
  text layout (ADR 0002). The editor, Present, thumbnails and PDF all draw that
  layout, so a table looks the same everywhere.
- **Limits:** 1 to 20 rows and 1 to 12 columns; cell text up to 2,000
  characters.
- **Schema 10**, with an identity migration from schema 9. The save guard
  checks the grid's shape, the limits, that widths are positive and sum to 1,
  and colours and text styles.
- **Editing, first slice:**
  - a **Table** tool in the toolbar opens a Pitch-style hover grid (8 × 6)
    labelled "Insert 4 × 2 table", which inserts an empty table of that size;
  - double-clicking a cell edits it in place, typed in the table's font;
    Tab and Shift+Tab move between cells, and Escape leaves the cell;
  - the Design panel has Rows and Columns, Background colour, Font (family,
    colour, size, weight), Text alignment (horizontal and vertical), Header,
    Alternating rows, Borders (on/off, colour) and Opacity;
  - a selected table shows lettered column and numbered row strips. A strip's
    menu inserts a row or column before or after, or deletes it.
- **Later slices:** dragging column borders to resize columns, rich text
  inside cells, merged cells, per-cell colours, and CSV paste.

## Consequences

- A table is one node, so it groups, animates, reorders and exports like
  everything else. Animating rows one by one needs a later decision.
- Plain-text cells keep the first slice small. Rich text in cells can reuse the
  text runs of ADR 0007 later, through a new schema version.
- Present and PDF draw tables as vector shapes and text. They also render the
  cells in a visually hidden HTML table, so screen readers can read them as
  a table.
- The engine layout depends on a text measurer supplied by each renderer, as
  text layout does today.
