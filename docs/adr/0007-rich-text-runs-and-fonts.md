# ADR 0007: Styled text runs and a curated system font registry

- Status: Accepted by the user on 2026-12-13 (decisions below)
- Date: 2026-12-12

## Context

M0 #3 leaves "font choice, mixed styles and export parity" open. A text node has one `TextStyle` and one fill. Layout (`layoutText`, ADR 0002) is measurement-driven and shared by the DOM and SVG renderers, and the engine must not touch fonts or the DOM. The local-first document (ADR 0004) has to keep working offline, so a font must never depend on a network request to render.

## Decision

### Runs

- A text node may carry `runs?: TextRun[]`: `{ start, end, style }` over JavaScript string indices (UTF-16 code units, the same units as a textarea selection). A run overrides `fontFamily`, `fontSize`, `fontWeight`, `fontStyle`, `fill`, `underline` and `letterSpacing`. `lineHeight` stays per node. The field is optional, so existing documents need no schema bump.
- `normalizeRuns` is the single canonical form: clamped, sorted, non-overlapping and non-empty, with equal neighbours merged. Where stored runs overlap, later runs win per key. Every operation returns normalized runs.
- Editing follows word-processor rules:
  - `applyRunStyle(range, patch)` sets keys, or clears them with `null`, only inside the range.
  - `spliceRichText` keeps runs on the characters they styled. Inserted text continues the style of the character before it (at index 0, the first character's), and an optional `insertStyle` covers typing after toggling bold with no selection.
- `rangeStyleValue` reports a uniform value or `'mixed'`, so toolbars can show half-bold selections.

### Layout

- `layoutRichText` uses the same rules as `layoutText`: paragraphs split on `\r\n`, `\r` and `\n`; wrapping collapses whitespace between words; and a word wider than the box breaks between code points. Each piece is measured in its own style through a host-provided `measure(text, style)`. Adjacent pieces with the same style are merged before measuring, so kerning matches single-style text.
- A line is as tall as its largest style (`fontSize × lineHeight`), and its baseline uses the largest ascent and descent, with the same centring formula as `layoutText`.
- The output is positioned segments (`text`, resolved `style`, `x`, `width`) per line, with alignment applied, so DOM, SVG, canvas or export can draw it without their own wrapping logic.
- With no runs, the lines, line height, baseline, content height and overflow flags are identical to `layoutText`. A test checks this on seven inputs: doubled spaces, CRLF, an over-long word, emoji, letter spacing, leading and trailing spaces, and empty text. `layoutText` is unchanged.

### Fonts

- `fontRegistry` is pure data: id, label, CSS stack, category, available weights, italic, `source`, and a licence for bundled fonts. Today every entry is a system stack in the style of Modern Font Stacks (MIT): close equivalents across platforms, ending in a generic family. Nothing is downloaded, and decks render offline.
- `findFont` matches stored stacks regardless of quotes, spacing and case. `nearestWeight` prevents faux bold. `fontsUsedIn(document)` lists every family, weight and style a deck draws, for preloading before measurement and, later, for export.

## Consequences

- Renderers must draw segments instead of whole lines to show runs; plain text can keep its current path. That is the next step, in `text-renderers.tsx`.
- Editors need selection-aware controls (bold, italic, colour, font picker) that call `applyRunStyle` and `spliceRichText`.
- System stacks look slightly different on each platform. Exact export parity needs embedded or bundled fonts, which raises questions this ADR doesn't answer: which open-licence families, bundle size, and subsetting.
- Not covered yet: per-run `lineHeight`, superscript and subscript, links, bidirectional text and complex-script shaping (no line breaking beyond whitespace and code points), and hyphenation.

## Decisions (user, 2026-12-13)

1. **Run styles are enough for now:** weight, italic, underline, colour, family, size and letter spacing per range; line height per text box.
2. **Fonts: a three-layer blend.**
   - **System font stacks** stay as instant fallbacks, so text always renders.
   - **A small bundled core set** ships with the app (served and cached like other assets), so it works offline and for export. Proposed core, all SIL Open Font License: Fraunces (display serif), Source Serif 4 (text serif), Instrument Sans (sans), Bricolage Grotesque (display sans), IBM Plex Mono (mono), and Plus Jakarta Sans (geometric sans, chosen by the user on 2026-12-13 as the open-licence alternative to the commercial TT Norms Pro). Use variable WOFF2 files where published, Latin subset first; IBM Plex Mono uses static WOFF2 faces because no variable package is published.
   - **A larger catalogue is downloaded on first use** from Kofa's own server or CDN (self-hosted open-licence files, not linked from Google Fonts, for privacy and reliability), then kept on the device so it works offline afterwards.

   A deck opened offline with a never-downloaded catalogue font shows its fallback until the font arrives, then re-measures. Text is measured only after a deck's fonts are loaded (`fontsUsedIn`). Font delivery gets its own ADR (0010).

3. **Next text feature:** bullet and numbered lists. Links, superscript and subscript, and right-to-left or complex scripts follow later.
