# ADR 0012: A simple-by-default editor, with Advanced on demand

- Status: Accepted (direction and ownership; phased delivery)
- Date: 2026-12-13
- References: `.references/pitch.com/` (19 screenshots). The user will add Canva and Figma references; this ADR is updated when they arrive.

## Context

The user finds the current workspace too technical. Today, selecting an element shows raw X/Y/W/H fields, a layers list, and animation tracks with "From offset / To offset / Duration (ms)". Continuity links sit in the inspector as well. The user wants people not to have to think: everyday actions should be one obvious click, and anyone who wants more control can switch on **Advanced** for each section of a tool.

The Pitch references show a consistent pattern:

1. **Global insert bar at the top.** Tools have an icon with its label below, as in the reference: Text, Media, Shape, Chart, Table, Embed, Record and Anything. Add tools as their actions are implemented; do not show inert placeholders.
2. **Selection toolbar anchored above the selected element.** Its controls change with the selection, with common choices first (for text: style, size, colour, alignment, bold and italic), then "⋯" for more.
3. **Right panel rail.** A thin icon strip on the far right opens one panel at a time (Design, Animate, and later panels when ready). The panel is closed by default. Each panel leads with large labelled actions (To front, To back, Group, Replace), and puts detail behind a row that expands ("Size & position ›").
4. **Animations are visual cards** (None, Instant, Fade in, Slide up/down/left/right, Grow, Shrink) under Enter and Exit tabs, with an Order list and a Preview below.
5. **Contextual controls in a bottom bar.** The bar follows the current editing context; the reference shows slide settings (Slide style, Slide colour, Background image and "⋯"). Element-specific controls belong with the selected element's floating toolbar.
6. **A right-click menu** with plain words and shortcuts (Cut, Copy, Paste, Duplicate, Delete, Align ›, Order ›, Lock position).
7. **Plain language throughout.** There are no units, offsets or internal ids on screen.

## Proposal

### Principles

- **Simple by default:** every panel opens in its simple form, offering presets, large buttons and plain words.
- **Insert tools:** the Shape tool offers a choice of useful shapes and fills; it does not create only one solid square. Other top-bar tools appear when their insert action works.
- **Advanced per section:** each panel section has its own "Advanced" switch, for example in Animate (timing and order), Design (exact size and position) or Text (letter spacing and line height). Simple controls stay visible when Advanced is on. The switch is remembered per section as a UI preference (Zustand persisted to `localStorage`, not the document). A global "Always show advanced" option sits in a settings menu.
- **Language:** no "offset", "ms", "continuityId", "zIndex", "track" or "keyframe" in simple mode. Use "Fade in", "Slow / Normal / Fast", "Bring to front", "Smart move (morphs into the next slide)". Advanced mode may use exact numbers, with units spelled out ("0.6 s", not "600").
- **Nothing gets less capable:** Advanced exposes everything the engine supports today; Simple is a curated front door onto the same commands.

### Layout (the workspace)

| Area                                  | Simple                                                                                                                                                                      | Advanced (per section)                                                                                                                                                       |
| ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Top bar                               | Deck title, labelled insert buttons (Text, Shape, Media when ready), Undo and Redo, Present, Share later                                                                    | —                                                                                                                                                                            |
| Left rail                             | Large thumbnails, Add slide, a "⋯" per slide (Duplicate, Delete, Smart move to next slide)                                                                                  | —                                                                                                                                                                            |
| Floating toolbar (on selection)       | Text: style preset (Title, Heading, Body), font, size, colour, alignment, Bold and Italic. Shape: colour, corner style. Group: Ungroup                                      | Text: letter spacing, line height, underline, exact size                                                                                                                     |
| Right icon strip, one panel at a time | **Design:** To front, To back, Group or Ungroup, Lock, Opacity slider. **Animate:** Enter and Exit card grid, Order list, Preview. **Notes** (later). **Comments** (later). | **Design:** Size & position (X/Y/W/H, rotation), Layers tree. **Animate:** trigger (On click / With previous / After previous), duration, delay, easing, direction distance. |
| Bottom bar                            | Slide colour, Background, Transition: None or Smart move                                                                                                                    | Transition duration and easing; the Smart move matches list (linked elements)                                                                                                |
| Right-click menu                      | Cut, Copy, Paste, Duplicate, Delete, Align ›, Order ›, Group, Lock                                                                                                          | —                                                                                                                                                                            |

### Two kinds of animation (the user, 2026-12-13)

The user distinguishes two kinds, and the UI keeps them apart:

