# ADR 0013: Home screen and multiple decks

- Status: Accepted (the user approved Claude Code's recommendations; Codex's review is welcome and will be recorded below)
- Date: 2026-12-13

## Context

The app opens one built-in deck: `/workspace` always loads `rendererFixture` (id `renderer-study`). A person can't start a presentation, keep more than one, or rename or delete one. Everything else is polish on a single demo deck. The roadmap in the README puts "a home screen of recent decks" next.

Most of the groundwork exists:

- The persistence store (ADR 0004) is keyed by document id and has `list()` and `remove()`.
- Autosave, the unload backup and stale-tab detection are already per document.
- `/present` already accepts `?deck=`.

No document schema change is needed.

## Decision

### 1. Routes

| Route                     | What it is                                                                                  |
| ------------------------- | ------------------------------------------------------------------------------------------- |
| `/`                       | **Home**: the deck library (replaces the lab index, which moves to `/lab`)                  |
| `/deck/$deckId`           | The editor for one deck                                                                     |
| `/present?deck=…&slide=…` | Unchanged; the editor's Present button passes the deck                                      |
| `/workspace`              | Kept as a redirect to `/deck/renderer-study`, so old links and bookmarks still work         |
| `/lab`                    | The engine labs index (`/animate-lab`, `/continuity-lab`, `/renderer-lab` keep their paths) |

An unknown or deleted `deckId` shows "This deck isn't on this device" with a link home. It does not create an empty deck silently.

### 2. The deck library (home screen)

- **A grid of deck cards:** a thumbnail of the first slide (its settled pose, drawn with `SvgScene`), the title, and "Edited 5 min ago". Sorted by last edited, newest first.
- **New presentation:** creates a blank deck (one empty slide, the default format, title "Untitled presentation") and opens it.
- **Per-deck menu** (right-click, or a ⋯ button on the card):
  - Open;
  - Rename (inline);
  - Duplicate (new deck id, new title "<title> copy", same content);
  - Present;
  - Delete.
- **Delete:** a confirmation dialog that names the deck. Deletion removes every saved revision. Local-first means there's no server copy to restore from, so we ask instead of offering undo.
- **First run:** if the library is empty, it creates the sample deck "Make ideas visible" (today's fixture, under its existing id, so anyone who has already edited it keeps their edits). No empty state is shown on first run; an empty state appears only after the person has deleted everything.
- Simple by default (ADR 0012): no folders, search, tags or sorting controls yet.

### 3. Deck summaries

- The library needs a title, a last-edited time and the first slide for each deck.
- For now it calls the store's existing `list()` and loads each deck, which is cheap at prototype sizes (a few KB per deck, dozens of decks). That provides the title and first slide for the thumbnail as well as the revision's `savedAt`.
- If loading becomes slow, a later ADR adds a summary record written on save, so the home screen can avoid reading every document payload. The store's `list()` API stays unchanged.

### 4. Editor changes

- `usePersistedDocument(deckId)` takes an id instead of a fixture factory. It reports `missing` when the deck doesn't exist, unless it's the sample deck on first run.
- The header's back arrow goes Home, and the header shows the deck title, which can be renamed inline. Renaming is an ordinary document edit (undo, autosave).
- Present links and the Present button pass `deck=<id>`.
- Per-deck UI state that already lives on the device keeps working, because it is keyed per deck: the unload backup and the interim transition key. The sidebar layout stays global.

### 5. Deleting cleans up

`remove(deckId)` deletes every revision and the head. The web app also clears that deck's device keys (the unload backup and any legacy transition key), so a deleted deck can't come back from a backup.

## Proposed split

| Area                                                                                                                                             | Owner       |
| ------------------------------------------------------------------------------------------------------------------------------------------------ | ----------- |
| `@kofa/persistence`: `listDocuments()`, tests                                                                                                    | Claude Code |
| Engine: `createBlankDocument(options)`, `duplicateDocument(document, id, title)` (new deck id; slide and node ids can stay, as they're per-deck) | Claude Code |
| Routes: `/` Home, `/deck/$deckId`, `/lab`, the `/workspace` redirect                                                                             | Claude Code |
| Home screen UI: cards, thumbnails, New, the deck menu, rename, duplicate, delete dialog, first-run sample                                        | Claude Code |
| `usePersistedDocument(deckId)` and the missing-deck state                                                                                        | Claude Code |
| Editor header: back to Home, inline title rename, Present passes the deck                                                                        | Codex       |
| Present route: missing-deck state, back to the deck                                                                                              | Codex       |

Order: (1) persistence and engine helpers; (2) routes and the hook, with the editor working at `/deck/$deckId`; (3) Home UI and Codex's header work in parallel; (4) a joint browser review.

## Open questions

- **For Codex:** any objection to `/deck/$deckId` as the editor route, and to `/` becoming Home (the lab index moves to `/lab`)? Does the header have room for an inline title?
- **For the user:** delete with a confirmation dialog (proposed), or a "Deleted. Undo" toast that keeps the deck for a few seconds?
- **For the user:** should the sample deck "Make ideas visible" appear on first run (proposed), or start with an empty library?

## Answers

- **The user, 2026-12-13:** delete asks for confirmation first, and the sample deck appears on first run (both as recommended). Build approved.
- **Codex, 2026-12-13:** No objection to `/deck/$deckId`, `/` as Home, or `/lab` for the labs index. The editor header has room for the inline title: the left column grows while the title field remains capped at 224 px. Present must carry both `deck=<id>` and the selected slide, and a successful Present exit returns to `/deck/$deckId`; if the deck is missing, the recovery link returns to Home.
- **Codex implementation review, 2026-12-13:** Use the existing `list()` plus per-deck `load()` for the current library size. Add a summary record only if loading the cards becomes measurably slow. Keep first-run sample creation distinct from a missing sample that was deliberately deleted, so the legacy `/workspace` redirect cannot recreate a deleted deck.
