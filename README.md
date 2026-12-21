# autoskel

Cross-platform auto-skeleton generator that reads layout and responsive breakpoints directly from the native layout engine (**Browser DOM** on Web & **Yoga + Uniwind** on React Native) — without re-implementing a CSS or Tailwind parser.

- **React Web (`@autoskel/web`)**: supports **Tailwind CSS**, **Vanilla CSS**, CSS Modules, inline styles, and **shadcn/ui** (`data-slot`, `SHADCN_THEME`, `oklch()`), plus **SSR / Next.js App Router** (`'use client'` on component modules, `SKELETON_CSS` for zero-FOUC server styling) and **React Compiler** compatibility.
- **React Native (`@autoskel/native`)**: supports **Uniwind** (`className` forwarded to Yoga + hook-safe `styleAdapter` wrapping `useResolveClassNames`) as well as manual **`StyleSheet.create` / inline styles**, with a single shared `Animated.Value` driver across all bones.
- **Core (`@autoskel/core`)**: card chrome detection, block-scoped inline text rect merging, rect equality diffing (`areSkeletonRectsEqual`), empty-text line synthesis, light/dark/shadcn theme presets, split `SkeletonLoadingContext` / `SkeletonContext`, `SkeletonRepeat` (with lazy `fallback`), and `SkeletonPlaceholder`.

Full architecture details and trade-off comparisons are available in [ARCHITECTURE.md](./ARCHITECTURE.md).

## Workspace Packages

| Package | Path | Description |
| --- | --- | --- |
| `@autoskel/core` | `packages/core` | Platform-agnostic helpers, theme presets, context, and `SkeletonRepeat` |
| `@autoskel/web` | `packages/web` | `<AutoSkeleton>` using DOM scanning, `ResizeObserver`, shadcn/ui `data-slot`, and CSS shimmer/pulse |
| `@autoskel/native` | `packages/native` | `createNativeAutoSkeleton`, Uniwind adapter, `MeasuredTextBone` (`onLayout`), and `Skel.*` primitives |
| `web-demo` | `apps/web-demo` | Interactive Vite + Tailwind CSS v4 + Pure Vanilla CSS demo (container queries + live width slider) |

## Quick Examples

### React Web (Tailwind / Vanilla CSS / shadcn/ui / Next.js App Router)

```tsx
import { AutoSkeleton, SHADCN_THEME, SkeletonRepeat } from '@autoskel/web';

export function Dashboard({ isLoading, items }: Props) {
  return (
    <AutoSkeleton loading={isLoading} theme={SHADCN_THEME} animation="shimmer">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <SkeletonRepeat
          count={3}
          fallback={() => items.map((item) => <ProductCard key={item.id} item={item} />)}
        >
          {() => <ProductCard item={placeholderItem} />}
        </SkeletonRepeat>
      </div>
    </AutoSkeleton>
  );
}
```

For Next.js App Router or TanStack Start SSR with zero flash before hydration, you can optionally embed `SKELETON_CSS` in a root layout / `head()` — component modules include `'use client'` while pure constants like `SKELETON_CSS`, `STYLE_ATTR`, and `SHADCN_THEME` remain Server-Component-safe:

```tsx
import { SKELETON_CSS, STYLE_ATTR } from '@autoskel/web';

<style {...{ [STYLE_ATTR]: 'true' }} dangerouslySetInnerHTML={{ __html: SKELETON_CSS }} />
```

### React Native (Uniwind & Manual StyleSheet)

```tsx
import { useResolveClassNames } from 'uniwind';
import { AutoSkeleton, Skel, createUniwindAdapter } from '@autoskel/native/react-native';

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

## Development

```bash
pnpm install
pnpm dev:web     # Run the interactive web demo
pnpm build       # Build @autoskel/core, @autoskel/web, @autoskel/native, and apps/web-demo
pnpm typecheck   # Typecheck the workspace (run after build)
pnpm test        # Run unit, SSR/streaming SSR, integration & React Compiler tests
pnpm test:compiler # Run real babel-plugin-react-compiler static verification
```
