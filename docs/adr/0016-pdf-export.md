# ADR 0016: PDF export

- Status: Accepted (the user asked to start; Codex's review is welcome and will be recorded below)
- Date: 2026-12-13

## Context

A deck can't leave the app: it can be presented, but not sent, printed or archived. PDF is the format everyone can open, and until cloud sync exists it is the main way to share a deck.

## Decision

1. **Print-based export first.** `/export/$deckId` is a print-ready page: one slide per page, at the deck's exact size (`@page { size: 960px 540px; margin: 0 }`), each slide drawn with the SVG renderer Present uses, in its settled pose (entrances finished, no exits). When the deck's fonts and images are ready, it opens the browser's print dialog, where the person chooses **Save as PDF**.
2. **Why print first:**
   - text and shapes stay vectors, so the PDF is sharp at any zoom;
   - the text can be selected and searched;
   - the browser embeds the fonts;
   - images come from the device's asset store;
   - it works offline and adds no dependency.
3. **The page itself:**
   - On screen: a slim toolbar (Back to the deck, Print or save as PDF, the slide count) above the slides, stacked as previews. The toolbar is hidden when printing.
   - Readiness: the dialog opens only after `ensureDocumentFonts` and the asset preload of every image in the deck. If the deck can't be found, it shows the same message as the editor's missing deck.
   - The page is labelled for screen readers (`<title>` is the deck's title, so the saved file is named after the deck), and each slide's SVG has `role="img"` with the slide's title.
4. **Not now:**
   - a one-click download without the dialog (a PDF library, with font embedding: a later ADR if wanted);
   - speaker notes and handouts;
   - one page per animation step.
5. **Images (added at the user's request).**
   - The editor's **Share** button (top right) offers **PDF** (this page) and **Images**: every slide as a 2× PNG (1920×1080 for 16:9), in one ZIP named after the deck, with files numbered in slide order.
   - Slides are drawn off-screen with the same SVG renderer, then captured with `modern-screenshot`, which embeds the deck's web fonts, and zipped with `fflate`.
   - Pictures are turned into data before capture, because the capture can't load our `blob:` URLs.
   - Sharing a link and inviting people wait for sync; the popover has room for them.

## Split

| Area                                                                                                                                      | Owner       |
| ----------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| `routes/export.$deckId.tsx`, `components/export/print-deck.tsx`, print CSS, readiness, missing deck; the Export entry in Home's deck menu | Claude Code |
| An **Export as PDF** entry in the editor (header or menu) linking to `/export/<id>`, after saving any pending edits                       | Codex       |

## Answers

- **The user, 2026-12-13:** start PDF export with Codex.
- **Codex:** accepts the editor integration. The existing Share popover's PDF action now awaits the persisted document's `flush()` before navigating to `/export/<id>`. If saving fails, export stays on the editor and reports the save problem.
