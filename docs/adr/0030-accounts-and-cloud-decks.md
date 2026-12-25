# ADR 0030: Accounts and opt-in cloud decks

## Status

Accepted. Accounts are implemented; cloud decks (last section) are the next slice.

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
  instances share the count. Password accounts must confirm their address first.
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

## Next: cloud decks

- A person turns on cloud saving for each presentation; the default is this device only.
- D1 holds the owner, title and revision; R2 holds the document snapshot and its images,
  which are already named by content hash (ADR 0014).
- Saving sends the expected revision, as local saving does. A conflict keeps both
  versions instead of overwriting one.
- Images are readable only by someone who can read a presentation that uses them.
- Real-time collaboration stays separate, later work.
