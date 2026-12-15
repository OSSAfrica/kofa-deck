# ADR 0026: Image appearance and links

- Status: Accepted
- Date: 2026-12-15

## Context

Phosphor icons and uploaded images share the image renderer, but their inspector currently offers only fit, crop, description and built-in illustration colors. The editor should expose the image appearance controls shown in the product reference and carry them through the editor, Present, thumbnails and exports.

## Decision

Add optional image appearance data to `ImageNode`: one of eight named filters, a fill color for monochrome vector icons, a tinted overlay toggle, blur, corner radius, optional border, and shadow. Element opacity remains in the shared transform. Add an optional link that accepts only `http:`, `https:` and `mailto:` targets.

An image can be set as the slide background. This expands it to the current slide bounds, moves it behind other elements and stores its prior transform so the switch can restore the original placement. Background mode is only offered for top-level images. Slide resizing scales the stored prior transform with the document.

The web Image panel uses existing shadcn controls and shared panel fields. Image rendering remains shared between SVG and DOM scenes so Present, thumbnails, PDF and image export keep the same appearance. The model stays independent of React and browser APIs.

The persisted document advances from schema 15 to 16. Existing image nodes migrate without visual changes because every new field is optional. Variable binding is deferred because the app has no variable-binding model.

## Consequences

- Monochrome vector icons can be recolored without changing their stored SVG asset.
- Image styling is saved with the deck and renders consistently across output paths.
- The background switch can be reversed without losing the image's previous geometry.
- Links are limited to web and email targets until slide navigation has a defined link model.
