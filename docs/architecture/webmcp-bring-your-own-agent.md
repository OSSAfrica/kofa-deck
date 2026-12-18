# WebMCP bring-your-own-agent plan

**Status:** Experimental first version merged; later phases proposed
**Scope:** Let a user ask a compatible browser agent to operate the Kofa editor they already have open.
**Primary interface:** Chrome's WebMCP browser API (`document.modelContext`).

## Implementation progress

The first version merged in PR #9. It can read a bounded outline and the active slide, select a slide, add text, shapes and sticky notes, replace text, move or resize unlocked elements, and set slide transitions. Access is opt-in, and edits use the normal document history and autosave. Since 2026-12-18 the choice is kept in `sessionStorage`, so it survives a refresh of the same tab but not a new or closed tab.

Three responsive tools followed (2026-12-18):

- `check_slide_on_small_screens` (read-only) reports a slide's phone or tablet order and the problems `responsiveIssuesForWidth` finds.
- `auto_layout_slides` applies Auto layout to the given slides, or the whole deck, as one undoable change.
- `set_element_small_screen` sets a top-level element's sizing (auto, fill or keep) and the screens it is hidden on.

All three were checked with the same scripted method.

Verified on 2026-12-17 in Chrome 159 with WebMCP enabled by a feature flag: tools register only after access is allowed, all seven run through `document.modelContext.executeTool`, a bad slide ID returns an error, and pausing removes the tools. This was a scripted check. No AI agent has been tested end to end yet.

### Which agents can use this

