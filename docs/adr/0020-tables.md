# ADR 0020: Tables

- Status: Accepted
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

- Add a versioned `TableNode` to the presentation document. It is a
  `BaseSceneNode` plus table data, so name, transform, visibility, locking and
  opacity use the existing scene model. It stores:
  - `cells`: rows of plain-text cells (`string[][]`), every row the same length;
  - `columnWidths`: one finite positive fraction per column, summing to 1
    within a small floating-point tolerance;
  - text style for the whole table: font family, size, weight, colour,
    horizontal alignment and vertical alignment;
  - `fill` for cell backgrounds (or `transparent`);
  - `header`: the first row is emphasised (bold, tinted fill);
  - `banded`: alternate rows are tinted;
  - `borders`: visible, colour and width.

  Opacity, position, rotation, grouping, layers and animation come from the
  ordinary node transform and timeline, as for charts (ADR 0018).

- **Rows grow to fit their text.** While the text fits, rows share the
  table's height: a row that needs more than an even share keeps what it
  needs, and the others share the rest. When the rows need more than the
  height in all, the table grows to exactly what they need. Fitting the stored
  height to the result and laying out again gives the same rows, so refitting
  is stable. The pure engine layout function returns cell boxes, wrapped lines
  and the resulting height using a renderer-supplied text measurer and the
  shared text layout (ADR 0002). The editor refits each changed table's
  `transform.height` in the same commit, so selection, hit testing, groups and
  rendering stay aligned. The editor, Present, thumbnails and PDF consume the
  same layout.
- **TanStack Table** (`@tanstack/react-table` v9) is the table model in the
  app, at the user's request: it turns the cells into rows and lettered
  columns, holds column sizes (ready for dragging column borders), and tracks
  the selected cell for editing and keyboard movement. It drives the editor's
  HTML table and the semantic table for assistive technology. The engine
  does not import it: the document stores plain cells, and the pure engine
  layout decides row heights and line breaks, so the SVG used for Present,
  thumbnails and PDF matches the editor.
- **Limits:** 1 to 20 rows and 1 to 12 columns; at most 2,000 characters in a
  cell and 48,000 characters across the table. The total cap bounds layout
  work for a maximally sized grid.
- **Schema 10**, with an identity migration from schema 9. The save guard
  checks a nonempty rectangular grid, row/column and text limits, finite
  positive widths whose sum is within tolerance of 1, and valid colours and
  text styles. Controls enforce the same limits when changing dimensions.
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
- Present and PDF draw tables as vector shapes and text. The editor and Present
  expose a semantic HTML table to assistive technology, with the node name as
  its caption and the first row marked as column headers when Header is on.
- The engine layout depends on a text measurer supplied by each renderer, as
  text layout does today.

## Amendment: resizing rows and columns, and alternating-row colour (schema 11)

- Date: 2026-12-14
- Status: Accepted

At the user's request, after the first slice shipped at schema 10:

- **Columns resize one at a time.** A divider on each column's right edge,
  across the strip and the table, sets that column's width. The table grows
  or shrinks by the difference, and the other columns keep their widths. The
  document keeps storing `columnWidths` as fractions, with the node width.
- **Rows resize one at a time.** A divider on each row's bottom edge sets that
  row's height. A table's first row resize stores an optional `rowHeights`
  (pixels, one per row) taken from the drawn rows. Stored heights are
  minimums, so a row still grows to fit its text, and the table's height is
  the sum of its rows. Resizing the whole table's box scales the stored heights.
  Inserting a row copies its neighbour's height; deleting a row removes it.
- Dividers are separators: the arrow keys resize by 8 px, or 1 px with Shift.
  Each drag or key press is one undo step.
- **Alternating rows** are tinted in the text colour at 5%, lighter than the
  header's 10%, or painted with an optional `bandFill` colour chosen in the
  Design panel.
- **Schema 11**, with an identity migration from schema 10. Both fields are
  optional; the save guard checks `bandFill` is a colour and `rowHeights` has
  one finite positive height (at most 4,000 px) per row.
