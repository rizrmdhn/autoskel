# `@rizrmdhn/autoskel` Architecture — Cross-Platform Auto-Skeleton Generator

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
    Core["@rizrmdhn/autoskel-core\n(Types, Theme, Card Chrome Heuristic,\nInline Text Merge, SkeletonRepeat, Context)"]

    Web["@rizrmdhn/autoskel-web\n(DOM Scanner + Range.getClientRects()\n+ ResizeObserver + MutationObserver + CSS Shimmer)"]
    Native["@rizrmdhn/autoskel-native\n(Tree Transformer + MeasuredTextBone via onLayout\n+ Skel.* Context Primitives + Animated)"]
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

- `packages/core` (`@rizrmdhn/autoskel-core`): platform-agnostic logic — transparent color & card chrome detection, strict two-phase inline text rect merging (`mergeInlineTextRects`), rect diffing (`areSkeletonRectsEqual`), empty text line synthesis (`synthesizeTextLines`), light/dark/shadcn themes, split `SkeletonLoadingContext` / `SkeletonContext`, `SkeletonProvider`, `SkeletonRepeat` (repeats a `template` while loading), and `SkeletonPlaceholder`.
- `packages/web` (`@rizrmdhn/autoskel-web`): `<AutoSkeleton>` for React Web with automatic DOM scanning, zero CLS, GPU compositor-only `transform: translate3d(...)` CSS shimmer/pulse (`prefers-reduced-motion` aware), and SSR / Next.js App Router support (`SKELETON_CSS`, `STYLE_ATTR`, `@rizrmdhn/autoskel-web/styles`, `useIsomorphicLayoutEffect`). `web` and `native` each have an `<AutoSkeletonDefaults>`, whose props are merged with `mergeSkeletonDefaults` from core.
- `packages/native` (`@rizrmdhn/autoskel-native`): `createNativeAutoSkeleton` (cached per `rn` module via `WeakMap`, plus `./react-native` entry), hook-safe `createUniwindAdapter` (`styleAdapter`), cached & frozen fallback hint parser `parseUniwindClassHints`, `extractLayoutClassNames`, single shared `Animated.Value` driver (`NativeRuntimeProvider`), `MeasuredTextBone`, `MeasuredControlBone`, and drop-in primitives `Skel.View`, `Skel.Text`, `Skel.Image`, `Skel.Pressable`.
- `apps/docs`: documentation site (Fumadocs, static export). Its build adds `apps/playground` under `playground/`.
- `apps/playground`: the playground, an interactive Vite + React + Tailwind CSS v4 + pure Vanilla CSS demo with a Live DOM Scanner Inspector, container-query width slider, and React Native + Uniwind usage preview.

---

## 3. Web Pipeline (`@rizrmdhn/autoskel-web`)

1. While `loading={true}`, `children` remain mounted inside `.autoskel-content-hidden` (with critical inline styles `opacity: 0; pointer-events: none; user-select: none` for zero-FOUC SSR, plus `aria-hidden="true"` and `inert`).
   - The browser layout engine natively resolves **Tailwind CSS, Vanilla CSS, CSS Modules, inline styles, and all media/container queries**.
   - Any custom React component (`<MetricCard />`, `<ProductCard />`) is already expanded into real DOM elements — **zero config**.
