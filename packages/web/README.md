# @rizrmdhn/autoskel-web

DOM-scanned, layout-preserving auto-skeleton generator for React Web and [vanilla JS](#vanilla-js). Reads real layout and responsive breakpoints directly from the browser (`getBoundingClientRect`, `getComputedStyle`, `Range.getClientRects`) with zero CSS or Tailwind parser.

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

Only `loading` is required. In dark mode, pass `colorScheme="dark"`, or see below if you use shadcn/ui.

## shadcn/ui

Components are recognised by their `data-slot` attribute, so cards, avatars, buttons and inputs get matching bones without any changes to `components/ui`. This works with the Radix, Base UI and React Aria versions.

Add the component to your project:

```bash
pnpm dlx shadcn@latest add https://rizrmdhn.github.io/autoskel/r/auto-skeleton.json
```

This installs the package and creates `components/ui/auto-skeleton.tsx`, which uses your color tokens and draws bones with your own `Skeleton`:

```tsx
// components/ui/auto-skeleton.tsx
'use client';

import {
  AutoSkeleton as BaseAutoSkeleton,
  SHADCN_THEME,
  type AutoSkeletonProps,
} from '@rizrmdhn/autoskel-web';
import { Skeleton } from '@/components/ui/skeleton';

export function AutoSkeleton(props: AutoSkeletonProps) {
  return <BaseAutoSkeleton theme={SHADCN_THEME} boneComponent={Skeleton} {...props} />;
}
```

Then import that one everywhere, with nothing to repeat:

```tsx
import { AutoSkeleton } from '@/components/ui/auto-skeleton';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

const placeholderUser = { name: 'Full name', bio: 'A short bio about this person.', avatar: undefined };

export function ProfileCard({ user, isLoading }: Props) {
  const { name, bio, avatar } = user ?? placeholderUser;

  return (
    <AutoSkeleton loading={isLoading}>
      <Card>
        <CardHeader>
          <Avatar>
            <AvatarImage src={avatar} alt="" />
            <AvatarFallback>{name[0]}</AvatarFallback>
          </Avatar>
          <CardTitle>{name}</CardTitle>
        </CardHeader>
        <CardContent>
          <p>{bio}</p>
          <Button>Follow</Button>
        </CardContent>
      </Card>
    </AutoSkeleton>
  );
}
```

- **Dark mode**: `SHADCN_THEME` reads your `--muted`, `--foreground`, `--card` and `--border` variables, so it follows `.dark` and custom themes. `colorScheme` is not needed.
- **Dialog, Sheet, Popover**: these render outside the page tree. Put `<AutoSkeleton>` inside `<DialogContent>`, not around `<Dialog>`.
- **Built-in shimmer**: remove `boneComponent` from that file.
- **Changing one color**: pass `theme={{ ...SHADCN_THEME, baseColor: 'var(--accent)' }}`.

## Vanilla JS

`createSkeleton` from `@rizrmdhn/autoskel-web/vanilla` does the same without React, for plain HTML, server-rendered pages (Laravel, Rails, Django, WordPress) or another framework:

```html
<div id="profile">
  <!-- Sample content of a realistic length, so the skeleton gets the right size -->
  <article class="card">
    <img src="/avatar-placeholder.png" alt="" width="48" height="48" />
    <h3>Full name</h3>
    <p>A short bio about this person.</p>
  </article>
</div>
```

```js
import { createSkeleton } from '@rizrmdhn/autoskel-web/vanilla';

const profile = document.querySelector('#profile');
const skeleton = createSkeleton(profile);

skeleton.start();

try {
  const response = await fetch('/api/profile');
  renderProfile(profile, await response.json());
} finally {
  skeleton.stop();
}
```

`start()` hides the content and draws the skeleton, `stop()` puts everything back. Both can be called more than once, and the content can be replaced while loading.

The second argument takes `animation`, `colorScheme`, `theme`, `defaultLines`, `ariaLabel` and `onScan`, which work like the [props](#autoskeleton-props) below. The `data-skeleton` [hints](#hints--attributes) work too.

- **Which element**: use a wrapper around the content. While loading, the skeleton is added as its last child, so avoid one whose CSS styles `:last-child`.
- **Sample content flashes before the script runs**: add `data-autoskel-cloak` to the element and this rule to your CSS. The attribute is removed by `start()` and `stop()`.

  ```css
  [data-autoskel-cloak] { visibility: hidden; }
  ```

- **React is optional**: package managers do not install it for this entry, and none of it ends up in your bundle. Import from `/vanilla` only: the main `@rizrmdhn/autoskel-web` entry fails without React installed.

## Partial Skeletons

Everything becomes a skeleton by default. When static and loading parts are separate, leave the static part outside:

```tsx
<h2>Orders</h2>
<AutoSkeleton loading={isLoading}>...</AutoSkeleton>
```

When they are mixed in one card, form or table, mark what is already known with `data-skeleton="keep"`. It stays visible and usable:

```tsx
<AutoSkeleton loading={isLoading}>
  <Card>
    <CardTitle data-skeleton="keep">Total revenue</CardTitle>
    <p>{data?.total ?? '$00,000'}</p>
    <Button data-skeleton="keep" onClick={refetch}>Refresh</Button>
  </Card>
</AutoSkeleton>
```

- **Sample data**: never keep it, because visitors would see made-up values. The same goes for buttons that need the data.
- **Where to put it**: on the outermost static element, such as a whole `<thead>`. It covers everything inside. For a button or link, mark the element itself and not its label.
- **Text next to kept content**: give it its own element, as in `<b data-skeleton="keep">Total</b> <span>{total}</span>`. Loose text is made invisible, but screen readers still read it.
- **Cost**: kept content is not measured, and changes inside it do not start a new scan. Without `keep`, nothing changes.

It works in vanilla JS and in the skeleton drawn before JavaScript runs too.

## Custom Bones

`boneComponent` draws every bone with your own component. It has to pass `style` to its element, because that holds the position, size and corners. Color and animation are up to you, and `animation` is ignored:

```tsx
function Bone(props: React.ComponentProps<'div'>) {
  return <div className="my-shimmer" {...props} />;
}

<AutoSkeleton loading={isLoading} boneComponent={Bone}>
```

Define it outside your component, so bones are not remounted on every render. On colored cards `style` also has a `backgroundColor`, and `var(--autoskel-highlight)` is the matching shimmer color. In Next.js, use `boneComponent` inside a `'use client'` file.

## SSR / Next.js App Router / TanStack Start

Component modules carry `'use client'`, while style constants are pure and server-safe via the `@rizrmdhn/autoskel-web/styles` subpath (zero flash before hydration, idempotent client style injection). They also draw a simpler skeleton until JavaScript runs:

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

## Route Loading States

Next.js `loading.tsx`, a `<Suspense>` fallback and TanStack Router's `pendingComponent` only render while something loads. There is no loading state to pass, so keep `loading` on and use sample data:

```tsx
// Next.js: app/products/loading.tsx
import { AutoSkeleton, SkeletonRepeat } from '@rizrmdhn/autoskel-web';
import { ProductCard, sampleProduct } from '@/components/product-card';

export default function Loading() {
  return (
    <AutoSkeleton loading>
      <SkeletonRepeat count={3} template={<ProductCard product={sampleProduct} />} />
    </AutoSkeleton>
  );
}
```

```tsx
// TanStack Router and TanStack Start: src/routes/products.tsx
export const Route = createFileRoute('/products')({
  loader: () => getProducts(),
  pendingMs: 200, // By default nothing is shown for the first second
  pendingComponent: ProductsPending, // The same JSX as above
  component: ProductsPage,
});
```

In TanStack Start, add the styles to the root route: `head: () => ({ styles: [{ [STYLE_ATTR]: 'true', children: SKELETON_CSS }] })`.

When a page is opened directly, React does not run a fallback that was sent by the server. `SKELETON_CSS` then draws a simpler skeleton without JavaScript, so add it to your [root layout](#ssr--nextjs-app-router--tanstack-start).

The [live demo](https://rizrmdhn.github.io/autoskel/) has complete files for each framework.

## `<AutoSkeleton>` Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `loading` | `boolean` | *(required)* | Show the skeleton instead of the content |
| `children` | `ReactNode` | *(required)* | The real layout to measure |
| `animation` | `'shimmer' \| 'pulse' \| 'none'` | `'shimmer'` | Bone animation |
| `boneComponent` | `ComponentType<{ style?: CSSProperties }>` | | Draws each bone, e.g. shadcn/ui's `Skeleton` |
| `colorScheme` | `'light' \| 'dark'` | `'light'` | Base theme preset |
| `theme` | `Partial<SkeletonTheme>` | | Overrides on top of the preset, e.g. `SHADCN_THEME` |
| `defaultLines` | `number` | `1` | Lines to draw for text elements that are empty |
| `className`, `style` | `string`, `CSSProperties` | | Applied to the wrapper element |
| `ariaLabel` | `string` | `'Loading content'` | Label announced while loading |
| `onScan` | `(rects: SkeletonRect[]) => void` | | Called after a scan whose result changed |

Cards, headers and footers keep their own background and border colors while loading, including gradients. To draw every card in one color instead, set `cardBackgroundColor` or `cardBorderColor`. On colored cards, bones are tinted with the card's text color; set `baseColor` to use your own color everywhere.

`theme` accepts any subset of `baseColor`, `highlightColor`, `cardBackgroundColor`, `cardBorderColor`, `borderRadius` and `animationDurationMs`.

## Empty Data

A skeleton needs something to measure. While data is still loading, give it a template:

- `<SkeletonRepeat count={3} template={<Item {...sample} />}>` repeats `template` while loading, then renders its children. `template` can also be a function that receives the index. If `items` is `undefined` while loading, pass the children as a function: `{() => items.map(...)}`.
- `<SkeletonPlaceholder placeholder={...}>` renders `placeholder` while loading, then its children.

The earlier form without `template` still works: children are the placeholder and `fallback` is the real content.

## Long Lists

Every element in the skeleton is measured, so draw about one screen of sample items and not the whole list. With `SkeletonRepeat`, that is a small `count`.

With [TanStack Virtual](https://tanstack.com/virtual), use a small `count` while loading and put `<AutoSkeleton>` inside the scroll container, so the bones scroll along:

```tsx
import { useRef } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { AutoSkeleton } from '@rizrmdhn/autoskel-web';

export function OrderList({ isPending, orders = [] }: OrderListProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const virtualizer = useVirtualizer({
    count: isPending ? 10 : orders.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => 100,
  });

  return (
    <div ref={scrollRef} style={{ height: 600, overflow: 'auto' }}>
      <AutoSkeleton loading={isPending}>
        <div style={{ position: 'relative', height: virtualizer.getTotalSize() }}>
          {virtualizer.getVirtualItems().map((row) => (
            <div
              key={row.key}
              ref={virtualizer.measureElement}
              data-index={row.index}
              style={{ position: 'absolute', top: 0, width: '100%', transform: `translateY(${row.start}px)` }}
            >
              <OrderCard order={orders[row.index] ?? sampleOrder} />
            </div>
          ))}
        </div>
      </AutoSkeleton>
    </div>
  );
}
```

`SkeletonRepeat` is not needed here, because the virtualizer already repeats the rows.

## Hints & Attributes

- `data-skeleton="keep"`: leave an element and its subtree visible and usable, see [Partial Skeletons](#partial-skeletons)
- `data-skeleton="ignore"`: hide an element and its subtree without drawing bones
- `data-skeleton="card" | "text" | "media" | "control" | "block" | "circle"`: override detected role
- `data-skeleton-lines="3"`: synthesize placeholder lines for empty text containers

## AI Coding Agents

A short guide for agents, with the rules and common mistakes, is at [llms.txt](https://rizrmdhn.github.io/autoskel/llms.txt). It is also available as a skill:

```bash
pnpm dlx skills add rizrmdhn/autoskel
```

## Contributing

Bug reports and pull requests are welcome. See [CONTRIBUTING.md](https://github.com/rizrmdhn/autoskel/blob/main/CONTRIBUTING.md).

## License

MIT © Noor Rizki Ramadhan
