# @rizrmdhn/autoskel-core

Platform-agnostic core logic, types, theme presets, React context, and repeat/placeholder helpers for the `@rizrmdhn/autoskel-*` ecosystem.

Most apps should install [`@rizrmdhn/autoskel-web`](https://www.npmjs.com/package/@rizrmdhn/autoskel-web) or [`@rizrmdhn/autoskel-native`](https://www.npmjs.com/package/@rizrmdhn/autoskel-native), both of which depend on and re-export `@rizrmdhn/autoskel-core`.

## Install

```bash
pnpm add @rizrmdhn/autoskel-core
```

## Exports

- **Classification & geometry**: `hasCardChrome`, `isTransparentColor`, `mergeInlineTextRects`, `areSkeletonRectsEqual`, `parseSkeletonRole`, `synthesizeTextLines`
- **Themes**: `DEFAULT_LIGHT_THEME`, `DEFAULT_DARK_THEME`, `SHADCN_THEME`, `resolveTheme`
- **Context & components**: `SkeletonProvider`, `SkeletonContext`, `SkeletonLoadingContext`, `useSkeleton`, `useSkeletonLoading`, `SkeletonRepeat`, `SkeletonPlaceholder`

The first two are also available from `@rizrmdhn/autoskel-core/utils`, which does not import React.

## Links

- Documentation: https://rizrmdhn.github.io/autoskel/docs/
- Repository: https://github.com/rizrmdhn/autoskel

## Contributing

Bug reports and pull requests are welcome. See [CONTRIBUTING.md](https://github.com/rizrmdhn/autoskel/blob/main/CONTRIBUTING.md).

## License

MIT © Noor Rizki Ramadhan
