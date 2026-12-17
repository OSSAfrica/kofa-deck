# ADR 0021: Automatic continuity matching

- Status: Accepted (user request, 2026-12-14)
- Date: 2026-12-14
- Supersedes: decision 2 of ADR 0005 ("explicit links only")

## Context

Smart move (ADR 0005, ADR 0011) morphs layers that share a `continuityId`
between two slides. Links come from Duplicate slide or from linking layers by
hand in the Continuity section of the Design panel. On 2026-12-13 the user
chose explicit links only. A day later, building decks showed the cost: every
pair has to be linked by hand, although most pairs are obvious, such as the
same headline on both slides or the same picture moved and resized. The user
asked for automatic matching, with manual choice kept as an advanced option.
Keynote's Magic Move and PowerPoint's Morph both match automatically, by the
same object, text or name.

## Decision

- Smart move gets a match mode, `SlideTransition.match`: `auto` or `manual`.
  It rides on the transition, so the existing This slide / All slides scope
  covers it. Absent means `auto`.
- **Explicit links always win.** In `auto` mode, layers that still have no
  partner are then paired by a pure engine function, in this order of
  strength:
  1. the same text (ignoring case and spacing), the same picture (asset), the
     same table cells, the same chart data, or a sticky note with the same
     text;
  2. the same layer name, when that name is unique among that kind of layer
     on both slides;
  3. the same shape geometry and fill.

  Pairs need the same kind of layer. A layer pairs at most once, the strongest
  pairs are taken first, and ties go to the nearest layer. What can't morph
  still crossfades, as ADR 0005 describes.

- `manual` pairs only explicit links, as before.
- **Existing decks keep their behaviour.** Schema 12's migration sets
  `match: 'manual'` on every Smart move transition already chosen (slides and
  the deck default). New Smart move choices default to `auto`, and so does
  the automatic Smart move between duplicated slides.
- **Editor.** The Transition tab shows a "Match layers automatically" switch
  when Smart move is chosen. The Continuity section of the Design panel shows,
  for the selected layer, what it becomes on the previous and next slides and
  why ("Auto · same text", "Linked"), or that it will fade. Manual linking
  moves under an Advanced disclosure, which opens on its own when the
  relevant transition matches manually.

## Consequences

- Most decks morph without any linking. A wrong automatic pair is fixed by
  linking layers explicitly (links win), by renaming a layer, or by switching
  the transition to manual.
- Matching is a pure function of the two slides, so Present, previews and
  tests agree. It runs per transition, over the slides' flattened leaves.
- A per-layer "never match" option, and matching by similar rather than equal
  text, are possible later additions.
