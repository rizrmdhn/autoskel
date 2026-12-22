# @rizrmdhn/autoskel-web

DOM-scanned, layout-preserving auto-skeleton generator for React Web. Reads real layout and responsive breakpoints directly from the browser (`getBoundingClientRect`, `getComputedStyle`, `Range.getClientRects`) with zero CSS or Tailwind parser.

Supports **Tailwind CSS**, **Vanilla CSS**, CSS Modules, inline styles, **shadcn/ui** (`data-slot`, `SHADCN_THEME`, `oklch()`), **SSR / Next.js App Router / Streaming SSR**, and **React Compiler**.

- **Live demo**: https://rizrmdhn.github.io/autoskel/
- **Repository**: https://github.com/rizrmdhn/autoskel

## Install

```bash
pnpm add @rizrmdhn/autoskel-web
# or
npm install @rizrmdhn/autoskel-web
```

## Quick Start

```tsx
import { AutoSkeleton, SHADCN_THEME, SkeletonRepeat } from '@rizrmdhn/autoskel-web';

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

## SSR / Next.js App Router / TanStack Start

Component modules carry `'use client'`, while style constants are pure and server-safe via the `@rizrmdhn/autoskel-web/styles` subpath (zero flash before hydration, idempotent client style injection):

```tsx
import { SKELETON_CSS, STYLE_ATTR } from '@rizrmdhn/autoskel-web/styles';

export function RootHead() {
  return (
    <style
      {...{ [STYLE_ATTR]: 'true' }}
      dangerouslySetInnerHTML={{ __html: SKELETON_CSS }}
    />
  );
}
```

## `<AutoSkeleton>` Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `loading` | `boolean` | *(required)* | Show the skeleton instead of the content |
| `children` | `ReactNode` | *(required)* | The real layout to measure |
| `animation` | `'shimmer' \| 'pulse' \| 'none'` | `'shimmer'` | Bone animation |
| `colorScheme` | `'light' \| 'dark'` | `'light'` | Base theme preset |
| `theme` | `Partial<SkeletonTheme>` | | Overrides on top of the preset, e.g. `SHADCN_THEME` |
| `defaultLines` | `number` | `1` | Lines to draw for text elements that are empty |
| `className`, `style` | `string`, `CSSProperties` | | Applied to the wrapper element |
| `ariaLabel` | `string` | `'Loading content'` | Label announced while loading |
| `onScan` | `(rects: SkeletonRect[]) => void` | | Called after a scan whose result changed |

`theme` accepts any subset of `baseColor`, `highlightColor`, `cardBackgroundColor`, `cardBorderColor`, `borderRadius` and `animationDurationMs`.

## Empty Data

A skeleton needs something to measure. While data is still loading, give it a template:

- `<SkeletonRepeat count={3} fallback={...}>` renders its children `count` times while loading, then `fallback`.
- `<SkeletonPlaceholder placeholder={...}>` renders `placeholder` while loading, then its children.

## Hints & Attributes

- `data-skeleton="ignore"`: skip an element and its subtree
- `data-skeleton="card" | "text" | "media" | "control" | "block" | "circle"`: override detected role
- `data-skeleton-lines="3"`: synthesize placeholder lines for empty text containers

## Contributing

Bug reports and pull requests are welcome. See [CONTRIBUTING.md](https://github.com/rizrmdhn/autoskel/blob/main/CONTRIBUTING.md).

## License

MIT © Noor Rizki Ramadhan
