# Autoskel native demo

An Expo app that shows `@rizrmdhn/autoskel-native` in different setups:

- **StyleSheet**: a plain React Native card inside `<AutoSkeleton>`.
- **Plain components**: custom components without `Skel.*`, using the Babel plugin in `babel.config.js`.
- **Other packages**: `expo-image`, `expo-linear-gradient` and an icon, added with `withSkeleton` in `src/skeletons.ts`.
- **FlashList**: a list with a header and a footer, and sample rows while loading.
- **Uniwind and `Skel.*`**: a custom card component repeated with `SkeletonRepeat`.

The buttons at the top switch the loading state, the animation and the theme.

## Run it

From the repository root:

```bash
pnpm install
pnpm dev:native
```

Press `a` for an Android emulator, `i` for an iOS simulator, or scan the QR code with Expo Go.

### In the browser

```bash
pnpm build:native-web
```

This builds the app with `react-native-web`. The React Native tab of `apps/playground` then shows it.

`pnpm test:native-web` opens that build in Chrome and presses every button. CI runs it too, so it needs Google Chrome installed.

### Device tests

`.github/workflows/native.yml` makes a release build, runs [`e2e/device.yaml`](./e2e/device.yaml) on an Android emulator and an iOS simulator with [Maestro](https://maestro.dev), and uploads the screenshots. It runs on pull requests that change native code. Start it by hand before a release.

On iOS, pull requests reuse the app from the last build with the same native code and dependencies, and only add the new JavaScript. Runs started by hand build everything, unless you turn on **Reuse the iOS app from the cache**.

## Notes

The app uses the built packages. After editing `packages/core` or `packages/native`, run `pnpm build:packages`.

## Upgrading Expo

Run `npx expo install --fix` here, then set the same React version under `overrides` in `pnpm-workspace.yaml`. React Native only runs with the exact React version it was built for.
