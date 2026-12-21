# Arsitektur `@autoskel` — Cross-Platform Auto-Skeleton Generator

Dokumen ini menjelaskan **pendekatan yang direkomendasikan**, rancangan arsitektur monorepo, strategi Web vs React Native (Tailwind CSS, Vanilla CSS, Uniwind, & manual `StyleSheet`), serta solusi untuk edge case utama.

---

## 1. Pendekatan yang Direkomendasikan

**Rekomendasi:** **Hybrid Layout-Preserving Architecture** (*DOM-Scanned Overlay di Web* + *Hybrid Tree Transform & Context Primitives di React Native*).

Prinsip utamanya: **jangan pernah menulis ulang parser CSS, Tailwind, atau layout engine Yoga.** Biarkan layout engine asli (Browser CSS untuk Web, dan Yoga + Uniwind untuk React Native) menghitung seluruh ukuran, `flex`, `grid`, breakpoint responsif (`sm:`, `md:`, `@media`), margin, padding, dan dark mode.

| Pendekatan | Tailwind & Vanilla CSS | Responsive Breakpoint | Custom Component | React Native + Uniwind | Kompleksitas |
| --- | --- | --- | --- | --- | --- |
| **Parser CSS/Tailwind sendiri** | Rapuh (edge case `grid`, `calc()`, `@container`) | Sulit akurat | Tidak tembus tanpa AST | Sulit | Sangat tinggi |
| **Pure `React.Children` cloning** | Terbatas | Bergantung style prop | **Gagal** (black box) | Bisa, tapi dangkal | Rendah |
| **Hybrid Layout-Preserving (Direkomendasikan)** | **100% Native** | **100% Akurat (`ResizeObserver` / `onLayout`)** | Web: otomatis lewat DOM; RN: `Skel.*` + opsi Babel Phase 2 | **Didukung penuh** (container mempertahankan `className` & `style`) | Menengah & maintainable |

---

## 2. Diagram Arsitektur Sistem

