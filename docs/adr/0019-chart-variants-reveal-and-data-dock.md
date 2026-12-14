# ADR 0019: Chart variants, reveal motion and data dock sizing

- Status: Accepted
- Date: 2026-12-14
- Decision makers: Kofa Deck contributors

## Context

ADR 0018 shipped editable column, bar, line and area charts with a compact data
dock. The Pitch reference includes grouped and stacked variants, point markers,
pie and donut charts, and a larger chart-data workspace. Charts also need
mark-level entrance motion during Present, while PDFs remain static.

## Decision

- Extend `ChartNode` with optional grouped/stacked layout, line point visibility,
  per-category colors, and a mark reveal mode. Version 9 remains compatible by
  defaulting these options when older chart nodes omit them.
- Add grouped and stacked column/bar variants, line variants with and without
  points, stacked area, pie and donut to the chart picker. Use TanStack's polar
  marks for pie and donut charts.
- In Present only, use TanStack's motion renderer to reveal chart marks when
  their chart node enters. A chart hidden behind a click-triggered entrance is
  mounted when that node becomes visible. Respect reduced motion. Keep static
  SVG output for editor rendering, continuity transitions, thumbnails and PDF.
- Make the bottom data dock vertically resizable with the UI SDK splitter and
  provide a larger maximize layout.

## Consequences

- The chart node remains renderer independent; chart-specific preferences are
  simple serializable values.
- Reveal motion is a presentation behavior and is never added to exported SVG
  or PDF output.
- Pie and donut charts display the first series as category values and persist
  their slice colors by category.
