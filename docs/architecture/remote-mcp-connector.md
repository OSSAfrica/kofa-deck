# Remote MCP connector plan

**Status:** Proposed. Nothing here is built.
**Goal:** Someone with no technical setup can add Kofa to ChatGPT or Claude and ask it to make or edit a presentation.
**Related:** [WebMCP plan](webmcp-bring-your-own-agent.md), which covers agents working in an open Kofa tab.

## Why a second route

WebMCP tools exist only while a deck is open in a browser the agent controls. ChatGPT and Claude chats can't see them. A remote MCP server is a public URL that both products can call, with no Kofa tab open.

The obstacle is storage. Decks live in the browser's IndexedDB (ADR 0004), so a server can't read them. Kofa does not store presentations on a server, and that stays true unless cloud storage is decided separately. The plan therefore starts with creating new decks without storing them. Editing existing decks waits for that decision.

## Phase 1: create a deck and return a link

1. The user adds Kofa's `/mcp` URL as a connector. There is no sign-in.
2. They ask for a presentation. The agent calls `create_presentation` with a structured outline.
3. The server builds and validates a `PresentationDocument`, compresses it, and returns a link with the deck in the URL fragment: `/import#deck=<compressed>`. It stores nothing.
4. The link opens a preview in Kofa, which reads the fragment in the browser. The user chooses **Save to this device**, and the deck becomes an ordinary local deck.

Browsers never send the URL fragment to the server, so Kofa's hosting doesn't receive the deck when the link opens. The `/mcp` request does contain the outline, and so does the chat, which is held by the agent's provider. The server must not log request bodies.

| Tool                  | Purpose                                            | Hint                                                          |
| --------------------- | -------------------------------------------------- | ------------------------------------------------------------- |
| `list_styles`         | Style names and short descriptions                 | Read-only                                                     |
| `create_presentation` | Title, style, and slides chosen from fixed layouts | Read-only on Kofa's side: computes a link and changes nothing |

The agent picks layouts and supplies text, lists, tables and chart data. Kofa decides positions, fonts and colors. Raw document JSON, HTML and remote image URLs are not accepted, so links contain only text and settings.

Limits:

- Link length decides deck size. Measure how long a link each product keeps intact before choosing a slide limit. If links get cut off, use a shorter form: an outline in the fragment that Kofa expands when opened.
- The import page validates the decoded document with the engine before showing it, and treats it as untrusted. Anyone can make such a link.
- Opening a link never saves anything until the user confirms.
- Rate limits per client protect the server, which does only computation.

**Exit:** a tester who has never used Kofa adds the connector in both products and saves a generated deck without help. If few people use it, stop here.

## Phase 2: accounts and opt-in cloud decks (needs a cloud storage decision first)

Not planned until Kofa decides to store presentations on a server. That decision needs its own ADR.

- Add sign-in. Local use continues to need no account.
- Each deck stays local until its owner chooses **Make available to AI agents**. That screen says the deck will be stored on Kofa's server and that agents may send its content to their provider.
- Turning it off deletes the server copy and keeps the local one.
- Reuse the snapshot format and `expectedRevision` check from `@kofa/persistence`, so a stale agent edit fails instead of overwriting newer work. Real-time merging waits for the Yjs work in ADR 0004.

## Phase 3: edit existing decks

- Add OAuth with separate read and edit permissions. Users can review and revoke access in Kofa's settings.
- Tools: `list_presentations`, `get_presentation_summary`, `get_slide`, `add_slide`, `add_element`, `set_text_content`, `set_element_bounds`, `set_slide_transition`.
- Each edit creates a restorable version. The server has no editor undo history, and the current two previous revisions are too few for a long agent session.
- Leave out deletion at first. Add it only with recovery in place.

## Phase 4: directories

Submit to the ChatGPT and Claude directories so users can find Kofa by name instead of pasting a URL.

## Architecture

```text
ChatGPT / Claude ── HTTPS ──> /mcp (authentication, limits, schemas)
                                    │
WebMCP tools in the open tab ──> shared deck commands (@kofa/engine)
                                    │
                    local: editor history and autosave
                    remote: revisioned server storage
```

- **Shared commands come first.** Today's agent edits are callbacks inside `workspace-editor.tsx`. Move validation and document changes into pure functions in `@kofa/engine`, then have both routes call them.
- **Hosting:** the Cloudflare Worker that serves Kofa can also serve `/mcp`. Phase 1 needs no database or object storage. If phase 2 is approved, use object storage for deck snapshots and a SQL database through Drizzle for metadata only.
- **Offline worker:** `sw.js` must never cache `/mcp` or `/.well-known/`. `/import` must work offline, because the deck is in the link.
- **Self-hosting:** the connector is optional. Kofa must build and run without it.

## Platform requirements

Checked on 2026-12-17. Recheck before building.

|                                | ChatGPT                                                               | Claude                                            |
| ------------------------------ | --------------------------------------------------------------------- | ------------------------------------------------- |
| Transport                      | Public HTTPS, streamable HTTP                                         | Public HTTPS on port 443, streamable HTTP         |
| No sign-in (phase 1)           | Appears supported per tool; confirm with a prototype                  | Supported                                         |
| OAuth                          | 2.1, PKCE S256, protected resource metadata                           | 2.0, PKCE S256, protected resource metadata       |
| Client registration            | Client ID metadata documents preferred; dynamic registration accepted | Both accepted                                     |
| Who can add a custom connector | Not confirmed; depends on account and workspace policy                | All plans; Free allows one. Owners add it on Team |
| Directory                      | Verified identity, public domain, test login without MFA              | Pro plan or higher to submit                      |

Sources: [ChatGPT connection](https://developers.openai.com/apps-sdk/deploy/connect-chatgpt), [ChatGPT authentication](https://developers.openai.com/apps-sdk/build/auth), [ChatGPT review](https://developers.openai.com/plugins/deploy/app-review), [Claude connectors](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp), [Claude authentication](https://claude.com/docs/connectors/building/authentication.md), [Claude directory](https://claude.com/docs/directory/publish.md), [MCP authorization](https://modelcontextprotocol.io/specification/latest/basic/authorization).

## Security

- Check deck ownership on every call. Never trust an ID because an agent supplied it.
- Treat deck text as untrusted: it can contain instructions aimed at the agent. Return it as data, and keep it out of tool descriptions.
- Store tokens hashed, keep them short-lived, and never put them in URLs.
- Log tool names, timings and error codes, not slide content.
- Validate every document with the engine before storing it and again before opening it.

## Decisions needed

1. **Access without sign-in:** may anyone use phase 1? Recommended: yes, with strict limits.
2. **Operator:** who pays for, monitors and handles abuse reports for the hosted `/mcp` service?
3. **Cloud storage:** decided on 2026-12-17 that Kofa won't store presentations on a server for now. Phases 2 and 3 wait for a new decision and ADR, which must also choose a sign-in provider.

## First pull requests

1. Move the current agent edits into tested `@kofa/engine` commands, with no visible change.
2. Add slide layouts and an outline-to-document builder, with tests.
3. Add the `/import` preview, which decodes the link and offers **Save to this device**.
4. Add `/mcp` with the two phase 1 tools, then test it in both products.
