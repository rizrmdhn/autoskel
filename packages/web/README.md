# @rizrmdhn/autoskel-web

DOM-scanned, layout-preserving auto-skeleton generator for React Web and [vanilla JS](#vanilla-js). Reads real layout and responsive breakpoints directly from the browser (`getBoundingClientRect`, `getComputedStyle`, `Range.getClientRects`) with zero CSS or Tailwind parser.

Supports **Tailwind CSS**, **Vanilla CSS**, CSS Modules, inline styles, **shadcn/ui** (`data-slot`, `SHADCN_THEME`, `oklch()`), **SSR / Next.js App Router / Streaming SSR**, and **React Compiler**.

- **Documentation**: https://autoskel.rizrmdhn.com/docs/
- **Playground**: https://autoskel.rizrmdhn.com/playground/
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

Only `loading` is required. For dark mode, pass `colorScheme="auto"` to follow the CSS `color-scheme` of your page, or see below if you use shadcn/ui.

## shadcn/ui

Add the ready-made component, which uses your color tokens and your own `Skeleton`:

```bash
pnpm dlx shadcn@latest add https://autoskel.rizrmdhn.com/r/auto-skeleton.json
```

Then import `AutoSkeleton` from `@/components/ui/auto-skeleton`. See the [guide](https://autoskel.rizrmdhn.com/docs/guides/shadcn-ui/).

## Vanilla JS

```js
import { createSkeleton } from '@rizrmdhn/autoskel-web/vanilla';

const profile = document.querySelector('#profile'); // Contains sample content
const skeleton = createSkeleton(profile);

skeleton.start();
try {
  renderProfile(profile, await fetchProfile());
} finally {
  skeleton.stop();
}
```

React is not needed. Do not import from the main entry, because that fails without it. See [createSkeleton](https://autoskel.rizrmdhn.com/docs/api/create-skeleton/).

## Vue and Svelte

```vue
<script setup>
import { vSkeleton } from '@rizrmdhn/autoskel-web/vue';
</script>

<template>
  <div v-skeleton="{ loading: isPending }">
    <ProfileCard :user="user ?? sampleUser" />
  </div>
</template>
```

```svelte
<script>
  import { skeleton } from '@rizrmdhn/autoskel-web/svelte';
</script>

<div {@attach skeleton({ loading: isPending })}>
  <ProfileCard user={user ?? sampleUser} />
</div>
```

Svelte 5.29 or newer is required. See [Vue and Svelte](https://autoskel.rizrmdhn.com/docs/guides/vue-and-svelte/).

## Documentation

- [Quick start](https://autoskel.rizrmdhn.com/docs/quick-start/)
- [SSR and Next.js](https://autoskel.rizrmdhn.com/docs/guides/ssr/) and [route loading states](https://autoskel.rizrmdhn.com/docs/guides/route-loading/)
- [Partial skeletons](https://autoskel.rizrmdhn.com/docs/guides/partial-skeletons/), to keep labels and buttons visible
- [Custom bones](https://autoskel.rizrmdhn.com/docs/guides/custom-bones/) and [long lists](https://autoskel.rizrmdhn.com/docs/guides/long-lists/)
- API: [`AutoSkeleton`](https://autoskel.rizrmdhn.com/docs/api/auto-skeleton/), [`data-skeleton` attributes](https://autoskel.rizrmdhn.com/docs/api/attributes/), [`SkeletonRepeat` and `SkeletonPlaceholder`](https://autoskel.rizrmdhn.com/docs/api/empty-data/), [`createSkeleton`](https://autoskel.rizrmdhn.com/docs/api/create-skeleton/)

## AI Coding Agents

A short guide for agents, with the rules and common mistakes, is at [llms.txt](https://autoskel.rizrmdhn.com/llms.txt). It is also available as a skill:

```bash
pnpm dlx skills add rizrmdhn/autoskel
```

## Contributing

Bug reports and pull requests are welcome. See [CONTRIBUTING.md](https://github.com/rizrmdhn/autoskel/blob/main/CONTRIBUTING.md).

## License

MIT © Noor Rizki Ramadhan
