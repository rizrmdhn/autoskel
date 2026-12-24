# Contributing to autoskel

Bug reports, ideas and pull requests are welcome. For anything larger than a small fix, please [open an issue](https://github.com/rizrmdhn/autoskel/issues/new/choose) first so we can agree on the approach before you spend time on it.

## Setup

You need Node.js 22 or newer and [pnpm](https://pnpm.io/installation). The pnpm version is pinned in `package.json`.

```bash
git clone https://github.com/<your-username>/autoskel.git   # Your fork
cd autoskel
pnpm install
pnpm build
```

Then start the playground, which reads the package sources directly, so edits to `core` and `web` show up immediately:

```bash
pnpm dev:playground
```

To edit the docs, run `pnpm dev:docs`. Its Playground link needs `pnpm dev:playground` running as well.

For `native`, start the Expo demo and open it in Expo Go or a simulator:

```bash
pnpm dev:native
```

It uses the built packages. After editing `core` or `native`, run `pnpm build:packages` and the app reloads.

## Where things live

| Path | Contents |
| --- | --- |
| `packages/core` | Shared logic without any DOM or React Native code: themes, context, geometry helpers |
| `packages/web` | DOM scanner and `<AutoSkeleton>` for React on the web |
| `packages/native` | Tree transform, `Skel.*` primitives and the Uniwind adapter for React Native |
| `apps/docs` | The [docs](https://autoskel.rizrmdhn.com/). Pages are in `content/docs`, live examples in `src/examples` |
| `apps/playground` | The [playground](https://autoskel.rizrmdhn.com/playground/) |
| `apps/native-demo` | Expo demo app, see its [README](./apps/native-demo/README.md) |
| `tests` | Tests that span packages, such as React Compiler checks |

[ARCHITECTURE.md](./ARCHITECTURE.md) explains how scanning and measuring work, and why.

## Making a change

1. Create a branch from `main`.
2. Make the change and add a test for it. For a bug fix, the test should fail without the fix.
3. Update `apps/docs/content/docs` if you change a prop, hint or export. If users will notice the change, add a line under **Unreleased** in `changelog.mdx` there.
4. Run the same checks as CI:

   ```bash
   pnpm build         # Run first: typecheck reads the built types
   pnpm typecheck
   pnpm test
   pnpm verify:pack   # Checks exports and types of the published packages
   pnpm build:native-web && pnpm test:native-web   # Presses every button of the native demo in Chrome
   ```

5. Open a pull request against `main`.

A few constraints keep the packages working everywhere:

- **Server rendering.** Do not touch `window` or `document` during render or at import time. Files using hooks or context need `'use client'`; `packages/web/src/styles.ts` must stay free of it.
- **React Compiler.** Follow the Rules of React, and do not read or write refs during render. `pnpm test:compiler` checks that the listed components still compile, so update its list when you rename one.
- **Platform boundaries.** `core` must not import from `react-dom` or `react-native`.
- **Relative imports** need the `.js` extension, because the packages ship as ES modules.

## Commit messages

Use [Conventional Commits](https://www.conventionalcommits.org/) for commits and the pull request title. Release notes are generated from them.

```text
feat(web): add wave animation
fix(native): keep image aspect ratio
docs: explain container queries
```

Mark breaking changes with `!`, for example `feat(core)!: rename SkeletonRect.role`.

Please leave the `version` fields alone. The maintainer sets them when [releasing](./docs/RELEASING.md).

## License

Contributions are licensed under the project's [MIT License](./LICENSE).
