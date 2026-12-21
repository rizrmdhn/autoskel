# autoskel

Cross-platform auto-skeleton generator yang membaca layout dan responsive breakpoint langsung dari layout engine asli (**Browser DOM** di Web & **Yoga + Uniwind** di React Native) — tanpa menulis parser CSS atau Tailwind sendiri.

- **React Web (`@autoskel/web`)**: mendukung **Tailwind CSS**, **Vanilla CSS**, CSS Modules, inline style, dan **shadcn/ui** (`data-slot`, `SHADCN_THEME`, `oklch()`).
- **React Native (`@autoskel/native`)**: mendukung **Uniwind** (`className` tetap diteruskan ke Yoga + adapter `useResolveClassNames`) maupun **`StyleSheet.create` / inline style manual**.
- **Core (`@autoskel/core`)**: deteksi card chrome, penggabungan inline text rect per blok, sintesis baris teks kosong, tema light/dark/shadcn, `SkeletonProvider`, `SkeletonRepeat`, dan `SkeletonPlaceholder`.

Arsitektur lengkap dan perbandingan pendekatan tersedia di [ARCHITECTURE.md](./ARCHITECTURE.md).

## Workspace Packages

| Package | Path | Deskripsi |
| --- | --- | --- |
| `@autoskel/core` | `packages/core` | Utilitas netral platform, theme preset, context, dan `SkeletonRepeat` |
| `@autoskel/web` | `packages/web` | `<AutoSkeleton>` berbasis DOM scanning, `ResizeObserver`, `data-slot` shadcn/ui, dan CSS shimmer/pulse |
| `@autoskel/native` | `packages/native` | `createNativeAutoSkeleton`, adapter Uniwind, `MeasuredTextBone` (`onLayout`), dan primitive `Skel.*` |
| `web-demo` | `apps/web-demo` | Demo interaktif Vite + Tailwind CSS v4 + Pure Vanilla CSS (container queries + slider lebar live) |

## Contoh Singkat

### React Web (Tailwind / Vanilla CSS / shadcn/ui)

```tsx
import { AutoSkeleton, SHADCN_THEME, SkeletonRepeat } from '@autoskel/web';

export function Dashboard({ isLoading, items }: Props) {
  return (
    <AutoSkeleton loading={isLoading} theme={SHADCN_THEME} animation="shimmer">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <SkeletonRepeat
          count={3}
          fallback={items.map((item) => <ProductCard key={item.id} item={item} />)}
        >
          {() => <ProductCard item={placeholderItem} />}
        </SkeletonRepeat>
      </div>
    </AutoSkeleton>
  );
}
```

### React Native (Uniwind & StyleSheet Manual)

```tsx
import { useResolveClassNames } from 'uniwind';
import { AutoSkeleton, Skel, createUniwindAdapter } from '@autoskel/native/react-native';

const uniwind = createUniwindAdapter(useResolveClassNames);

export function FeedScreen({ isLoading }: { isLoading: boolean }) {
  return (
    <AutoSkeleton loading={isLoading} resolveClassName={uniwind.resolveClassName}>
      <Skel.View className="flex-col md:flex-row gap-4 p-4 rounded-2xl bg-white">
        <Skel.Image className="w-16 h-16 rounded-full" />
        <Skel.Text skeletonLines={2} className="text-base font-semibold">
          Judul Produk
        </Skel.Text>
      </Skel.View>
    </AutoSkeleton>
  );
}
```

## Development

```bash
pnpm install
pnpm dev:web     # Jalankan demo interaktif
pnpm build       # Build @autoskel/core, @autoskel/web, @autoskel/native, dan apps/web-demo
pnpm typecheck   # Typecheck seluruh workspace (jalankan setelah build)
pnpm test        # Jalankan unit & integration tests (Vitest)
```
