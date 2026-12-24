# @rizrmdhn/autoskel-native

Layout-preserving auto-skeleton generator for React Native. Preserves `className` (**Uniwind**) and `style` (**`StyleSheet.create` / inline**) so Yoga handles layout and responsive breakpoints natively, with a single shared `Animated.Value` driver across all bones.

- **Repository**: https://github.com/rizrmdhn/autoskel
- **Documentation**: https://rizrmdhn.github.io/autoskel/docs/
- **Playground**: https://rizrmdhn.github.io/autoskel/playground/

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

With `StyleSheet` or inline styles, leave out `styleAdapter`.

## Documentation

- [`AutoSkeleton` and `Skel`](https://rizrmdhn.github.io/autoskel/docs/api/react-native/): props, and how to keep parts visible
- [`SkeletonRepeat` and `SkeletonPlaceholder`](https://rizrmdhn.github.io/autoskel/docs/api/empty-data/), for lists and other empty data
- [React Native Reusables](https://rizrmdhn.github.io/autoskel/docs/guides/react-native-reusables/)
- [Custom bones](https://rizrmdhn.github.io/autoskel/docs/guides/custom-bones/#react-native)
- [Testing with Jest](https://rizrmdhn.github.io/autoskel/docs/guides/jest/)

## AI Coding Agents

A short guide for agents, with the rules and common mistakes, is at [llms.txt](https://rizrmdhn.github.io/autoskel/llms.txt). It is also available as a skill:

```bash
pnpm dlx skills add rizrmdhn/autoskel
```

## Contributing

Bug reports and pull requests are welcome. See [CONTRIBUTING.md](https://github.com/rizrmdhn/autoskel/blob/main/CONTRIBUTING.md).

## License

MIT © Noor Rizki Ramadhan
