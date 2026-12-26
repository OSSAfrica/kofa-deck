# ADR 0030: Accounts and opt-in cloud decks

## Status

Accepted. Accounts and cloud decks are implemented.

## Context

Kofa keeps every presentation in the browser (ADR 0004). People also want their work
on more than one device, which needs an account and server storage. Kofa must stay
fully usable, offline and self-hosted, without either.

## Decision

- **Accounts are optional.** Nothing requires signing in, and signing in uploads
  nothing. A deployment without a database shows no account controls.
- **Better Auth on Cloudflare D1, through Drizzle.** Account data stays in the
  deployment's own database. The code lives in `apps/web/src/lib/auth`; the engine and
  persistence packages know nothing about it.
- **Methods:** Google, GitHub, Microsoft, an emailed code, and email with a password.
  Each appears only when it is configured. Emails carry a code instead of a link, so
  signing in finishes in the browser where it started and mail scanners can't use it up.
- **Joining methods.** Two methods with the same address become one account only when
  that address is verified on both sides. No provider is trusted blindly.
- **Protection.** Codes are stored hashed, last 10 minutes and allow three tries.
  Attempts are limited per visitor address, in the database so that all Worker
  instances share the count. Codes are also limited to 5 an hour per address and 5,000 a
  day for the site, to protect inboxes and the email bill. Password accounts must confirm their address first.
- **Pages stay the same for everyone.** The session is read in the browser after a page
  loads, through `/api/`, which the service worker never caches. Cached pages (ADR 0006)
  therefore never contain one person's account.
- **Secrets are declared per deployment.** `cloudflare.config.ts` declares only the
  secrets for the providers named in `KOFA_SIGN_IN_PROVIDERS`.

## Consequences

- Email needs a domain set up for Cloudflare Email Service. The Workers Free plan sends
  only to addresses verified in the Cloudflare account, so public email sign-in needs
  Workers Paid (checked 2026-12-25). Leave `KOFA_EMAIL_FROM` empty to offer only the
  three providers.
- Each deployment registers its own Google, GitHub and Microsoft apps.
- Schema changes need a migration in `apps/web/drizzle/`, applied before deploying.
- Deleting an account asks for a recent sign-in and leaves decks on the device.

## Cloud decks

- **Chosen by the person.** "Save to account" in a deck's menu starts it for that deck.
  Everything else stays on the device.
- **Saving everything** is a setting, off at first, for one device or for the account.
  For one device it lives in that browser; for the account it is `user.save_all`, so any
  device they sign in on starts saving too. Turning it off stops new decks from being
  added and leaves saved ones in the account. Untouched samples are left out. A deck
  removed from the account stays out: each device that had it linked notices it is gone
  and remembers, until someone saves it again by hand.
- **The device copy is the one being edited.** Saves go to the browser first (ADR 0004),
  then to the account about five seconds after the last one. Offline work is unaffected.
- **Storage.** D1 holds the owner, title, revision and list of images. R2 holds the
  document and its images, all under `accounts/<user>/`, and checks each image against
  its content hash (ADR 0014). Images are stored once per account and never shared
  between accounts, so an image id reveals nothing about anyone else's files.
- **Saving names the revision it replaces.** The document is written under a new key and
  becomes current in one conditional update, so two devices can't both win.
- **Conflicts keep both.** The account's version keeps the deck; this device's version
  becomes a separate copy, "(from this device)", which is not in the account.
- **Updates arrive on Home and when a deck opens,** never while it is being edited.
  Opening waits at most three seconds for them.
- **Removing.** "Remove from account" deletes the account's copy and leaves every
  device's. Deleting a deck on a device leaves the account's copy. Deleting the account
  deletes its files first; if that fails, the account stays so it can be tried again.
- **Limits per account:** 100 MB, 100 decks, 4 MB per document, 20 MB per image. Images no
  deck uses are kept for an hour, then removed the next time the account is used.
- **Limit for the whole site:** 9 GB unless `KOFA_STORAGE_LIMIT_GB` says otherwise, because
  R2 bills beyond 10 GB. At the limit, saves that add data are refused and decks keep
  saving on the device. Database triggers keep the running total, so a save reads one row.
- **Requests name their account.** A tab left open across a change of account is refused
  instead of mixing two people's decks.

Sharing by link and real-time collaboration are separate, later work.