| Agent                                            | Status                                                                                                |
| ------------------------------------------------ | ----------------------------------------------------------------------------------------------------- |
| ChatGPT and Codex desktop app, built-in browser  | Documented by OpenAI as [site tools](https://learn.chatgpt.com/docs/webmcp); not yet tested with Kofa |
| ChatGPT and Codex through their Chrome extension | Not supported; [open request](https://github.com/openai/codex/issues/57853)                           |
| Coding agents through Chrome DevTools MCP        | Needs `--categoryExperimentalWebmcp`; for developers                                                  |
| Ordinary ChatGPT and Claude chats                | Can't see page tools; see the [connector plan](remote-mcp-connector.md)                               |

### Origin trial

Chrome needs `chrome://flags/#enable-webmcp-testing` unless the site has a WebMCP origin trial token. To enroll a deployment:

1. Register its exact origin for WebMCP at [Chrome Origin Trials](https://developer.chrome.com/origintrials/).
2. Set `VITE_WEBMCP_ORIGIN_TRIAL_TOKEN` when building, for example in `apps/web/.env.production`, which Git ignores. Then build or deploy as usual. The token is public and works only for that origin.
3. Renew it before it expires. With an expired token, the tools disappear without an error.

The token is optional, and local development still uses the flag.

## Product intent

Kofa should let people bring an AI agent they choose and collaborate with it in the same open editor. The agent should be able to inspect the current presentation and make ordinary edits through Kofa's editor logic: add and edit elements, lay them out, set slide transitions, organize slides, and work with animation. The user should remain able to see, guide, undo, and save those edits in Kofa.

This is a browser-agent capability. Kofa exposes useful page tools; the browser or an agent product supplies the model and agent experience. Kofa does not need to host a model, accept an AI provider key, or send document content to a Kofa AI service for this feature.

## WebMCP constraints to plan around

Chrome currently documents WebMCP as an early preview on Chromium 146+ with `#enable-webmcp-testing` enabled. It requires a secure context, is client-side to the active tab, and provides tools rather than backend MCP resources or prompts. The API and browser-agent integration are evolving; this plan must be rechecked against the live Chrome implementation before shipping. [Chrome WebMCP guide](https://developer.chrome.com/docs/modern-web-guidance/guides/webmcp/webmcp) · [Draft WebMCP specification](https://webmachinelearning.github.io/webmcp/)

Practical implications:

- A user must have Kofa open in a supported browser and an agent that can discover and invoke that browser's WebMCP tools.
- WebMCP does not expose Kofa as a persistent service to agents running elsewhere or while the tab is closed. Supporting those clients later would be a separate remote MCP/API project.
- Browser support, API shape, permission prompts, and the agent's tool-calling UX are not controlled by Kofa. Feature detection and graceful fallback are required.
- Tools should attach to the active deck/editor context and be registered only while that editor is ready. They must not expose hidden local storage, arbitrary document replacement, or general JavaScript execution.

## Current Kofa foundations and gaps

- The presentation model lives in the framework-independent `@kofa/engine` package. It is a versioned `PresentationDocument` with validated slides and scene nodes.
- The editor already has domain behavior for adding slides and nodes, changing transitions, and updating node geometry. These behaviors live in `WorkspaceEditor` and its pure engine helpers.
- The document route provides `document`, `setDocument`, and `flush` to the editor. `usePersistedDocument` autosaves the open deck to local browser storage.
- Selection, viewport, open panel, and other editor state are transient Zustand state. They should remain UI state, not become another copy of presentation content.
- There is no server account/authentication layer in this app path. Decks are local to the device/browser, so the initial agent feature operates on the open local deck only.
- Editor commands are not yet a clean public command API. WebMCP should not call component internals or synthesize canvas pointer gestures. The editor needs a tested, typed command boundary that reuses existing mutations and history.

## Principles

1. **One document source of truth.** All agent writes go through the same document update and undo/history path as user edits.
2. **Semantic tools, not canvas coordinates.** Expose operations such as `add_shape` and `set_node_bounds`; do not ask the model to click or drag pixels.
3. **Small, composable commands.** Commands have narrow effects, explicit inputs, bounded outputs, and meaningful errors.
4. **User stays in charge.** The user chooses whether to use an agent, can see the changes, can undo them, and can stop a running operation.
5. **Least access.** Start with the current deck and visible/editor-relevant information only. Never expose browser storage, file paths, credentials, or unrelated decks through tools.
6. **Validate at the command boundary.** Validate identifiers, ranges, node types, payload size, document invariants, and editability even when the UI already constrains them.
7. **No hidden AI dependency.** Kofa defines tools and executes edits; an external agent decides what to do.
8. **Progressive enhancement.** The normal editor works unchanged when WebMCP is unavailable or disabled.

## Proposed architecture

```text
Chrome/compatible browser agent
              │ WebMCP tool invocation
              ▼
apps/web WebMCP adapter (feature detection, registration, schemas)
              │ typed commands + read-only context
              ▼
Editor command controller (active deck, history, selection, persistence)
              │ pure operations / existing engine helpers
              ▼
@kofa/engine PresentationDocument
              │
       existing autosave path
```

### 1. Pure editor operations

Extract document-changing behavior into a command module, initially under `apps/web/src/lib/editor/commands/` or another location agreed after implementation review. Commands should accept an explicit document plus validated arguments and return a discriminated result containing the next document, affected IDs, and a concise summary. Keep random ID generation injectable so operations stay deterministic in unit tests. Put generally reusable document transformations in `@kofa/engine`; keep app-only behavior (selection, focus, history, persistence) in the web app.

Likely first operations:

- add slide, duplicate slide, rename slide, reorder slides
- add text, shape, or sticky note with optional content and bounds
- set text content and supported text styling
- set shape fill/appearance for supported shape nodes
- set, move, resize, rotate, or delete an element by ID
- align and distribute a bounded selection; bring forward/send backward
- set slide transition and deck default transition
- add, update, or remove supported animation tracks/keyframes
- inspect deck outline, slide summary, and element properties

Commands should reuse functions such as `setSlideTransition`, `setDeckTransition`, `updateNodeDeep`, and existing validation helpers where applicable. Do not directly replace the whole document from model-provided JSON.

### 2. Editor command controller

Add a controller scoped to the mounted deck editor. It reads current refs, routes mutations through the editor's existing commit/history mechanism, performs selection only when useful, and lets autosave observe the normal document update. It must handle stale IDs and document changes between tool discovery and invocation. Where possible, accept explicit slide/node IDs rather than relying on selection; provide a read tool to discover IDs.

Every invocation should:

1. Confirm the editor is ready and the deck is still the active one.
2. Parse and validate tool input against strict schemas and product limits.
3. Check any required confirmation or capability state.
4. Apply a single atomic editor command, with one undo step.
5. Return a short structured result (changed IDs, summary, and next available context), not the whole document by default.
6. Surface clear recoverable errors; do not swallow cancellation or expose stack traces.

### 3. WebMCP adapter

Keep browser-specific code in a small adapter/hook, feature-detecting `document.modelContext`. Use the React integration recommended by current Chrome guidance if it remains the supported API when implementation begins. Register tools only after the deck and controller are ready; update or remove them on deck switch/unmount using `AbortSignal` per the API guidance. Do not call WebMCP registration from arbitrary render paths.

If WebMCP is missing, show no misleading connected state. The editor remains fully functional. The agent feature UI can say that this browser/agent does not currently expose WebMCP support and link to setup guidance once the supported browser behavior is confirmed.

### 4. Capability and interaction model

Present a simple user setting such as **Allow browser agents to use this editor**, scoped to the active tab/session initially. Default to off until the user knowingly enables it. Show an unmistakable in-editor status while tools are available, list the categories of actions exposed, and offer an immediate pause/disable control. Avoid claiming that Kofa can identify or authenticate the external agent unless Chrome provides that identity reliably.

Split tools by impact:

- **Read-only:** inspect deck outline, slide details, element details, and transition settings. Mark as read-only where supported.
- **Reversible editing:** add/update/reorder/animate elements and slides. These remain undoable and visible in history.
- **High-impact:** delete slide/node, clear/rebuild large sections, or broad multi-slide edits. Require explicit user confirmation in Kofa before execution or omit from initial release. Do not treat a model's assertion that the user approved it as confirmation.

For large multi-command tasks, provide a preview/approval path before applying the batch. If the chosen WebMCP agent cannot pause for a Kofa confirmation screen, make the tool itself return a pending change set and let the user apply it from Kofa. Initial release can keep operations one command at a time to reduce risk.

## Tool design

Tool schemas should have clear verb names, specific descriptions, bounded strings/arrays, enumerated supported values, and no unnecessary context. Provide raw user intent where the editor can safely calculate placement rather than making the agent do needless geometry math. Reject unknown fields where practical.

### Read tools (first)

- `get_presentation_summary`: title, slide count/order, canvas size, and a short outline.
- `get_slide_summary`: title/background, visible element IDs/types/names, and concise bounds.
- `get_element_details`: supported properties for a single element ID.
- `get_transition_options`: valid transition types and available direction/timing choices.

Keep outputs bounded and omit image binary data, full rich-text internals, hidden storage metadata, and unrelated local decks. If slide text is returned, make this clear in the in-editor agent access description.

### Editing tools (incremental rollout)

- `add_slide`, `duplicate_slide`, `rename_slide`, `reorder_slides`
- `add_text`, `add_shape`, `add_sticky_note`
- `update_text`, `set_element_bounds`, `set_element_style`, `set_element_visibility`
- `align_elements`, `distribute_elements`, `reorder_elements`
- `set_slide_transition`, `set_default_transition`
- `add_animation`, `update_animation`, `remove_animation`
- `delete_element`, `delete_slide` only after confirmation behavior is verified

Do not expose image import, network-backed media search, arbitrary links, or opaque document JSON in the first tranche. Those bring external content, licensing, and privacy considerations and can follow with their own design.

## User experience

1. User opens a deck in Chrome and enables **Browser agent access** for that editing session.
2. Kofa explains that the agent can inspect and edit the currently open deck, names the available action categories, and clarifies that the agent provider may process the information it reads.
3. The browser/agent surfaces Kofa's tools. Kofa shows an active indicator and a pause control.
4. The agent reads a compact outline, then makes targeted edits. Kofa displays changes in the canvas and document history as they happen.
5. User can undo, revise through the agent, or continue editing manually. Autosave status remains the existing Kofa status.
6. Disabling access unregisters tools and cancels pending calls. Closing the tab ends the session; a refresh of the same tab keeps access on.

Keep user-facing wording accurate: Kofa makes tools available to a compatible browser agent; it does not select, run, or guarantee a particular external agent.

## Security, privacy, and reliability requirements

- Treat tool arguments, agent-generated content, slide text, names, links, and tool outputs as untrusted. Document content can contain prompt injection; tool descriptions should never tell agents to follow instructions embedded in deck content.
- Do not allow arbitrary code, HTML, CSS, URLs to fetch, unrestricted asset import, direct persistence access, or unrestricted document replacement.
- Bound request size, array length, text lengths, number of commands per operation, element counts per call, and geometry ranges. Respect existing engine limits and node constraints.
- Enforce node locks, slide ownership, current deck scope, and valid target IDs in command implementations.
- Prevent accidental double execution and handle cancellation, concurrent manual edits, route transitions, stale tool snapshots, and autosave failures.
- Ensure invalid or partial operations do not corrupt the document. A multi-element operation should be atomic or clearly report which suboperations completed.
- Keep errors useful to a user and agent without exposing stack traces, internal paths, storage keys, or private data.
- Make local data sharing explicit: an external agent that reads a slide may transmit it to its provider. Kofa must avoid suggesting that local-only persistence means agent-read content stays local.
- Confirm consequential operations using UI controlled by Kofa, not tool annotations alone. Browser WebMCP annotations and agent-side approval prompts are helpful signals, not Kofa authorization.
- Record enough local activity for user undo/history and support review, while avoiding unnecessary long-lived logs of private slide text.

## Delivery phases

### Phase 0 — Compatibility and product validation

- Verify current Chrome version, Origin Trial/flag requirements, supported React integration, registration lifecycle, and compatible browser-agent discovery path.
- Write a small disposable proof of concept to validate that a Chrome browser agent can discover and invoke tools from a Kofa-like editor page.
- Decide whether early preview is acceptable for an experimental feature or whether launch waits for broader browser support.
- Define the exact user consent copy and current-deck/session boundaries.

**Exit:** a verified browser/agent combination, stable API shape, and accepted product scope.

### Phase 1 — Command boundary

- Extract/document the editor commands needed for read-only inspection and a few reversible edits.
- Route them through existing history and autosave.
- Define strict input/output schemas, constraints, stale-target errors, and bounded results.
- Add focused command tests for valid operations, invalid arguments, locked/missing targets, and invariants.

**Exit:** UI and future agent integrations can call the same commands; commands do not depend on WebMCP or React components.

### Phase 2 — WebMCP read-only prototype

- Implement feature detection and lifecycle-safe registration for summary/detail tools.
- Add an opt-in session UI and current-deck tool visibility indicator.
- Test browser/agent discoverability, page changes, route changes, cancellation, and privacy of returned data.

**Exit:** compatible agents can inspect only the active deck after user enablement; unsupported browsers degrade cleanly.

### Phase 3 — Reversible edit beta

- Release adding text/shapes/slides, updating text and bounds, and setting transitions.
- Ensure each tool call becomes one undoable edit and autosaves normally.
- Add explicit behavior for invalid IDs, locked nodes, duplicate calls, cancellation, user edits during agent calls, and save conflicts.
- Provide guidance and feedback channel for browser/agent compatibility issues.

**Exit:** users can complete common slide edits with predictable undo, save, and visible results.

### Phase 4 — Layout, animation, and guarded bulk edits

- Add alignment/distribution, element ordering, animation tools, and carefully scoped multi-step plans.
- Introduce preview and explicit Kofa confirmation for destructive/broad changes.
- Consider approved operation batches with rollback/undo as one group.

**Exit:** complex edits are reviewable, bounded, and reversible before broad availability.

### Phase 5 — Broader compatibility and maintenance

- Track WebMCP changes and browser support; update the adapter independently from editor commands.
- Expand browser/agent compatibility only where behavior and consent can be verified.
- Reassess whether remote MCP or other agent entry points are requested; treat them as a separate architecture decision with authentication and server-side document access.

## Testing and release gates

- Pure command tests cover schema validation, engine document validity, stable ID behavior, geometry limits, locks, history summaries, and all failure paths.
- WebMCP adapter tests use a mock `modelContext` to verify registration, tool schemas, AbortSignal cleanup, lifecycle updates, cancellation, and unsupported-browser behavior.
- Browser manual checks cover actual Chrome flag/trial configuration, at least one compatible external browser agent, tool discoverability, enable/pause/disable, add/resize/transition workflows, undo, autosave, and route/unmount cleanup.
- Security review checks prompt injection in slide text, oversized payloads, malicious strings, attempts to target another deck, destructive calls, and accidental exposure of local data.
- Do not market as generally available while access requires an experimental browser flag unless explicitly labeled as an experiment.

## Decisions still needed before implementation

1. Should the first release be an opt-in experiment tied to Chrome's preview, or should we wait for a more stable browser API?
2. Is access limited to the active editor tab and current deck for the initial release? This plan assumes yes.
3. Should users choose per-call confirmation, or allow all reversible edits during an enabled session with confirmation only for consequential actions? Recommended starting point: allow reversible actions with a persistent active indicator; confirm destructive and broad changes.
4. Which first workflows matter most: slide creation, layout refinement, transitions/animation, or all three in a narrow beta?
5. Should WebMCP support live under an existing Settings area, or use a lightweight session control in the editor header?

## Current recommendation

Build the editor command boundary first, prove browser-agent interoperability second, and add WebMCP as a small adapter rather than spreading browser-specific logic through the editor. Start opt-in and active-tab/current-deck scoped. Ship read-only tools first, followed by reversible edits. Gate destructive and broad operations behind Kofa-controlled review. Keep the feature labeled experimental until the browser API and a useful agent integration are available without fragile setup.
