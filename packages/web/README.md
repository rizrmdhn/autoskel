# @rizrmdhn/autoskel-web

DOM-scanned, layout-preserving auto-skeleton generator for React Web and [vanilla JS](#vanilla-js). Reads real layout and responsive breakpoints directly from the browser (`getBoundingClientRect`, `getComputedStyle`, `Range.getClientRects`) with zero CSS or Tailwind parser.

Supports **Tailwind CSS**, **Vanilla CSS**, CSS Modules, inline styles, **shadcn/ui** (`data-slot`, `SHADCN_THEME`, `oklch()`), **SSR / Next.js App Router / Streaming SSR**, and **React Compiler**.

- **Documentation**: https://rizrmdhn.github.io/autoskel/docs/
- **Playground**: https://rizrmdhn.github.io/autoskel/playground/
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

Add the ready-made component, which uses your color tokens and your own `Skeleton`:

```bash
pnpm dlx shadcn@latest add https://rizrmdhn.github.io/autoskel/r/auto-skeleton.json
```

Then import `AutoSkeleton` from `@/components/ui/auto-skeleton`. See the [guide](https://rizrmdhn.github.io/autoskel/docs/guides/shadcn-ui/).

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

React is not needed. Import from `/vanilla` only, because the main entry fails without it. See [createSkeleton](https://rizrmdhn.github.io/autoskel/docs/api/create-skeleton/).

## Documentation

- [Quick start](https://rizrmdhn.github.io/autoskel/docs/quick-start/)
- [SSR and Next.js](https://rizrmdhn.github.io/autoskel/docs/guides/ssr/) and [route loading states](https://rizrmdhn.github.io/autoskel/docs/guides/route-loading/)
- [Partial skeletons](https://rizrmdhn.github.io/autoskel/docs/guides/partial-skeletons/), to keep labels and buttons visible
- [Custom bones](https://rizrmdhn.github.io/autoskel/docs/guides/custom-bones/) and [long lists](https://rizrmdhn.github.io/autoskel/docs/guides/long-lists/)
- API: [`AutoSkeleton`](https://rizrmdhn.github.io/autoskel/docs/api/auto-skeleton/), [`data-skeleton` attributes](https://rizrmdhn.github.io/autoskel/docs/api/attributes/), [`SkeletonRepeat` and `SkeletonPlaceholder`](https://rizrmdhn.github.io/autoskel/docs/api/empty-data/), [`createSkeleton`](https://rizrmdhn.github.io/autoskel/docs/api/create-skeleton/)

## AI Coding Agents

A short guide for agents, with the rules and common mistakes, is at [llms.txt](https://rizrmdhn.github.io/autoskel/llms.txt). It is also available as a skill:

```bash
pnpm dlx skills add rizrmdhn/autoskel
```

## Contributing

Bug reports and pull requests are welcome. See [CONTRIBUTING.md](https://github.com/rizrmdhn/autoskel/blob/main/CONTRIBUTING.md).

## License

MIT © Noor Rizki Ramadhan
