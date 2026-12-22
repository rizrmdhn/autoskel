# Releasing

`@rizrmdhn/autoskel-core`, `-web` and `-native` always share **one version**. `web` and `native` depend on the exact version of `core`, so releasing them together means a `core` change can never be left behind.

One command starts a release:

```bash
pnpm release minor --dry-run   # Print the plan, change nothing
pnpm release minor             # Bump, commit, tag and push
```

1. `pnpm release` bumps the three `package.json` files, commits `build: release vX.Y.Z`, creates the tag `vX.Y.Z`, and pushes both.
2. The tag starts [`release.yml`](../.github/workflows/release.yml), which builds, typechecks, tests and verifies the packages, then publishes them to npm.
3. Once npm succeeds, the workflow creates a GitHub Release with notes generated from the commit messages.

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

The command stops if the working tree is dirty, the branch is not `main` (override with `--any-branch`) or is behind `origin`, the tag already exists, or the version would go backwards.

## Commit messages

Release notes come from [Conventional Commits](https://www.conventionalcommits.org/). Commits without a recognised format are left out.

```text
feat(web): add wave animation
fix(native): keep image aspect ratio
feat(core)!: rename SkeletonRect.role
```

## First release

Trusted Publishing is configured on a package's settings page, so the packages have to exist on npm first. Publish the first version from your machine, signed in to npm as `rizrmdhn` with 2FA enabled:

```bash
npm login
pnpm release minor --no-push         # 0.0.0 -> 0.1.0, commit and tag locally
pnpm run publish:packages --dry-run  # Optional: check what will be uploaded
pnpm run publish:packages            # Publish, confirming with 2FA
git push --atomic origin main v0.1.0
```

Publish **before** pushing the tag. The workflow then finds the versions already on npm, skips them, and only creates the GitHub Release.

## Trusted Publishing

Releases from CI authenticate with [npm Trusted Publishing](https://docs.npmjs.com/trusted-publishers), so there is no `NPM_TOKEN` secret. Set it up for all three packages from PowerShell, confirming with 2FA:

```powershell
foreach ($p in 'core','web','native') {
  npm trust github "@rizrmdhn/autoskel-$p" --repo rizrmdhn/autoskel --file release.yml --env npm --allow-publish --yes
}
```

Check the result with `npm trust list @rizrmdhn/autoskel-core`. The same settings are available on npmjs.com under each package's **Settings → Trusted Publisher → GitHub Actions**:

| Field | Value |
| --- | --- |
| Organization or user | `rizrmdhn` |
| Repository | `autoskel` |
| Workflow filename | `release.yml` |
| Environment name | `npm` |
| Allowed actions | Allow `npm publish` |

Do this right before the second release: npm drops a new configuration that has no successful publish within 2 days. After that release works, set **Publishing access** to **Require two-factor authentication and disallow tokens**.

### Who can release

Three repository settings keep publishing limited to release tags:

- The **`npm` environment** only accepts `v*` tags. npm trusts only jobs running in it.
- The **Protect release tags** ruleset limits who can create, move or delete `v*` tags.
- The **Protect main** ruleset blocks force pushes to `main` and its deletion.

## Demo site

[`pages.yml`](../.github/workflows/pages.yml) deploys `apps/web-demo` on every push to `main`. It needs **Settings → Pages → Source: GitHub Actions** in the repository.

## When something fails

- **The workflow failed before or during publishing.** Fix the cause outside the code (npm settings, network) and choose **Re-run failed jobs**. Packages already on npm are skipped.
- **The code itself is broken.** Fix it on `main` and release a new `patch`. npm never accepts the same version twice, so do not move the tag once any package has been published.
- **`pnpm release` failed while pushing.** The commit and tag exist locally. Run the push again: `git push --atomic origin main vX.Y.Z`.
