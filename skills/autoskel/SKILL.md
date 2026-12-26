---
name: autoskel
description: Add loading skeletons with @rizrmdhn/autoskel-web (React, Next.js, TanStack, shadcn/ui, Vue, Svelte, vanilla JS) or @rizrmdhn/autoskel-native (React Native, Expo, Uniwind). Use when asked to add, replace or fix a loading skeleton in a project that uses or could use autoskel, or when code imports a @rizrmdhn/autoskel package.
---

# autoskel

> Draws a loading skeleton by measuring the real layout. You render the real component with sample data and pass `loading`. Never write a separate skeleton component, and never guess widths or heights.

## Choose the entry

| Project | Install | Import |
| --- | --- | --- |
| React on the web | `@rizrmdhn/autoskel-web` | `AutoSkeleton` from `@rizrmdhn/autoskel-web` |
| React with shadcn/ui | `pnpm dlx shadcn@latest add https://autoskel.rizrmdhn.com/r/auto-skeleton.json` | `AutoSkeleton` from `@/components/ui/auto-skeleton` |
| Vue | `@rizrmdhn/autoskel-web` | `vSkeleton` from `@rizrmdhn/autoskel-web/vue` |
| Svelte 5.29 or newer | `@rizrmdhn/autoskel-web` | `skeleton` from `@rizrmdhn/autoskel-web/svelte` |
| No framework (plain HTML, Laravel, Rails, Django) | `@rizrmdhn/autoskel-web` | `createSkeleton` from `@rizrmdhn/autoskel-web/vanilla` |
| React Native or Expo | `@rizrmdhn/autoskel-native` | `AutoSkeleton`, `Skel` from `@rizrmdhn/autoskel-native/react-native` |

Use the project's own package manager. `@rizrmdhn/autoskel-core` is installed automatically: do not add or import it. Without React installed, never import from the main entry.

## React on the web

1. Render the same component while loading and when loaded. Do not return early with a spinner or `null`.
2. Give it sample data of a realistic length while the real data is missing.
3. Wrap it in one `<AutoSkeleton loading={...}>`.

```tsx
import { AutoSkeleton, SkeletonRepeat } from '@rizrmdhn/autoskel-web';

const sampleProduct = { id: 'sample', name: 'Product name here', price: '$000' };

export function ProductList() {
  const { data: products = [], isPending } = useProducts();

  return (
    <AutoSkeleton loading={isPending}>
      <div className="grid grid-cols-3 gap-4">
        <SkeletonRepeat count={3} template={<ProductCard product={sampleProduct} />}>
          {products.map((product) => <ProductCard key={product.id} product={product} />)}
        </SkeletonRepeat>
      </div>
    </AutoSkeleton>
  );
}
```

- **One object**: `const user = data ?? sampleUser;`
- **A list**: `SkeletonRepeat`, as above. If the array can be `undefined`, pass a function: `{() => items.map(...)}`. If the number of items varies, add `remember="unique-list-name"` to draw as many as last time, with `count` as the maximum.
- **Content of varying length**: `<AutoSkeleton remember="unique-name">` (React on the web only) draws the real content of the last visit. Keep the sample data for the first visit, and pass `undefined` while an error message is shown inside.
- **A long list**: repeat about one screen of samples, not hundreds. With TanStack Virtual, set `count: isPending ? 10 : items.length`, render `items[row.index] ?? sampleItem`, skip `SkeletonRepeat`, and put `AutoSkeleton` inside the scroll container.
- **Infinite scroll**: keep `loading={isPending}` around the list, and put a second `<AutoSkeleton loading={isFetchingNextPage}>` after it, with a `SkeletonRepeat count={3}` that has a `template` but no children. In `FlatList` or `FlashList`, put that second one in `ListFooterComponent`. `FlatList` jumps when the footer goes away, unless it has `getItemLayout`.
- **Loading flag**: use "no data yet" (`isPending`), not "fetching" (`isFetching`). On a refetch, keep showing the old data.
- **Only `loading` is required.** Do not add `theme`, `animation`, `colorScheme`, `delay`, `minDuration` or `fadeDuration` unless asked. Without shadcn/ui, a page with a dark mode needs `colorScheme="auto"` and `color-scheme` in its CSS (`:root { color-scheme: light dark; }`, or per theme class). An always dark page needs `colorScheme="dark"`. To use the same props everywhere, set them once on `<AutoSkeletonDefaults>` at the root of the app instead of repeating them.
- **Screen readers**: they hear "Loading content" on their own. Add `loadedMessage="Orders loaded"` only when asked, or for main content that is replaced on the same page, such as search results.
- **Dialog, Sheet, Popover**: put `AutoSkeleton` inside the content element, not around the root.

