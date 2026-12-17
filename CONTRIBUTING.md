# Contributing to Kofa Deck

Thanks for helping improve Kofa Deck. Bug reports and feature ideas can be opened with the [issue forms](https://github.com/OSSAfrica/kofa-deck/issues/new/choose). Search existing issues first. Report security vulnerabilities privately through [GitHub Security Advisories](https://github.com/OSSAfrica/kofa-deck/security/advisories/new).

## Make changes on a branch

All changes to `main` must come through a pull request from a separate branch. Create your branch from an up-to-date `main`:

```sh
git switch main
git pull --ff-only
git switch -c feat/short-description
```

Use a focused branch and pull request. Link the related issue when there is one, explain the user impact, and list the checks you ran.

## Development and formatting

Install the workspace dependencies and start the web app:

```sh
pnpm install
pnpm dev
```

Format your changes locally before opening a pull request. Formatting is checked in CI; CI does not rewrite files for you.

```sh
pnpm format
pnpm format:check
```

Run the relevant type checks and tests for behavior changes. The pull request checks also run the workspace test suite and CodeQL analysis.

## Code and file organization

- Follow the existing TypeScript patterns and keep filenames lowercase and kebab-case. Put new code alongside the feature or layer it belongs to instead of creating broad catch-all files.
- Keep presentation document rules and operations in `packages/engine`. Keep storage adapters, serialization, and document migrations in `packages/persistence`. Put browser, routing, and user interface integration in `apps/web`.
- Keep the engine and persistence packages independent of UI frameworks, databases, browser APIs, and host APIs. UI state belongs in Zustand; presentation content belongs in the versioned document model, not a second Zustand copy.
- Reuse existing workspace packages and patterns. Add a dependency only when a real feature needs it. Use the established UI components and tokens for standard controls, Kofa project tokens for visual identity, and Reicon React for interface icons.
- Add or update focused tests when behavior changes, and update related documentation or schemas when their behavior or shape changes.

## Sign off and sign commits

Each commit you author must have both a Developer Certificate of Origin sign-off and a cryptographic signature. These are separate checks. Read the [DCO](https://developercertificate.org/) before signing off; the trailer confirms that you have the right to submit the contribution under the project's license.

```sh
git commit -S -s -m "feat: describe the change"
```

`-s` adds `Signed-off-by: Name <email>` to the commit message. It must match your own author identity; do not add a sign-off on someone else's behalf. `-S` signs the commit. Configure a signing key GitHub recognizes and use an email associated with your verified GitHub account. GitHub-created commits are signed by GitHub and do not need local `-S` signing.

For GPG, add your public key to GitHub and configure your checkout:

```sh
git config --local gpg.format openpgp
git config --local user.signingkey YOUR_GPG_KEY_ID
git config --local commit.gpgsign true
```

GitHub also supports verified SSH signing. Follow [GitHub's signing guide](https://docs.github.com/en/authentication/managing-commit-signature-verification/signing-commits) to set up either method. Check your commits before opening a PR:

```sh
git log --show-signature origin/main..HEAD
git log --format='%h %an <%ae>%n%B' origin/main..HEAD
```

## Reviews and checks

Pull requests require one approving review from another contributor, plus passing required checks. Keep the PR up to date with review feedback. A repository administrator may use the ruleset bypass for an exceptional case; routine changes should follow the same review process.

Run checks relevant to your change before requesting review. CI runs formatting, type checks, tests, and CodeQL analysis. Do not include credentials, private decks, or other sensitive data in issues, commits, or logs.
