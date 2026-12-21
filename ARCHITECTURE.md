# `@autoskel` Architecture — Cross-Platform Auto-Skeleton Generator

This document outlines the **recommended approach**, monorepo architecture, Web vs. React Native strategies (Tailwind CSS, Vanilla CSS, Uniwind, and manual `StyleSheet`), and how key edge cases are handled.

---

## 1. Recommended Approach

**Recommendation:** **Hybrid Layout-Preserving Architecture** (*DOM-Scanned Overlay on Web* + *Hybrid Tree Transform & Context Primitives on React Native*).

Core principle: **never re-implement a CSS, Tailwind, or Yoga layout parser.** Let the native layout engine (Browser CSS on Web, and Yoga + Uniwind on React Native) compute sizing, `flex`, `grid`, responsive breakpoints (`sm:`, `md:`, `@media`, `@container`), margins, padding, and dark mode.

| Approach | Tailwind & Vanilla CSS | Responsive Breakpoints | Custom Components | React Native + Uniwind | Complexity |
| --- | --- | --- | --- | --- | --- |
| **Custom CSS/Tailwind parser** | Fragile (`grid`, `calc()`, `@container` edge cases) | Hard to keep accurate | Cannot see inside without AST | Difficult | Very high |
| **Pure `React.Children` cloning** | Limited | Relies on style props | **Fails** (black box) | Possible, but shallow | Low |
| **Hybrid Layout-Preserving (Recommended)** | **100% Native** | **100% Accurate (`ResizeObserver` / `onLayout`)** | Web: automatic via DOM; RN: `Skel.*` + optional Babel Phase 2 | **Fully supported** (containers keep `className` & `style`) | Medium & maintainable |

---

## 2. System Architecture Diagram

```mermaid
flowchart TD
    Core["@autoskel/core\n(Types, Theme, Card Chrome Heuristic,\nInline Text Merge, SkeletonRepeat, Context)"]

    Web["@autoskel/web\n(DOM Scanner + Range.getClientRects()\n+ ResizeObserver + MutationObserver + CSS Shimmer)"]
    Native["@autoskel/native\n(Tree Transformer + MeasuredTextBone via onLayout\n+ Skel.* Context Primitives + Animated)"]
    Uniwind["Uniwind Adapter\ncreateUniwindAdapter(useResolveClassNames)"]

    TW["Web: Tailwind CSS / CSS Modules / Inline"]
    VC["Web: Vanilla CSS & @media / @container Queries"]
    RNManual["RN: StyleSheet.create / Inline Style"]
    RNUniwind["RN: Uniwind className"]

    Core --> Web
    Core --> Native
    Uniwind --> Native
    Web --> TW
    Web --> VC
    Native --> RNManual
    Native --> RNUniwind
```

Workspace layout in this monorepo:

- `packages/core` (`@autoskel/core`): platform-agnostic logic — transparent color & card chrome detection, block-scoped inline text rect merging (`mergeInlineTextRects`), empty text line synthesis (`synthesizeTextLines`), light/dark/shadcn themes, `SkeletonProvider`, `SkeletonRepeat`, and `SkeletonPlaceholder`.
- `packages/web` (`@autoskel/web`): `<AutoSkeleton>` for React Web with automatic DOM scanning, zero CLS, and CSS shimmer/pulse (`prefers-reduced-motion` aware).
- `packages/native` (`@autoskel/native`): `createNativeAutoSkeleton` (plus `./react-native` entry), `createUniwindAdapter`, lightweight fallback hint parser `parseUniwindClassHints`, `MeasuredTextBone`, `MeasuredControlBone`, and drop-in primitives `Skel.View`, `Skel.Text`, `Skel.Image`, `Skel.Pressable`.
- `apps/web-demo`: interactive Vite + React + Tailwind CSS v4 + pure Vanilla CSS demo with a Live DOM Scanner Inspector, container-query width slider, and React Native + Uniwind usage preview.

---

## 3. Web Pipeline (`@autoskel/web`)

1. While `loading={true}`, `children` remain mounted inside `.autoskel-content-hidden` (`opacity: 0; pointer-events: none; user-select: none; aria-hidden="true"; inert`).
   - The browser layout engine natively resolves **Tailwind CSS, Vanilla CSS, CSS Modules, inline styles, and all media/container queries**.
   - Any custom React component (`<MetricCard />`, `<ProductCard />`) is already expanded into real DOM elements — **zero config**.
2. `scanDomForSkeleton()` runs synchronously inside `useLayoutEffect`:
   - **Card Containers**: container elements (`div`, `article`, `section`, `li`, etc.) with a non-transparent background, border width > 0, or `box-shadow` are emitted as `role: 'card'` (`zIndex: 1`), and their children are still scanned.
   - **Media**: `img`, `svg`, `video`, `canvas`, `picture`, `role="img"` become `role: 'media'` matching computed `width`, `height`, and `borderRadius`.
   - **Controls & Badges**: `button`, `input`, `textarea`, `select`, button-like links, and pill/badge leaf elements become `role: 'control'`.
   - **Text Lines**: `document.createRange()` + `range.getClientRects()` measures bounding boxes **per rendered text line**, then `mergeInlineTextRects()` merges adjacent inline spans (`<span>Hello <b>World</b></span>`) within the same block `groupKey` so separate grid columns never merge.
3. Active observers during loading:
   - `ResizeObserver` re-scans automatically via frame-throttled `requestAnimationFrame` whenever container width changes (text wrapping from 1 line to 2 lines updates immediately).
   - `MutationObserver`, `transitionend`, capture-phase `load`, and `document.fonts.ready` keep overlay positions in sync with style changes, image loads, and webfont swaps.
