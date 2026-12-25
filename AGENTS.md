# Instructions for agents

For agents working on this repo. Setup, checks and code constraints are in [CONTRIBUTING.md](./CONTRIBUTING.md), and the design is in [ARCHITECTURE.md](./ARCHITECTURE.md). To use autoskel in an app, read [skills/autoskel/SKILL.md](./skills/autoskel/SKILL.md) instead.

## When users will notice a change

Update these in the same pull request:

1. The affected pages in `apps/docs/content/docs`.
2. `skills/autoskel/SKILL.md`, if a prop, hint or export it mentions changed.
3. `apps/docs/content/docs/changelog.mdx`: add a line under `## Unreleased`, and create that section at the top if it is missing. Say what changed for users, start with **Web:** or **React Native:** if only one is affected, and link to the docs page. Start breaking changes with **Breaking:** and say how to migrate.

Leave refactors, CI, playground and docs-only changes out of the changelog.

## When reading CI results

- A pull request is ready when `packages`, `site` and `native-web` pass, and also `android` and `ios` when the Native workflow ran.
- On 2026-12-25, `ios` failed once at the first tap on "Loading": the app received the tap, but the screen did not change. The simulator was very slow, and the same app passed on a rerun, so the cause is still unknown. If it fails there again, find the cause or make `apps/native-demo/e2e/device.yaml` tolerate it, instead of only running it again.

## When preparing a release

Only release when a maintainer asks for it. Pushing the tag publishes to npm, and a version cannot be published twice.

1. Run `git log --no-merges vX.Y.Z..HEAD` from the last tag, and compare it with `## Unreleased` and the docs. Add what is missing.
2. For a stable version, rename `## Unreleased` to `## X.Y.Z [#vX-Y-Z]`, with the release date below it, and remove the "not on npm yet" line. `pnpm release` stops without this heading. For a prerelease, keep `## Unreleased` and skip the next step unless you changed something.
3. Build the docs, then commit as `docs: add changelog for vX.Y.Z` and get it on `main`.
4. Run `gh workflow run native.yml --ref main` and wait until `android` and `ios` pass. Leave `reuse_ios_app` off, so the iOS app is built from nothing instead of taken from the cache.
5. Follow [docs/RELEASING.md](./docs/RELEASING.md). `pnpm release` sets the versions, and the version on the site follows them, so do not edit either by hand.