```mermaid
flowchart TD
    Core["@autoskel/core\n(Types, Theme, Card Chrome Heuristic,\nInline Text Merge, SkeletonRepeat, Context)"]

    Web["@autoskel/web\n(DOM Scanner + Range.getClientRects()\n+ ResizeObserver + MutationObserver + CSS Shimmer)"]
    Native["@autoskel/native\n(Tree Transformer + MeasuredTextBone via onLayout\n+ Skel.* Context Primitives + Animated)"]
    Uniwind["Uniwind Adapter\ncreateUniwindAdapter(useResolveClassNames)"]

    TW["Web: Tailwind CSS / CSS Modules / Inline"]
    VC["Web: Vanilla CSS & @media Queries"]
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

Struktur workspace pada Proof of Concept ini:

- `packages/core` (`@autoskel/core`): logika netral platform — deteksi warna transparan & card chrome, penggabungan rect teks inline per blok (`mergeInlineTextRects`), sintesis baris teks kosong (`synthesizeTextLines`), tema light/dark, `SkeletonProvider`, `SkeletonRepeat`, `SkeletonPlaceholder`.
- `packages/web` (`@autoskel/web`): `<AutoSkeleton>` untuk React Web dengan DOM scanning otomatis, zero-CLS, dan CSS shimmer/pulse (`prefers-reduced-motion` aman).
- `packages/native` (`@autoskel/native`): `createNativeAutoSkeleton` (plus entry `./react-native`), `createUniwindAdapter`, fallback parser ringan `parseUniwindClassHints`, `MeasuredTextBone`, `MeasuredControlBone`, dan komponen drop-in `Skel.View`, `Skel.Text`, `Skel.Image`, `Skel.Pressable`.
- `apps/web-demo`: demo interaktif Vite + React + Tailwind CSS v4 + Vanilla CSS murni lengkap dengan Live DOM Scanner Inspector dan preview kode React Native + Uniwind.

---

## 3. Pipeline Web (`@autoskel/web`)

1. Saat `loading={true}`, `children` tetap dirender di dalam wrapper `.autoskel-content-hidden` (`opacity: 0; pointer-events: none; user-select: none; aria-hidden="true"; inert`).
   - Layout engine browser otomatis memproses **Tailwind CSS, Vanilla CSS, CSS Modules, inline style, dan semua media query**.
   - Elemen custom component apa pun (`<MetricCard />`, `<ProductCard />`) sudah terbuka menjadi DOM nyata — **zero-config**.
2. `scanDomForSkeleton()` berjalan sinkron di `useLayoutEffect`:
   - **Card Container**: elemen seperti `div`, `article`, `section`, `li`, dll. yang punya background non-transparan, border > 0, atau `box-shadow` -> dicatat sebagai `role: 'card'` (`zIndex: 1`), lalu anak-anaknya tetap di-scan.
   - **Media**: `img`, `svg`, `video`, `canvas`, `picture`, `role="img"` -> `role: 'media'` mengikuti `width`, `height`, dan `borderRadius` terhitung.
   - **Controls & Badges**: `button`, `input`, `textarea`, `select`, link mirip tombol, serta pill/badge leaf -> `role: 'control'`.
   - **Text Lines**: `document.createRange()` + `range.getClientRects()` mengukur bounding box **per baris teks**, lalu `mergeInlineTextRects()` menggabungkan teks inline sebaris (`<span>Halo <b>Dunia</b></span>`) berdasarkan `groupKey` blok terdekat sehingga kolom grid terpisah tidak pernah menyatu.
3. Observer aktif saat loading:
   - `ResizeObserver` memindai ulang otomatis ketika lebar layar/container berubah (teks yang tadinya 1 baris lalu wrap jadi 2 baris langsung menyesuaikan!).
   - `MutationObserver` & `document.fonts.ready` memastikan perubahan class/style atau loading font ikut memperbarui posisi skeleton.
   - Semua pemindaian di-batch melalui `requestAnimationFrame`.
4. SSR Safety: seluruh akses `window`/`document` dijaga guard sehingga aman di Next.js/Remix.

---

## 4. Strategi React Native & Uniwind (`@autoskel/native`)

React Native tidak memiliki DOM atau `getComputedStyle()`, sehingga `@autoskel/native` menggabungkan 3 mekanisme:

1. **Pertahankan Container Layout Asli**:
   - Pada `View`/`ScrollView` yang memiliki children, `transformNativeTree` **meneruskan `className` (Uniwind) dan `style` (`StyleSheet`/inline) secara utuh** dan menonaktifkan interaksi (`pointerEvents="none"`). Dengan begitu `flex-col md:flex-row`, `gap-*`, `p-*`, dan `dark:` tetap dihitung Yoga & Uniwind secara native.
2. **Adapter Uniwind (`createUniwindAdapter`)**:
   - Membungkus hook resmi `useResolveClassNames` milik Uniwind untuk mengekstrak `borderRadius`, `backgroundColor`, `width`, `height`, `fontSize`, dan `lineHeight` secara presisi.
   - Hasil resolusi `className` digabung dengan `StyleSheet.flatten(props.style)`.
   - Jika hook Uniwind tidak dipasok, tersedia fallback ringan `parseUniwindClassHints()` agar demo, Storybook, atau unit test tetap berjalan tanpa crash.
3. **Pengukuran Teks via `onLayout` (`MeasuredTextBone`)**:
   - Elemen `Text` asli tetap dipasang secara transparan (`opacity: 0`) agar Yoga menghitung wrap baris responsifnya.
   - Saat `onLayout` terpanggil, jumlah baris dihitung dari `layout.height / lineHeight` (dengan menghormati `numberOfLines` atau override `skeletonLines`).
4. **Menembus Custom Component (`Skel.*` + `SkeletonContext`)**:
   - Karena elemen React seperti `<ProductCard />` bersifat *black box* di element tree React Native, disediakan komponen drop-in `Skel.View`, `Skel.Text`, `Skel.Image`, dan `Skel.Pressable` yang otomatis membaca `useSkeleton()` dari `<AutoSkeleton>` induk.
   - Animasi default memakai `Animated` bawaan RN (zero dependency) dengan opsi prop `renderShimmer` untuk integrasi `react-native-reanimated` + `LinearGradient`.

---

## 5. Solusi untuk 3 Tantangan Utama

| Tantangan | Solusi di `@autoskel` |
| --- | --- |
| **1. Custom Component sebagai Black Box** | Di Web otomatis terbuka di DOM. Di React Native diselesaikan dengan `Skel.*` + `SkeletonContext` (tanpa wajib Babel plugin). |
| **2. Data Masih Kosong (`[]` / `undefined`) Saat Loading** | Gunakan `<SkeletonRepeat count={3} fallback={realList}>` untuk list dan `data-skeleton-lines="3"` (Web) / `skeletonLines={3}` (RN) untuk teks kosong. |
| **3. Interaksi & Aksesibilitas** | Web: `aria-busy="true"`, `role="status"`, wrapper hidden diberi `aria-hidden="true"` + `inert`, serta `@media (prefers-reduced-motion: reduce)`. RN: `pointerEvents="none"`, `accessible={false}`, `importantForAccessibility="no"`, tombol `disabled={true}`. |

---

## 6. Integrasi dengan shadcn/ui (Web) & React Native Reusables

Pengguna **shadcn/ui** bisa langsung memakai `<AutoSkeleton>` tanpa modifikasi komponen UI mereka karena `@autoskel/web` membaca atribut `data-slot` standar shadcn/ui (Tailwind v4):

- **Deteksi `data-slot` otomatis (out-of-the-box):**
  - `data-slot="card"` -> selalu terdeteksi sebagai `role: 'card'` (`zIndex: 1`), lalu isi `card-header`, `card-content`, dan `card-footer` tetap di-scan.
  - `data-slot="avatar"` -> diperlakukan sebagai satu bone `role: 'media'` utuh tanpa rekursi, sehingga `<AvatarFallback>RP</AvatarFallback>` tidak menghasilkan bone teks liar.
  - `data-slot="button"`, `badge`, `input`, `textarea`, `select-trigger`, `checkbox`, `switch`, `slider`, `progress`, `tabs-trigger` -> diperlakukan sebagai `role: 'control'` (termasuk `<Button asChild><a ...>` meski tag DOM-nya `<a>`).
  - `data-slot="separator"` (atau `role="separator"`) -> di-skip agar divider 1px tidak berubah menjadi bone tebal.
  - `data-slot="skeleton"` -> diperlakukan sebagai `role: 'block'` tunggal.
- **Sinkronisasi Tema & Dark Mode (`SHADCN_THEME`) + Tailwind v4 `oklch()`:**
  - Gunakan `theme={SHADCN_THEME}` agar skeleton otomatis mengikuti CSS variables shadcn (`--muted`, `--accent`, `--card`, `--border`) baik di light maupun dark mode.
  - `isTransparentColor()` mendukung sintaks CSS Color 4 (`oklch(...)`, `oklab(...)`, `lch(...)`, `lab(...)`, `color(...)`) dengan alpha `/ <alpha>`.
- **Catatan Radix Portal (`Dialog`, `Sheet`, `Popover`, `DropdownMenu`):**
  - Portal dirender langsung ke `document.body`, di luar container `<AutoSkeleton>` induk. Untuk halaman/konten di dalam modal, bungkus `<AutoSkeleton>` **di dalam** `<DialogContent>` atau `<SheetContent>`.
- **React Native (`react-native-reusables` / shadcn RN):**
  - Karena komponen di-copy ke `components/ui/*`, cukup ganti primitive di dalam `components/ui/*` sekali ke `Skel.*` untuk mendapatkan auto-skeleton di seluruh aplikasi tanpa wajib memakai Babel plugin.

---

## 7. Roadmap Phase 2 (Menuju Production Package)

1. **Optional Babel / Metro Plugin (RN Zero-Config)**: transform otomatis `View`/`Text`/`Image` di dalam file komponen tertentu menjadi versi context-aware sehingga user tidak perlu mengganti ke `Skel.*`.
2. **Dev-Time Layout Snapshot Generator**: merekam struktur layout & breakpoint (JSON) saat mode dev ketika data sudah tersedia, lalu merendernya di production saat state loading bahkan ketika data masih `null` total.
3. **Plugin Animasi GPU Shimmer untuk RN**: adapter resmi `@autoskel/native-reanimated` memakai `react-native-reanimated` + `react-native-linear-gradient` untuk shimmer 60/120fps.
4. **Auto-Skip & Heuristic Presets**: preset aturan deteksi untuk library UI populer (shadcn/ui, Radix, MUI, React Native Paper) dan elemen SVG icon kecil.
