# ADR 0002: Share text line layout across renderers

- Status: Accepted
- Date: 2026-12-12

## Context

DOM and SVG use different text layout rules. If each renderer wraps text on its own, the same document can produce different line breaks and box overflows. The presentation engine must also remain independent of browser APIs.

## Decision

Text nodes store typed typography properties. The engine provides a pure line layout function that receives a width measurement callback and returns lines, line height and overflow state. The web adapter measures with Canvas TextMetrics after document fonts are ready. Both DOM and SVG renderers consume those calculated lines.

## Consequences

- The engine can be tested with deterministic measurement callbacks without a browser.
- DOM and SVG share wrapping decisions, explicit line breaks, tracking and line spacing.
- Font metrics can still differ across platforms and fallback fonts. Font packaging, licensing and export parity remain separate work.
- The server uses a predictable fallback estimate until client fonts are ready, then recalculates layout.