1. **Element animations:** elements on a slide animate when the slide appears or on click (ADR 0009 tracks). They live in the **Animate** panel for the selected element.
2. **Slide transitions:** the whole slide changing to the next. They live in the **bottom bar** ("Transition"), and apply to the slide being entered. Named choices:
   - **None:** cut.
   - **Fade:** the current slide fades out as the next fades in (a crossfade).
   - **Push** (left, right, up, down): the next slide pushes the current one off the screen; both move together as one strip. **The user's preferred sliding transition.**
   - **Cover** (left, right, up, down): the next slide slides in on top of the current one, which stays still underneath.
   - **Smart move:** continuity (ADR 0005); linked elements morph between the two slides, and the rest fades.

   Simple mode shows these as picture cards with a direction picker for Push and Cover, and Slow / Normal / Fast. Advanced shows the exact duration and easing. Present plays them; the per-slide storage (`Slide.transition: { type, direction?, durationMs?, easing? }`) is part of the ADR 0011 schema 4 bump, with a deck-wide default.

### Animation presets (engine, pure)

- Simple mode is preset-first, so the engine needs a preset layer over ADR 0009 tracks:
  - `animationPresets`: None, Fade in, Slide up, Slide down, Slide left, Slide right, Grow, Shrink, each with Slow, Normal or Fast speed;
  - `applyAnimationPreset(slide, nodeId, preset, options)`, which writes tracks;
  - `animationPresetOf(slide, nodeId)`, which reads them back. It returns "Custom" when the tracks were edited in Advanced, so the simple grid shows the right card, or a "Custom" card that opens Advanced.
- **Exit** animations need playback semantics that ADR 0009 doesn't have yet (tracks that run when leaving a slide). The Exit tab ships later, behind its own short ADR or the ADR 0011 schema bump.
- **Grow and Shrink** need a scale property that doesn't exist yet (tracks animate x, y, rotation and opacity). Either add `scale` to animatable properties with the next schema bump, or approximate with width and height. This is a decision for ADR 0011.

### Smart move (continuity, ADR 0005), in plain words

- Smart move is one of the slide transition cards. It is the suggested transition between slides made with Duplicate slide; otherwise the deck default (Push) applies.
- The element panel shows "Moves smoothly to the next slide" with an Unlink action. Linking by hand is Advanced only.

## Proposed split (to agree with Codex before coding)

- **Codex (owns the workspace shell):**
  - top insert bar;
  - right icon strip and panel frame;
  - floating selection toolbar;
  - right-click menu;
  - bottom slide bar;
  - the Design panel;
  - moving the existing inspector content into these places.
- **Claude Code (new files, mounted by Codex):**
  - the engine preset layer (`packages/engine/src/animation-presets.ts`, with tests);
  - the **Animate panel** (`components/workspace/panels/animate-panel.tsx`): card grid, Order, Preview, Advanced timing;
  - the **Transition** bottom-bar section (`components/workspace/panels/transition-control.tsx`): None, Fade, Push, Cover and Smart move cards;
  - slide-transition rendering in Present (Fade, Push, Cover, alongside Smart move), plus a pure engine helper that returns the outgoing and incoming slide offsets and opacities at time t, so editor previews and Present match;
  - the shared `useAdvancedSection(sectionId)` preference hook (`state/advanced-sections.ts`);
  - a plain-language copy list (`docs/design/ui-copy.md`) that both sides use.
- **Both:** a browser review against these principles after each step, with screenshots compared against the references.

## Decision

- Keep Kofa's neutral and terracotta visual identity with editorial serif accents. Pitch guides the structure and simplicity, not the branding.
- Ship the editor in phases. Make common actions obvious by default and put exact controls behind an Advanced disclosure for each section. Do not expose engine terms in the simple view.
- The home screen with recent decks is a follow-up; this ADR covers the workspace editor.
- The proposed ownership split is accepted. Codex owns the workspace shell, Design panel, right-click menu and floating text toolbar. Claude Code owns the preset engine, Animate panel, Transition control, advanced-section preference hook and plain-language copy list. The shared editor is integrated by Codex; Claude Code works in new files until Codex mounts them.
- The Design panel uses the same per-section Advanced preference hook as Animate.
- The Exit animation tab and scale property remain follow-up decisions. Current animation presets can use ADR 0009's existing properties; presets that require scale wait for the next schema plan.
- The first editor interaction slice is deletion with undo, direct canvas text editing and a small right-click menu. More menu actions and shell changes follow in separate reviewable steps.

## Follow-up

- Review the home screen as a separate design decision after the workspace has the simple editor shell.
- Plan Exit animation and scale support separately before implementation.