2. `scanDomForSkeleton()` runs synchronously inside `useIsomorphicLayoutEffect` (and skips redundant updates via `areSkeletonRectsEqual`):
   - **Card Containers**: container elements (`div`, `article`, `section`, `li`, etc.) with a non-transparent background, border width > 0, or `box-shadow` are emitted as `role: 'card'` (`zIndex: 1`), and their children are still scanned.
   - **Media**: `img`, `svg`, `video`, `canvas`, `picture`, `role="img"` become `role: 'media'` matching computed `width`, `height`, and `borderRadius`.
   - **Controls & Badges**: `button`, `input`, `textarea`, `select`, button-like links, and pill/badge leaf elements become `role: 'control'`.
   - **UI kits**: fields, avatars and tags that MUI, Ant Design and others put together from several elements are recognised by their shape, never by class names. A `button` that looks like text (tab, accordion title, column name) is scanned like text.
   - **Tables**: the lines and backgrounds of rows and cells become `sections` of the card around the table, or of a transparent card (`isFrame`). Equal cells next to each other share one section, so long tables stay cheap to draw.
   - **Text Lines**: reuses a single `Range` (`range.getClientRects()`) to measure bounding boxes **per rendered text line**, propagates block `groupKey` top-down (no upward ancestor walks), then `mergeInlineTextRects()` merges adjacent inline spans (`<span>Hello <b>World</b></span>`) within the same block group using strict two-phase line banding.
   - **Web components** (`shadow.ts`): inside an open shadow root the scan follows the flat tree, with slotted content in the place of its `<slot>`. Outside of one it walks the plain DOM, so other pages do not pay for it.
   - **Clipping** (`clip.ts`): bones are cut off at the edges of ancestors with `overflow`, like the content. Elements completely outside of them are skipped with everything inside.
3. Active observers during loading (`observe.ts`, shared by React and vanilla):
   - `ResizeObserver` tracks element dimensions and re-scans via frame-throttled `requestAnimationFrame` only when width/height actually changes by `>= 0.5px`.
   - After five scans in a row, each one is followed by a rest nine times as long (500ms at most), so content that changes in every frame does not have everything measured in every frame. The last change is always scanned.
   - An element that was removed without ending its skeleton is let go: the listeners on the page stop until it is back.
   - `MutationObserver`, `transitionend` (on `contentEl`), capture-phase `load`, and `document.fonts.ready` (only when `fonts.status !== 'loaded'`) keep overlay positions in sync with style changes, image loads, and webfont swaps.
   - Open shadow roots found by the scan are observed too, because changes inside of them do not reach an observer outside.
4. Shimmer Rendering:
   - `.autoskel-shimmer::after` animates `transform: translate3d(-100%, 0, 0)` → `translate3d(100%, 0, 0)` (compositor-only, zero CPU repaint) with `contain: layout style paint` on overlay & bones.
   - Every running animation still costs time in each frame the page itself renders. So there is one for all bones and not one for each: `pulse` fades `.autoskel-bones`, the element around them, and the shimmer is an element over them with a `clip-path` in the shape of all bones (`sweep.ts`). Bones on colored cards have their own highlight color, so each color gets one.
   - With `forced-colors` the browser replaces every background, so bones switch to a system color.
5. SSR, Hydration, Next.js App Router & React Compiler:
   - All React component/hook/context modules carry `'use client';` at line 1 so Server Components can import `<AutoSkeleton>`, `<SkeletonRepeat>`, and `<SkeletonPlaceholder>` directly (Next.js still SSRs `'use client'` components!).
   - Pure utility/constant modules (`presets.ts`, `styles.ts`, `types.ts`, `scanner.ts`, and barrel `index.ts`) intentionally omit `'use client'` so Server Components (e.g. `app/layout.tsx`) can import `SKELETON_CSS`, `STYLE_ATTR`, and `SHADCN_THEME` directly.
   - Zero `ref.current` reads/writes during render, primitive-field memoization for `theme` overrides, memoized `SkeletonOverlay`, and byte-identical SSR/hydration markup.
6. Partial skeletons (`data-skeleton="keep"`, `cover.ts`):
   - `opacity` and `inert` on a parent cannot be undone by a child. So when something is kept, its ancestors stay visible and the largest parts next to that path are hidden one by one. Without `keep`, the wrapper is hidden as a whole, as described above.
   - A card with kept content is not drawn again. Only its hidden header or footer is, inside a transparent frame that clips it to the card's corners.
   - Cost follows what is kept, not the size of the page: ancestors are visited once, hidden parts are marked at their top element only, the marks are updated only when elements or `data-skeleton` change, and mutations inside kept content are skipped. A `ResizeObserver` on kept elements catches the ones that move other content.
7. Remembered layouts (`remember`, `layout.ts`):
   - The loaded content is scanned once it has settled, in an idle callback, and its bones are kept in `localStorage`. While loading they replace the scan, and the content gets the remembered height and margins.
   - Bones have absolute positions and computed colors. So a layout is only used in about the same content and window width, and in the same color scheme. Otherwise the sample data is scanned.