## Keep static parts visible

By default everything becomes a skeleton. For text and controls that are known before the data arrives, there are two ways. Prefer the first:

1. **Leave it outside** when static and loading parts are separate, or load at different times.

   ```tsx
   <h2>Orders</h2>
   <AutoSkeleton loading={isPending}>...</AutoSkeleton>
   ```

2. **Mark it with `data-skeleton="keep"`** when they are mixed in one card, form or table.

   ```tsx
   <AutoSkeleton loading={isPending}>
     <Card>
       <CardTitle data-skeleton="keep">Total revenue</CardTitle>
       <p>{data?.total ?? '$00,000'}</p>
     </Card>
   </AutoSkeleton>
   ```

Rules for `keep`:

- Put it on the outermost static element. It covers everything inside.
- Never put it on or around sample data, because users would see fake values.
- Never put it on a button that needs the data, such as Delete or Buy. Kept controls can be clicked while loading.
- Put it on the whole button or link, not on the label inside.
- Put loading text next to a kept element in its own element: `<b data-skeleton="keep">Total</b> <span>{total}</span>`.

## Attributes

| Attribute | Effect while loading |
| --- | --- |
| `data-skeleton="keep"` | Stays visible and usable |
| `data-skeleton="ignore"` | Hidden, without a bone |
| `data-skeleton="block"`, `"circle"`, `"media"`, `"control"` | One bone for the whole element |
| `data-skeleton="card"`, `"text"` | Treated as a card, or as text |
| `data-skeleton-lines="3"` | Draws 3 lines in an empty element |

Add these only to fix a wrong result. Cards, tables, images, buttons, inputs, badges and text are detected, also those of MUI, Ant Design and shadcn/ui.

## Next.js, TanStack and SSR

Add the styles to the root layout once, so nothing flashes before JavaScript runs:

```tsx
import { SKELETON_CSS, STYLE_ATTR } from '@rizrmdhn/autoskel-web/styles';

<style {...{ [STYLE_ATTR]: 'true' }} dangerouslySetInnerHTML={{ __html: SKELETON_CSS }} />
```

In TanStack Start, use the root route: `head: () => ({ styles: [{ [STYLE_ATTR]: 'true', children: SKELETON_CSS }] })`.

`loading.tsx`, a `<Suspense>` fallback and `pendingComponent` only render while loading, so keep `loading` on and pass only the template:

```tsx
export default function Loading() {
  return (
    <AutoSkeleton loading>
      <SkeletonRepeat count={3} template={<ProductCard product={sampleProduct} />} />
    </AutoSkeleton>
  );
}
```

In a Server Component, `boneComponent` and function props need a `'use client'` file.

## Vue and Svelte

Put it on a plain element around the content, and pass sample data while loading:

```vue
<div v-skeleton="{ loading: isPending }"><ProfileCard :user="user ?? sampleUser" /></div>
```

```svelte
<div {@attach skeleton({ loading: isPending })}><ProfileCard user={user ?? sampleUser} /></div>
```

For a list, loop over sample items: `products ?? sampleProducts`. There is no `SkeletonRepeat`.

## Without a framework

The element must already contain sample content. Always stop in `finally`:

```js
import { createSkeleton } from '@rizrmdhn/autoskel-web/vanilla';

const profile = document.querySelector('#profile');
const skeleton = createSkeleton(profile);

skeleton.start();
try {
  renderProfile(profile, await fetchProfile());
} finally {
  skeleton.stop();
}
```

