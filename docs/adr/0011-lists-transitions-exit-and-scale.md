# ADR 0011: Schema 4 — lists, per-slide transitions, Exit animations and scale

- Status: Draft (Codex and Claude Code review recorded; awaiting the user's approval)
- Date: 2026-12-13

## Context

Four features need document changes, and the user approved bundling them into one schema bump:

1. **Bullet and numbered lists** (ADR 0007 decision 3: the next text feature).
2. **Per-slide transitions** (ADR 0005 decision 4, ADR 0012). Today the transition choice is deck-wide and stored on the device (`lib/presentation/transition-setting.ts`), so it doesn't travel with the deck.
3. **Exit animations:** the Exit tab from the Pitch references (ADR 0012), with elements animating out before the slide changes.
4. **Grow and Shrink**, which need a `scale` property that tracks can't animate today (ADR 0009 animates x, y, rotation and opacity only).

One bump keeps old builds safe: schema 3 builds refuse schema 4 decks through `FutureSchemaError` instead of dropping lists, transitions or exits.

## Proposal

### 1. Lists (paragraph styles)

```ts
type ListKind = 'bullet' | 'number'
type ParagraphStyle = { list?: ListKind; level?: number } // level 0–4, default 0
type ParagraphRun = { start: number; end: number; style: ParagraphStyle }
type TextNode = { …; paragraphs?: ParagraphRun[] }
```

- Paragraph runs use string indices like `TextRun` (ADR 0007), always snapped to whole paragraphs, with `\n` as the separator. One canonical form: `normalizeParagraphs` sorts them, merges equal neighbours and drops empty styles.
- **Numbering** is derived, not stored. Consecutive numbered paragraphs at the same level count 1, 2, 3; a deeper level nests and restarts its count; a non-list paragraph ends the sequence. Markers by level: bullets • – ◦ ▪ ‣; numbers 1. / a. / i. / 1. / a.
- **Layout:** `layoutRichText` takes paragraph styles. A list paragraph is indented by `(level + 1) × indent` (indent = 1.5 em at the paragraph's first run size), and wrapped lines hang under the text, not the marker. Each line's output gains `marker?: { text, x, style }`, so every renderer draws the same marker in the same place. Plain-text output stays identical when there are no paragraph styles.
- **Editing** (`spliceRichText` and the new `applyParagraphStyle`):
  - Enter in a list item continues the list;
  - Enter in an empty list item ends the list;
  - Tab and Shift+Tab change the level;
  - deleting a paragraph break merges into the first paragraph's style.

### 2. Per-slide transitions

```ts
type Slide = { …; transition?: SlideTransition }                  // undefined = automatic
type PresentationDocument = { …; defaultTransition?: SlideTransition }
```

- `SlideTransition` is the existing type in `slide-transitions.ts`: None, Fade, Push, Cover or Smart move, plus direction, duration and easing.
- A slide's `transition` is how the slide **enters**. The effective choice, in order:
  1. the slide's own transition;
  2. the deck's `defaultTransition`;
  3. automatic: Smart move between linked slides, otherwise Push.

  Going back plays the entering slide's transition reversed.

- **One-time move:** when the editor opens a deck and finds the interim device setting, it writes it into `defaultTransition` and clears the setting.
- A slide's transition travels with it when it is reordered or duplicated. New slides with no explicit transition use the deck default, then Automatic.
- If a deck already has `defaultTransition`, it takes precedence over an old device setting. Clear the old device setting only after the updated document is durably saved, so a failed save cannot lose the user's choice.
- **The control** gets two scopes: "This slide" (the default) and "All slides" (the deck default).

### 3. Exit animations

```ts
type AnimationTrack = { …; phase?: 'enter' | 'exit' } // default 'enter'
```

- `phase` is optional and defaults to `enter`, preserving existing tracks. The evaluator receives a phase and schedules only that phase's tracks; order and `with-previous` / `after-previous` timing are resolved within that phase. Click-step counting and click schedules use enter tracks only. Exit tracks use `with-previous` or `after-previous`; the first exit track starts at phase time zero. Exit tracks cannot use `on-enter` or `on-click` triggers.
- **Order:** each phase preserves the order of its tracks in the timeline. The first exit track starts when exit begins; later tracks run with or after the previous exit track. There are no click steps in exits.
- **Present:** forward input first fires the remaining enter click steps (as now). Once those are done, the next forward input plays the exit phase, then the slide transition. The transition starts from the outgoing slide's pose after its exits (`settledPose` gains a phase-aware form). Back, Home and End skip exits. Reduced motion applies exits instantly. If forward input arrives while an exit is already playing, finish that exit and continue to the transition; do not queue another exit.
- **Presets:** Fade out, Slide out up, down, left or right, and Shrink out, with the same Slow / Normal / Fast speeds. The Animate panel gets Enter and Exit tabs.

### 4. Scale (Grow and Shrink)

```ts
type Transform = { …; scale?: number }            // default 1, about the node's centre
type AnimatableProperty = 'x' | 'y' | 'rotation' | 'opacity' | 'scale'
```

- `transform.scale` is an authored visual multiplier; it defaults to 1. Scale keyframes are multipliers of that authored value. Following the motion guidelines, nothing appears from nothing: Grow is 0.85 → 1 with a fade; Shrink (enter) is 1.15 → 1 with a fade; Shrink out is 1 → 0.9 with a fade.
- **Scale is visual only.** Layout, hit-testing, selection boxes and group bounds use the unscaled box. DOM renderers apply scale to an inner visual wrapper about the node's centre; SVG renderers apply the equivalent centred transform. This leaves the editor's drag and resize geometry stable, though at scale values other than 1 the drawn pixels can extend beyond the authored selection box or hit area. Continuity interpolates the visual scale.

### 5. Migration and validation (3 → 4)

- The migration is the identity apart from `schemaVersion: 4`, because every new field is optional.
- The validator checks shape:
  - paragraph runs: indices, list kind and level 0–4;
  - transitions: known type, direction, positive duration and easing;
  - track `phase`;
  - a `scale` keyframe value greater than 0;
  - `transform.scale` greater than 0 when present.

  A missing animation target stays inert (ADR 0009).

## Proposed split

| Area                                                                                                                                                    | Owner                 |
| ------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- |
| `index.ts` types (`Slide.transition`, `PresentationDocument.defaultTransition`, `TextNode.paragraphs`, `Transform.scale`), `schemaVersion: 4`, fixtures | Codex (atomic step 1) |
| `motion.ts`: `phase` scheduling and the `scale` property                                                                                                | Codex                 |
| Persistence migration 3 → 4, validator and tests (a branch, cherry-picked into step 1, as with ADR 0008)                                                | Claude Code           |
| `rich-text.ts`: paragraph runs, numbering, list layout and markers, editing rules                                                                       | Claude Code           |
| `animation-presets.ts`: exit presets, Grow and Shrink; `scene-graph.ts`: `poseSlide` and `settledPose` with phases and scale                            | Claude Code           |
| `slide-transitions.ts`: per-slide resolution and moving the device setting                                                                              | Claude Code           |
| Present: the exit phase and per-slide transitions; `svg-scene.tsx` and continuity frames: scale                                                         | Claude Code           |
| Animate panel Exit tab; TransitionControl "This slide / All slides"                                                                                     | Claude Code           |
| DOM canvas and `text-renderers.tsx`: list markers and scale; editor list buttons, Tab and Shift+Tab, the paragraph menu                                 | Codex                 |

Order: (1) Codex's atomic schema 4 commit, which cherry-picks Claude Code's persistence branch; (2) both sides in parallel; (3) a joint browser review.

## Approval needed

- **For the user:** approve this schema 4 bundle: lists, per-slide transitions, automatic Exit animations and visual-only scale for Grow and Shrink?

## Codex review

- A `phase` field on each track fits the existing pure scheduler and avoids a second timeline shape. It is safe only with phase-local scheduling: enter click steps must never start exit tracks, `clickStepCount` must ignore exits, and an exit pose must be applied over the settled enter pose before the slide transition.
- Visual-only scale is workable in the DOM canvas. Apply it to the rendered content wrapper, not the `CanvasBox` used for pointer input, selection and resize. That preserves the authored geometry for editing and keeps the limitation above explicit.
- List markers should come from engine layout. `layoutRichText` already returns each line's marker position and style; DOM and SVG should draw that same output so wrapping and marker alignment stay consistent.

## Answers so far

- **The user, 2026-12-13:**
  - the marker style is accepted (bullets • – ◦ ▪ ‣ by level; numbers 1. / a. / i. by level);
  - forward input plays exits automatically after the last click step, rather than each exit being its own click.
- **Codex, 2026-12-13:**
  - track phases are supported with phase-local scheduling and validation; exit tracks cannot consume click steps;
  - visual-only scale is supported by transforming rendered content while keeping editor hit-testing and geometry unscaled;
  - list markers are produced by engine layout and drawn by both renderers.
