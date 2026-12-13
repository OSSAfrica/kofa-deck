# ADR 0004: Store presentations locally as revisioned, checksummed snapshots

- Status: Accepted by the user on 2026-12-13 (decisions below)
- Date: 2026-12-12

## Context

M0 #5 asks whether browser storage can hold presentation content safely, recover from crashes and support offline edits. The engine document is versioned (`schemaVersion`) and must stay free of browser and database APIs. Drizzle handles workspace metadata only, so presentation content needs its own local store.

## Decision

- Add `@kofa/persistence`, a package that is independent of any framework. It writes through a four-method key-value `StorageAdapter` (`get`, `set`, `delete`, `keys(prefix)`). Each call only has to be atomic for a single key, which keeps the store portable to IndexedDB, OPFS, SQLite or a desktop file later.
- Each save writes a new snapshot under its own revision key, then moves a `head` pointer, then removes old revisions beyond `keepPreviousRevisions` (default 2). A crash at any step leaves at least one complete snapshot.
- Snapshots are wrapped in an envelope: format tag, envelope version, document id, schema version, revision, save time, the document as JSON text, and an FNV-1a checksum of that text. The checksum catches truncation and corruption, not tampering.
- `load` tries `head`, then older revisions newest first. It skips any snapshot that fails decoding, checksum, metadata matching or validation, and reports `recovered` and `skipped` so the UI can tell the user.
- Migrations are one step at a time (`from` N to N+1). `createMigrator` throws if the chain has gaps or duplicates. Documents are upgraded when loaded and are written in the current schema on their next save. A document from a newer app version throws `FutureSchemaError` rather than falling back to older data.
- `save` accepts `expectedRevision` and throws `RevisionConflictError` when the stored revision has moved, so a second tab can't silently overwrite the first. Saves to the same document in one store instance run in order.
- The IndexedDB adapter is a separate entry point, `@kofa/persistence/indexeddb`, so the core never touches browser globals. It uses `durability: 'strict'` transactions.
- `createPresentationStore` wires in the engine's `PresentationDocument` type, a structural validator, and an empty migration list for schema 1.

## Consequences

- Each save writes the whole document. That is fine at the current fixture size. Larger decks may need operation logs or saving only the slides that changed, behind the same API.
- Two tabs are detected, not merged. The web app decides whether to reload, fork or prompt when a conflict occurs.
- The validator checks structure only. If the engine adds a full schema validator, it should replace `isPresentationDocument`.
- When the engine bumps `schemaVersion` (for example, to embed motion tracks in slides), the same change must add a migration to `presentationMigrations` with a fixture test.
- Not yet decided: autosave timing, the recovery UI, storage quota handling, and whether the browser should be asked to keep storage permanently (`navigator.storage.persist()`). These belong to the web integration slice.

## Decisions (user, 2026-12-13)

1. **History depth:** keep the newest save plus 2 previous revisions per deck (`keepPreviousRevisions: 2`), for crash recovery. A user-facing version history is separate future work.
2. **Snapshots now, Yjs with collaboration:** whole-document snapshots stay the storage format. IDEA.MD's Yjs model is adopted when real-time collaboration starts. The switch is contained in `@kofa/persistence` behind the same store API, with a one-off import of the latest snapshot into a Yjs document.
3. **Stale tabs:** autosave pauses and asks "Load latest" or "Keep mine", as built.