8. Without React (`@rizrmdhn/autoskel-web/vanilla`):
   - `createSkeleton(element)` shares the scanner and CSS, but has its own small renderer. It never moves the page's nodes: it hides the element's children, appends one overlay, and undoes both on `stop()`.
   - It only imports `@rizrmdhn/autoskel-core/utils`, the part of core without React. A test walks its imports to keep it that way.
   - The Vue directive (`./vue`) and Svelte attachment (`./svelte`) are thin layers on top. `binding.ts` keeps one skeleton per element between updates, and only starts a new one when an option changed.

---

## 4. React Native & Uniwind Strategy (`@rizrmdhn/autoskel-native`)

React Native has no DOM or `getComputedStyle()`, so `@rizrmdhn/autoskel-native` combines these mechanisms:

1. **Preserve Native Layout Containers**:
   - For `View` / `ScrollView` containers with children, `transformNativeTree` **forwards `className` (Uniwind) and `style` (`StyleSheet` / inline) untouched** while disabling interaction (`pointerEvents="none"`). Yoga and Uniwind continue handling `flex-col md:flex-row`, `gap-*`, `p-*`, and `dark:` natively.
2. **Hook-Safe Uniwind Adapter (`createUniwindAdapter`)**:
   - Returns `{ StyleResolver }`, a React component that calls Uniwind's official `useResolveClassNames(className ?? '')` **unconditionally at top level** (100% Rules of Hooks & React Compiler compliant — never called inside loops, conditionals, or `try/catch`).
   - Pass `styleAdapter={uniwind}` to `<AutoSkeleton>` so it flows automatically through `NativeRuntimeProvider` to both transformed trees and `Skel.*` primitives.
   - When the Uniwind hook is not provided, `parseUniwindClassHints()` provides a cached (bounded Map) and frozen fallback so demos, Storybook, and unit tests run safely without crashing.
3. **Shared bones (`resolved.tsx`)**: the tree transform and `Skel.*` find elements in different ways, but draw them with the same components, which read the `className` and pick the bone.
4. **Text & Control Measurement (`MeasuredTextBone`, `MeasuredControlBone`)**:
   - Outer wrappers receive only layout props (`extractLayoutStyle` + `extractLayoutClassNames`) while inner hidden elements receive `className` and `INNER_HIDDEN_STYLE` (`opacity: 0` + zeroed margins) so background/padding/margins never double up.
   - On `onLayout` (stabilized via functional `setLayout` with `< 0.5px` tolerance), line count is derived from `layout.height / lineHeight` (respecting `numberOfLines` or explicit `skeletonLines`).
5. **Shared Animation Driver & `Skel.*` Primitives**:
   - `<AutoSkeleton>` owns a single shared `Animated.Value` + `Animated.loop` (dispatched via `NativeRuntimeProvider`) so dozens of bones animate synchronously with minimal bridge overhead, resetting cleanly to `opacity: 1` when stopped.
   - The native driver still updates every animated view in every frame, also those outside of the screen. So twice per second `nearScreen.ts` measures the bones, and the ones more than one screen away stand still (React Native 0.82+). The first check is after half a second, so short loads do not pay for it.
   - `fadeDuration`: bones are replaced by the real components, so `FadeLayer` measures them in `getSnapshotBeforeUpdate`, just before they are removed, and fades copies out in an absolute layer after the content. Needs refs with a synchronous `getBoundingClientRect` (React Native 0.82+).
   - Drop-in `Skel.View`, `Skel.Text`, `Skel.Image`, `Skel.Pressable`, `Skel.TouchableOpacity`, and `Skel.TextInput` primitives split a lightweight outer shell (`useSkeletonLoading()`) from loading-only inner components (`useNativeRuntime()`), keeping idle renders fast.
   - Optional `renderShimmer` prop flows through context for `react-native-reanimated` + `LinearGradient`.

---

## 5. Solving the 3 Major Challenges

