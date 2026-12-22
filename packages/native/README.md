# @rizrmdhn/autoskel-native

Layout-preserving auto-skeleton generator for React Native. Preserves `className` (**Uniwind**) and `style` (**`StyleSheet.create` / inline**) so Yoga handles layout and responsive breakpoints natively, with a single shared `Animated.Value` driver across all bones.

- **Repository**: https://github.com/rizrmdhn/autoskel
- **Web demo & RN snippet**: https://rizrmdhn.github.io/autoskel/

## Install

```bash
pnpm add @rizrmdhn/autoskel-native
# or
npm install @rizrmdhn/autoskel-native
```

Peer dependencies: `react >= 18`, `react-native >= 0.72` (optional), `uniwind >= 0.1` (optional).

## Usage with Uniwind (`@rizrmdhn/autoskel-native/react-native`)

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

## React Native Reusables

With Uniwind, add a ready-made component to your project:

```bash
pnpm dlx shadcn@latest add https://rizrmdhn.github.io/autoskel/r/auto-skeleton-native.json
```

This creates `components/ui/auto-skeleton.tsx` with the Uniwind adapter set up and your own `Skeleton` as the bones. Import `AutoSkeleton` and `Skel` from there, with nothing to repeat on each screen.

## Custom Bones

`boneComponent` fills every bone with your own component. The bone already has the size and corners, so the component only has to cover it:

```tsx
function Bone() {
  return <Skeleton className="absolute inset-0 rounded-none" />;
}

<AutoSkeleton loading={isLoading} boneComponent={Bone}>
```

Without Uniwind or NativeWind, use `StyleSheet.absoluteFill`. For full control over a bone's size and shape, use `renderShimmer`, which takes precedence.

## Usage with Manual `StyleSheet` or Custom/Mock RN

- Use `@rizrmdhn/autoskel-native/react-native` for the pre-bound React Native entry (`AutoSkeleton`, `Skel`, `SkeletonBone`, `transformNativeTree`).
- Use `@rizrmdhn/autoskel-native` (`createNativeAutoSkeleton(rn)`) when injecting a custom or mocked React Native module (e.g., unit tests or Node SSR).

## `<AutoSkeleton>` Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `loading` | `boolean` | *(required)* | Show the skeleton instead of the content |
| `children` | `ReactNode` | *(required)* | The real layout to transform |
| `animation` | `'shimmer' \| 'pulse' \| 'none'` | `'pulse'` | The built-in driver animates opacity for both `shimmer` and `pulse`; use `renderShimmer` for a gradient |
| `colorScheme` | `'light' \| 'dark'` | `'light'` | Base theme preset |
| `theme` | `Partial<SkeletonTheme>` | | Overrides on top of the preset |
| `defaultLines` | `number` | `1` | Lines to draw for empty text without `skeletonLines` |
| `styleAdapter` | `NativeStyleAdapter` | | Uniwind adapter from `createUniwindAdapter(useResolveClassNames)` |
| `resolveClassName` | `(className?: string) => RNStyle` | | Plain, non-hook resolver; prefer `styleAdapter` for Uniwind |
| `boneComponent` | `ComponentType` | | Fills each bone with your own color and animation |
| `renderShimmer` | `ShimmerRenderer` | | Custom bone renderer, e.g. Reanimated with a gradient |

`theme` accepts any subset of `baseColor`, `highlightColor`, `cardBackgroundColor`, `cardBorderColor`, `borderRadius` and `animationDurationMs`.

`Skel.*` primitives also accept `skeletonRole` and `skeletonLines` to override what is detected.

## Partial Skeletons

`skeletonRole="keep"` leaves an element and everything inside it as it is while the rest is loading:

```tsx
<Skel.View className="gap-2 rounded-2xl bg-white p-4">
  <Skel.Text skeletonRole="keep">Balance</Skel.Text>
  <Skel.Text className="text-2xl font-bold">{balance}</Skel.Text>
  <Skel.Pressable skeletonRole="keep" onPress={refetch}>
    <Skel.Text>Refresh</Skel.Text>
  </Skel.Pressable>
</Skel.View>
```

- Never keep sample data, or buttons that need the data.
- A kept button can be pressed when it is written in the same JSX as the `Skel.View` around it. Inside another component it is visible, but touches are blocked.
- Kept content is mounted again when loading ends, so do not keep a text input.

## Empty Data

A skeleton needs something to measure. While data is still loading, give it a template:

- `<SkeletonRepeat count={3} template={<Item {...sample} />}>` repeats `template` while loading, then renders its children. `template` can also be a function that receives the index. If `items` is `undefined` while loading, pass the children as a function: `{() => items.map(...)}`.
- `<SkeletonPlaceholder placeholder={...}>` renders `placeholder` while loading, then its children.

The earlier form without `template` still works: children are the placeholder and `fallback` is the real content.

## Jest (CJS) Note

This package ships ESM-only (`"type": "module"`). If your React Native Jest setup runs in CJS mode, add `@rizrmdhn/autoskel-` to `transformIgnorePatterns`:

```json
{
  "jest": {
    "transformIgnorePatterns": [
      "node_modules/(?!(@rizrmdhn/autoskel-|react-native|@react-native)/)"
    ]
  }
}
```

## AI Coding Agents

A short guide for agents, with the rules and common mistakes, is at [llms.txt](https://rizrmdhn.github.io/autoskel/llms.txt). It is also available as a skill:

```bash
pnpm dlx skills add rizrmdhn/autoskel
```

## Contributing

Bug reports and pull requests are welcome. See [CONTRIBUTING.md](https://github.com/rizrmdhn/autoskel/blob/main/CONTRIBUTING.md).

## License

MIT © Noor Rizki Ramadhan
