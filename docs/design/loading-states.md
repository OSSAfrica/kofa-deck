# Loading states

Use the shared loading primitives in `apps/web/src/components/ui/skeleton.tsx` and keep loading feedback consistent with the work being done. Avoid plain “Loading…” text as the only visual treatment for a panel or page.

## Choose a pattern

| Situation                                                            | Pattern                                                                                                            | Example                                    |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | ------------------------------------------ |
| A page or large workspace is being opened                            | **Page skeleton** shaped to the page layout                                                                        | `WorkspaceSkeleton`                        |
| A list, grid, or lazy panel is loading                               | **Content skeleton** shaped like the items that will appear                                                        | `DeckGridSkeleton`, `MediaBrowserSkeleton` |
| A user started a small action and the existing content stays visible | **Inline activity** beside or inside the initiating control; keep its size stable and disable duplicate submission | Uploading, adding an icon                  |
| A task has measurable completion                                     | **Progress indicator** with a useful label and actual progress value                                               | File upload with known byte progress       |
| A background save or sync is brief                                   | **Status text or icon** in the persistent status area                                                              | “Saving…” in the save status               |
| Nothing is loading and there is no content                           | **Empty state**, not a loading indicator                                                                           | Empty media library                        |

## Rules

- Prefer a skeleton when users are waiting for content whose shape is known. Match the loaded layout closely enough to prevent a jump; keep placeholders simple and representative.
- Wrap skeletons in `SkeletonRegion` with one concise, accessible status label. Individual `Skeleton` pieces are decorative and must not create repeated announcements.
- Use the existing skeleton shimmer and its reduced-motion behavior. Do not add per-feature shimmer styles or use skeletons for controls that are already present.
- Use inline activity only for an action in progress, not as a substitute for the content layout. Keep a screen-reader status message even when the visual indicator is an icon.
- Use determinate progress only when completion can be measured; otherwise use inline activity. Do not show a fake percentage.
- Delay indicators for very short operations when possible so they do not flash. Preserve the dimensions of the content or control while it loads.
- Keep messages short and specific. Do not show a text-only loading paragraph where a page or content skeleton fits.
- Respect `prefers-reduced-motion`; loading information must remain clear when animation is removed.

## Existing primitives

- `Skeleton` and `SkeletonRegion`: `apps/web/src/components/ui/skeleton.tsx`
- Skeleton appearance and motion: `apps/web/src/components/ui/skeleton.css`
- Workspace loading layout: `apps/web/src/components/workspace/workspace-skeleton.tsx`
- Home deck grid loading layout: `apps/web/src/components/home/deck-library.tsx`
- Media browser loading layout: `apps/web/src/components/workspace/media-browser-skeleton.tsx`

## Surface map

Use this map when adding or changing a loading state so the feedback matches the
content and does not fall back to a text-only wait:

| Surface                                      | Loading treatment                        | Implementation                                                               |
| -------------------------------------------- | ---------------------------------------- | ---------------------------------------------------------------------------- |
| Home deck library                            | Deck-card grid skeleton                  | `components/home/deck-library.tsx`                                           |
| Opening a deck in the editor                 | Full workspace skeleton                  | `components/workspace/workspace-skeleton.tsx` via `WorkspaceLoading`         |
| Opening Present                              | Dark presentation-stage skeleton         | `routes/present.tsx`                                                         |
| Preparing a PDF export                       | Export header and slide-page skeletons   | `components/export/print-deck.tsx`                                           |
| Loading the media-library images or stickers | 4:3 asset grid skeleton                  | `components/workspace/media-picker.tsx`                                      |
| Loading a lazy media browser                 | Pack or catalog skeleton                 | `components/workspace/media-browser-skeleton.tsx`                            |
| Opening/searching a full icon catalog        | Icon-button grid skeleton                | `components/workspace/icon-set-browser.tsx`                                  |
| Adding an icon or illustration               | Inline spinner beside a short status     | `components/workspace/icon-set-browser.tsx`, `illustration-pack-browser.tsx` |
| Uploading image files                        | Spinner plus completed-file progress bar | `components/workspace/media-picker.tsx`                                      |
| Importing a sticker ZIP                      | Inline spinner beside the import status  | `components/workspace/media-picker.tsx`                                      |
| Exporting slide images                       | Completed/total slide status             | `components/export/share-popover.tsx`                                        |
| Saving or syncing                            | Compact persistent status text/icon      | `components/persistence/persistence-status.tsx`                              |
| Reloading for an app update                  | Spinner in the initiating button         | `components/app/update-prompt.tsx`                                           |

Keep this list current when a new page or long-running action gets a loading
state. Existing content should remain visible for an inline action; page and
lazy-content waits should use placeholders shaped like their destination.