4. SSR Safety: all `window` / `document` access is guarded for frameworks like Next.js and Remix.

---

## 4. React Native & Uniwind Strategy (`@autoskel/native`)

React Native has no DOM or `getComputedStyle()`, so `@autoskel/native` combines three mechanisms:

1. **Preserve Native Layout Containers**:
   - For `View` / `ScrollView` containers with children, `transformNativeTree` **forwards `className` (Uniwind) and `style` (`StyleSheet` / inline) untouched** while disabling interaction (`pointerEvents="none"`). Yoga and Uniwind continue handling `flex-col md:flex-row`, `gap-*`, `p-*`, and `dark:` natively.
2. **Uniwind Adapter (`createUniwindAdapter`)**:
   - Wraps Uniwind's official `useResolveClassNames` hook to read exact `borderRadius`, `backgroundColor`, `width`, `height`, `fontSize`, and `lineHeight`.
   - Resolved class styles are merged with `StyleSheet.flatten(props.style)`.
   - When the Uniwind hook is not provided, `parseUniwindClassHints()` provides a lightweight fallback so demos, Storybook, and unit tests run safely without crashing.
3. **Text Measurement via `onLayout` (`MeasuredTextBone`)**:
   - The original `Text` remains mounted with `opacity: 0` so Yoga computes responsive wrapping.
   - On `onLayout`, line count is derived from `layout.height / lineHeight` (respecting `numberOfLines` or explicit `skeletonLines`).
4. **Penetrating Custom Components (`Skel.*` + `SkeletonContext`)**:
   - Because custom components like `<ProductCard />` are black boxes at the React element level in RN, drop-in `Skel.View`, `Skel.Text`, `Skel.Image`, and `Skel.Pressable` primitives consume `useSkeleton()` from the ancestor `<AutoSkeleton>`.
   - Default animation uses built-in RN `Animated` (zero extra deps), with an optional `renderShimmer` prop for `react-native-reanimated` + `LinearGradient`.

---

## 5. Solving the 3 Major Challenges

| Challenge | Solution in `@autoskel` |
| --- | --- |
| **1. Custom components as black boxes** | Automatically expanded in the DOM on Web. On React Native, handled via `Skel.*` + `SkeletonContext` (no Babel plugin required). |
| **2. Empty data (`[]` / `undefined`) while loading** | Use `<SkeletonRepeat count={3} fallback={realList}>` for lists and `data-skeleton-lines="3"` (Web) / `skeletonLines={3}` (RN) for empty text. |
| **3. Interaction & Accessibility** | Web: `aria-busy="true"`, `role="status"`, hidden wrapper marked `aria-hidden="true"` + `inert`, and `@media (prefers-reduced-motion: reduce)`. RN: `pointerEvents="none"`, `accessible={false}`, `importantForAccessibility="no"`, controls `disabled={true}`. |

---

## 6. shadcn/ui (Web) & React Native Reusables Integration

**shadcn/ui** users can drop `<AutoSkeleton>` around their existing UI with zero component edits because `@autoskel/web` understands standard shadcn/ui `data-slot` attributes (Tailwind v4):

- **Out-of-the-box `data-slot` detection:**
  - `data-slot="card"` → always emits `role: 'card'` (`zIndex: 1`), then continues scanning `card-header`, `card-content`, and `card-footer`.
  - `data-slot="avatar"` → emitted as a single `role: 'media'` leaf bone without recursing, so `<AvatarFallback>AR</AvatarFallback>` never leaks stray text bones.
  - `data-slot="button"`, `badge`, `input`, `textarea`, `select-trigger`, `checkbox`, `switch`, `slider`, `progress`, `tabs-trigger` → emitted as `role: 'control'` (including `<Button asChild><a ...>` even when rendered as an `<a>`).
  - `data-slot="separator"` (or `role="separator"`) → skipped so 1px hairline dividers don't turn into thick shimmer blocks.
  - `data-slot="skeleton"` → emitted as a single `role: 'block'` bone.
- **Theme & Dark Mode Sync (`SHADCN_THEME`) + Tailwind v4 `oklch()`:**
  - Pass `theme={SHADCN_THEME}` to bind directly to shadcn CSS variables (`--muted`, `--accent`, `--card`, `--border`) across light and dark modes.
  - `isTransparentColor()` supports CSS Color 4 syntax (`oklch(...)`, `oklab(...)`, `lch(...)`, `lab(...)`, `color(...)`) with `/ <alpha>`.
- **Radix Portal Caveat (`Dialog`, `Sheet`, `Popover`, `DropdownMenu`):**
  - Portals mount directly into `document.body`, outside any ancestor `<AutoSkeleton>`. Place `<AutoSkeleton>` **inside** `<DialogContent>` or `<SheetContent>` for modal/drawer content.
- **React Native (`react-native-reusables` / shadcn RN):**
  - Since components live in your own `components/ui/*` folder, swapping their primitives to `Skel.*` once enables automatic skeletons across the entire app without a Babel plugin.

---

## 7. Phase 2 Roadmap

1. **Optional Babel / Metro Plugin (RN Zero-Config)**: automatically transform `View`/`Text`/`Image` in selected source files into context-aware primitives so users don't have to switch to `Skel.*`.
2. **Dev-Time Layout Snapshot Generator**: record layout and breakpoint blueprints (JSON) in dev mode when data is present, then replay them in production loading states even when initial data is `null`.
3. **GPU Shimmer Plugin for RN**: official `@autoskel/native-reanimated` adapter built on `react-native-reanimated` + `react-native-linear-gradient` for 60/120fps shimmer.
4. **Auto-Skip & Heuristic Presets**: curated detection presets for popular UI kits (shadcn/ui, Radix, MUI, React Native Paper) and small decorative SVG icons.