## React Native

There is no DOM to read, so components inside `AutoSkeleton` have to use `Skel.View`, `Skel.Text`, `Skel.Image`, `Skel.Pressable`, `Skel.TouchableOpacity` and `Skel.TextInput`. Plain React Native elements only work when written directly inside `<AutoSkeleton>`, not inside another component. If `babel.config.js` has the plugin `@rizrmdhn/autoskel-native/babel`, plain elements work everywhere, so do not add `Skel`.

```tsx
import { useResolveClassNames } from 'uniwind';
import { AutoSkeleton, Skel, createUniwindAdapter } from '@rizrmdhn/autoskel-native/react-native';

// Uniwind only. At module scope, not in a component.
const uniwind = createUniwindAdapter(useResolveClassNames);

function BalanceCard({ balance }: { balance: string }) {
  return (
    <Skel.View className="gap-2 rounded-2xl bg-white p-4">
      <Skel.Text skeletonRole="keep">Balance</Skel.Text>
      <Skel.Text className="text-2xl font-bold">{balance}</Skel.Text>
    </Skel.View>
  );
}

<AutoSkeleton loading={isPending} styleAdapter={uniwind}>
  <BalanceCard balance={data?.balance ?? '$0,000'} />
</AutoSkeleton>
```

Components from other packages need `withSkeleton(Component, role)`, called once at the top level of a file: `export const SkelImage = withSkeleton(Image, 'media')`. Roles: `media` for images and videos, `block` for icons and charts, `circle` for avatars, `text` for text components with a themed font, `card` for containers such as `LinearGradient`. With the Babel plugin, import that file in the app's entry file and keep using the plain components.

Text that a package writes itself, such as `List.Item` of React Native Paper, stays visible. With the Babel plugin, add the package: `['@rizrmdhn/autoskel-native/babel', { packages: ['react-native-paper'] }]`, and restart with `--clear`.

For `FlatList` or `FlashList`, put `AutoSkeleton` around the list, pass `data={items ?? sampleItems}`, and use `Skel` in `renderItem`, headers and footers.

With NativeWind 5, use `createNativeWindAdapter(useCssElement)` instead of the Uniwind adapter, with `useCssElement` from `nativewind`.

With NativeWind 4, leave out `styleAdapter`, do not add the Babel plugin, and register `Skel` once in the entry file, or it has no styles: `for (const Component of Object.values(Skel)) cssInterop(Component, { className: 'style' });` with `cssInterop` from `nativewind`.

To avoid repeating `styleAdapter`, set it once on `<AutoSkeletonDefaults styleAdapter={uniwind}>` at the root of the app.

Use the props `skeletonRole` and `skeletonLines` instead of the `data-` attributes. The values are the same.

To remember list lengths after the app closes, pass `storage={AsyncStorage}` to `<AutoSkeletonDefaults>`.

## When something looks wrong

| Problem | Cause |
| --- | --- |
| Nothing is drawn | The content is empty while loading. Add sample data |
| The skeleton flashes on fast loads | Set `delay={200} minDuration={400}` |
| Bones are too narrow or too short | The sample data is too short |
| Sample text shows after loading | `loading` became `false` before the data was set |
| A React Native component shows its real text | It uses `Text` instead of `Skel.Text` |
| `Cannot find package 'react'` | Import from `@rizrmdhn/autoskel-web/vanilla` |
| Bones flash in late on the first page load | `SKELETON_CSS` is missing from the root layout |

## Before you finish

- Remove the old skeleton components and spinners that this replaces.
- Check that no kept element shows sample data.
- Check the error state: `loading` must become `false` when the request fails.

More: [docs](https://autoskel.rizrmdhn.com/docs/), [web](https://github.com/rizrmdhn/autoskel/blob/main/packages/web/README.md), [React Native](https://github.com/rizrmdhn/autoskel/blob/main/packages/native/README.md), [playground](https://autoskel.rizrmdhn.com/playground/).
