# Releasing

This guide is for maintainers. To contribute a change, see [CONTRIBUTING.md](../CONTRIBUTING.md).

`@rizrmdhn/autoskel-core`, `-web` and `-native` always share **one version**. `web` and `native` depend on the exact version of `core`, so releasing them together means a `core` change can never be left behind.

Before a stable release, rename **Unreleased** in the [changelog](../apps/docs/content/docs/changelog.mdx) to the new version, add the date and commit it. The version shown on the site comes from `packages/web/package.json`.

One command starts a release:

```bash
pnpm release minor --dry-run   # Print the plan, change nothing
pnpm release minor             # Bump, commit, tag and push
```

1. `pnpm release` bumps the three `package.json` files, commits `build: release vX.Y.Z`, creates the tag `vX.Y.Z`, and pushes both.
2. The tag starts [`release.yml`](../.github/workflows/release.yml), which builds, typechecks, tests and verifies the packages, then publishes them to npm.
3. Once npm succeeds, the workflow creates a GitHub Release with notes generated from the commit messages.

npm processes new versions after accepting them, so a version can take around 5 minutes to appear after the workflow succeeds. The packages may appear at different times.

## Choosing the version

| Command | Example |
| --- | --- |
| `pnpm release patch` | `0.1.0` → `0.1.1` |
| `pnpm release minor` | `0.1.0` → `0.2.0` |
| `pnpm release major` | `0.1.0` → `1.0.0` |
| `pnpm release minor beta` | `0.1.0` → `0.2.0-beta.1` |
| `pnpm release beta` | `0.2.0-beta.1` → `0.2.0-beta.2` |
| `pnpm release rc` | `0.2.0-beta.2` → `0.2.0-rc.1` |
| `pnpm release stable` | `0.2.0-rc.1` → `0.2.0` |
| `pnpm release 1.0.0` | Explicit version |

Prereleases are published under their own npm dist-tag (`alpha`, `beta` or `rc`), for example `pnpm add @rizrmdhn/autoskel-web@beta`.

The command stops if the working tree is dirty, the branch is not `main` (override with `--any-branch`) or is behind `origin`, the tag already exists, the version would go backwards, or a stable version has no heading in the changelog. Prereleases do not need one, so keep their changes under **Unreleased**.

## Commit messages

Release notes come from [Conventional Commits](https://www.conventionalcommits.org/). Commits without a recognised format are left out.

```text
feat(web): add wave animation
fix(native): keep image aspect ratio
feat(core)!: rename SkeletonRect.role
```

## Publishing

Packages are published from CI without a stored npm token, and only maintainers can start a release.

When adding a package, list it in `PACKAGES` in [`scripts/workspace.mjs`](../scripts/workspace.mjs) after the packages it depends on, give it the same `version` as the others, and add it to the `build:packages`, `typecheck` and `clean` scripts in `package.json`. A maintainer has to publish its first version by hand.

## Site

[`pages.yml`](../.github/workflows/pages.yml) deploys `apps/docs`, with `apps/playground` under `playground/`, on every push to `main`, except pushes that only change `.md` files. Docs pages are `.mdx`, so they do deploy.

The shadcn registry (`r/*.json`) and `llms.txt` are built by `apps/playground` and moved to the site root. Keep those URLs: people install from them.

## When something fails

- **The workflow failed before or during publishing.** If the code is not the cause, choose **Re-run failed jobs**. Packages already on npm are skipped.
- **The code itself is broken.** Fix it on `main` and release a new `patch`. npm never accepts the same version twice, so do not move the tag once any package has been published.
- **`pnpm release` failed while pushing.** The commit and tag exist locally. Run the push again: `git push --atomic origin main vX.Y.Z`.
