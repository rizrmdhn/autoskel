# autoskel

[![npm: web](https://img.shields.io/npm/v/@rizrmdhn/autoskel-web?label=autoskel-web)](https://www.npmjs.com/package/@rizrmdhn/autoskel-web)
[![npm: native](https://img.shields.io/npm/v/@rizrmdhn/autoskel-native?label=autoskel-native)](https://www.npmjs.com/package/@rizrmdhn/autoskel-native)
[![CI](https://github.com/rizrmdhn/autoskel/actions/workflows/ci.yml/badge.svg)](https://github.com/rizrmdhn/autoskel/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)

Cross-platform auto-skeleton generator that reads layout and responsive breakpoints directly from the native layout engine (**Browser DOM** on Web & **Yoga + Uniwind** on React Native) — without re-implementing a CSS or Tailwind parser.

- **Documentation**: [autoskel.rizrmdhn.com](https://autoskel.rizrmdhn.com/)
- **Playground**: [try every option](https://autoskel.rizrmdhn.com/playground/)
- **React Web (`@rizrmdhn/autoskel-web`)**: supports **Tailwind CSS**, **Vanilla CSS**, CSS Modules, inline styles, and **shadcn/ui** (`data-slot`, `SHADCN_THEME`, `oklch()`), plus **SSR / Next.js App Router** (`'use client'` on component modules, `@rizrmdhn/autoskel-web/styles` for zero-FOUC server styling) and **React Compiler** compatibility.
- **Vanilla JS (`@rizrmdhn/autoskel-web/vanilla`)**: `createSkeleton(element)` with `start()` and `stop()`, for plain HTML and server-rendered pages. React is not needed.
- **Vue and Svelte (`@rizrmdhn/autoskel-web/vue`, `/svelte`)**: a `v-skeleton` directive and a `skeleton` attachment.
- **React Native (`@rizrmdhn/autoskel-native`)**: supports **Uniwind** (`className` forwarded to Yoga + hook-safe `styleAdapter` wrapping `useResolveClassNames`) as well as manual **`StyleSheet.create` / inline styles**, with a single shared `Animated.Value` driver across all bones.
- **Core (`@rizrmdhn/autoskel-core`)**: card chrome detection, block-scoped inline text rect merging, rect equality diffing (`areSkeletonRectsEqual`), empty-text line synthesis, light/dark/shadcn theme presets, split `SkeletonLoadingContext` / `SkeletonContext`, `SkeletonRepeat` (repeats a `template` while loading), and `SkeletonPlaceholder`.

Full architecture details and trade-off comparisons are available in [ARCHITECTURE.md](./ARCHITECTURE.md).

## Workspace Packages

| Package | Path | Description |
| --- | --- | --- |
| `@rizrmdhn/autoskel-core` | `packages/core` | Platform-agnostic helpers, theme presets, context, and `SkeletonRepeat` |
| `@rizrmdhn/autoskel-web` | `packages/web` | `<AutoSkeleton>` using DOM scanning, `ResizeObserver`, shadcn/ui `data-slot`, and CSS shimmer/pulse |
| `@rizrmdhn/autoskel-native` | `packages/native` | `createNativeAutoSkeleton`, Uniwind adapter, `MeasuredTextBone` (`onLayout`), and `Skel.*` primitives |
| `docs` | `apps/docs` | Documentation site, built with Fumadocs |
| `playground` | `apps/playground` | The playground: interactive Vite demo with Tailwind CSS v4, shadcn/ui, Vanilla CSS and Vanilla JS (container queries + live width slider) |
| `native-demo` | `apps/native-demo` | Expo demo with plain `StyleSheet`, Uniwind and `Skel.*` components |

## Install

```bash
pnpm add @rizrmdhn/autoskel-web
# or for React Native
pnpm add @rizrmdhn/autoskel-native
```

`@rizrmdhn/autoskel-core` is installed automatically, and both packages re-export everything in it.

## Quick Examples

### React Web (Tailwind / Vanilla CSS / shadcn/ui / Next.js App Router)

```tsx
import { AutoSkeleton, SkeletonRepeat } from '@rizrmdhn/autoskel-web';

// Sample data of a realistic length, so the skeleton gets the right size
const placeholderItem = { id: 'placeholder', title: 'Product name', price: '$000' };

export function Dashboard({ isLoading, items }: Props) {
  return (
    <AutoSkeleton loading={isLoading}>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <SkeletonRepeat count={3} template={<ProductCard item={placeholderItem} />}>
          {items.map((item) => <ProductCard key={item.id} item={item} />)}
        </SkeletonRepeat>
      </div>
    </AutoSkeleton>
  );
}
```

Only `loading` is required. With shadcn/ui, [add the ready-made component](https://autoskel.rizrmdhn.com/docs/guides/shadcn-ui/) to use your own color tokens and `Skeleton`.

For Next.js App Router or TanStack Start SSR with zero flash before hydration, embed `SKELETON_CSS` in a root layout / `head()` using the server-safe `./styles` subpath:

```tsx
import { SKELETON_CSS, STYLE_ATTR } from '@rizrmdhn/autoskel-web/styles';

<style {...{ [STYLE_ATTR]: 'true' }} dangerouslySetInnerHTML={{ __html: SKELETON_CSS }} />
```

### Vanilla JS (no React)

```js
import { createSkeleton } from '@rizrmdhn/autoskel-web/vanilla';

const profile = document.querySelector('#profile'); // Contains sample content
const skeleton = createSkeleton(profile);

skeleton.start();
renderProfile(profile, await fetchProfile());
skeleton.stop();
```

See [Vanilla JS](https://autoskel.rizrmdhn.com/docs/api/create-skeleton/) for the options.

In Vue and Svelte, use `v-skeleton` or `{@attach skeleton()}` instead. See [Vue and Svelte](https://autoskel.rizrmdhn.com/docs/guides/vue-and-svelte/).

### React Native (Uniwind & Manual StyleSheet)

```tsx
import { useResolveClassNames } from 'uniwind';
import { AutoSkeleton, Skel, createUniwindAdapter } from '@rizrmdhn/autoskel-native/react-native';

// Call at module scope — wraps `useResolveClassNames` inside a hook-safe React component
const uniwind = createUniwindAdapter(useResolveClassNames);

export function FeedScreen({ isLoading }: { isLoading: boolean }) {
  return (
    <AutoSkeleton loading={isLoading} styleAdapter={uniwind}>
      <Skel.View className="flex-col md:flex-row gap-4 p-4 rounded-2xl bg-white">
        <Skel.Image className="w-16 h-16 rounded-full" />
        <Skel.Text skeletonLines={2} className="text-base font-semibold">
          Product Title
        </Skel.Text>
      </Skel.View>
    </AutoSkeleton>
  );
}
```

## AI Coding Agents

A short guide for agents, with the rules and common mistakes, is at [llms.txt](https://autoskel.rizrmdhn.com/llms.txt). It is also available as a skill:

```bash
pnpm dlx skills add rizrmdhn/autoskel
```

## Documentation

- [Documentation site](https://autoskel.rizrmdhn.com/docs/): installation, guides and API
- [`@rizrmdhn/autoskel-web`](./packages/web/README.md): React on the web and vanilla JS
- [`@rizrmdhn/autoskel-native`](./packages/native/README.md): React Native and Expo
- [`@rizrmdhn/autoskel-core`](./packages/core/README.md): theme presets and shared helpers
- [Architecture](./ARCHITECTURE.md): how scanning and measuring work, and the trade-offs
- [Contributing](./CONTRIBUTING.md): setup, checks and commit messages
- [Releasing](./docs/RELEASING.md): versioning, npm publishing and the site

## Development

```bash
pnpm install
pnpm dev:docs       # Build the packages and start the docs
pnpm dev:playground # Run the playground
pnpm dev:native     # Build the packages and start the Expo demo
pnpm build          # Build @rizrmdhn/autoskel-core, @rizrmdhn/autoskel-web, @rizrmdhn/autoskel-native, the playground and the docs
pnpm typecheck      # Typecheck the workspace (run after build)
pnpm test           # Run unit, SSR/streaming SSR, integration & React Compiler tests
pnpm test:compiler  # Run real babel-plugin-react-compiler static verification
pnpm verify:pack    # Run publint & arethetypeswrong across publishable packages
```

Bug reports and pull requests are welcome. Start with [CONTRIBUTING.md](./CONTRIBUTING.md).

## Releasing

All three packages share one version. From a clean `main`:

```bash
pnpm release minor --dry-run   # Print the plan, change nothing
pnpm release minor             # Bump, commit, tag and push; CI publishes to npm
```

See [docs/RELEASING.md](./docs/RELEASING.md) for prereleases and what to do when a release fails.

## License

[MIT](./LICENSE) © Noor Rizki Ramadhan
