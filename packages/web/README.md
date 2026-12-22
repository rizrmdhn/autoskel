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
npx shadcn@latest add https://rizrmdhn.github.io/autoskel/r/auto-skeleton.json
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

## Hints & Attributes

- `data-skeleton="ignore"`: skip an element and its subtree
- `data-skeleton="card" | "text" | "media" | "control" | "block" | "circle"`: override detected role
- `data-skeleton-lines="3"`: synthesize placeholder lines for empty text containers

## Contributing

Bug reports and pull requests are welcome. See [CONTRIBUTING.md](https://github.com/rizrmdhn/autoskel/blob/main/CONTRIBUTING.md).

## License

MIT © Noor Rizki Ramadhan