| Challenge | Solution in `@rizrmdhn/autoskel` |
| --- | --- |
| **1. Custom components as black boxes** | Automatically expanded in the DOM on Web. On React Native, handled via `Skel.*` + `SkeletonContext` (no Babel plugin required). |
| **2. Empty data (`[]` / `undefined`) while loading** | Use `<SkeletonRepeat count={3} template={<Item />}>` for lists and `data-skeleton-lines="3"` (Web) / `skeletonLines={3}` (RN) for empty text. |
| **3. Interaction & Accessibility** | Web: `aria-busy="true"`, `role="status"`, hidden wrapper marked `aria-hidden="true"` + `inert`, and `@media (prefers-reduced-motion: reduce)`. RN: a labelled, absolutely positioned status `View` next to the content (a wrapper would change the layout), bones and sample text `aria-hidden`, `pointerEvents="none"`, controls `disabled={true}`, and the fade stops with Reduce Motion. `loadedMessage`: Web adds a live region inside the wrapper after loading and fills it 100 ms later, RN uses `AccessibilityInfo`. |

---

## 6. shadcn/ui (Web) & React Native Reusables Integration

**shadcn/ui** users can drop `<AutoSkeleton>` around their existing UI with zero component edits because `@rizrmdhn/autoskel-web` understands standard shadcn/ui `data-slot` attributes (Tailwind v4):

- **Out-of-the-box `data-slot` detection:**
  - `data-slot="card"` → always emits `role: 'card'` (`zIndex: 1`), then continues scanning `card-header`, `card-content`, and `card-footer`.
  - `data-slot="avatar"` → emitted as a single `role: 'media'` leaf bone without recursing, so `<AvatarFallback>AR</AvatarFallback>` never leaks stray text bones.
  - `data-slot="button"`, `badge`, `input`, `textarea`, `select-trigger`, `checkbox`, `switch`, `slider`, `progress`, `tabs-trigger` → emitted as `role: 'control'` (including `<Button asChild><a ...>` even when rendered as an `<a>`).
  - `data-slot="separator"` (or `role="separator"`) → skipped so 1px hairline dividers don't turn into thick shimmer blocks.
  - `data-slot="skeleton"` → emitted as a single `role: 'block'` bone.
- **Theme & Dark Mode Sync (`SHADCN_THEME`) + Tailwind v4 `oklch()`:**
  - Pass `theme={SHADCN_THEME}` to bind directly to shadcn CSS variables (`--muted`, `--foreground`, `--card`, `--border`) using `color-mix(in oklab, var(--muted, #e2e8f0) 86%, var(--foreground, #0f172a))` so shimmer contrast stays visible across `:root`, `.dark`, and custom variants (such as `.warm`) even when `--muted === --accent`.
  - `isTransparentColor()` supports CSS Color 4 syntax (`oklch(...)`, `oklab(...)`, `lch(...)`, `lab(...)`, `color(...)`) with numeric, percentage, and `none` alpha (`/ <alpha>`).
- **Radix Portal Caveat (`Dialog`, `Sheet`, `Popover`, `DropdownMenu`):**
  - Portals mount directly into `document.body`, outside any ancestor `<AutoSkeleton>`. Place `<AutoSkeleton>` **inside** `<DialogContent>` or `<SheetContent>` for modal/drawer content.
- **React Native (`react-native-reusables` / shadcn RN):**
  - Since components live in your own `components/ui/*` folder, swapping their primitives to `Skel.*` once enables automatic skeletons across the entire app without a Babel plugin.

---

## 7. Phase 2 Roadmap

1. **Optional Babel Plugin (RN Zero-Config)**: `@rizrmdhn/autoskel-native/babel` marks app files with `@jsxImportSource`, and the runtime in `packages/native/src/jsx` swaps `View`/`Text`/`Image` and controls for `Skel.*` when elements are created. `node_modules` is left alone, because React Native ships JSX itself. Packages in the `packages` option use the runtime in `jsx/packages`, which swaps text and images but keeps containers.
2. **Layout Snapshots**: `remember` on the web `<AutoSkeleton>` records the layout at runtime. Recording it during development, so the first visit has one too, is still open.
3. **Auto-Skip & Heuristic Presets**: curated detection presets for popular UI kits (shadcn/ui, Radix, MUI, React Native Paper) and small decorative SVG icons.
