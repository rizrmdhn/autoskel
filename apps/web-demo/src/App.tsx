import { useMemo, useState } from 'react';
import {
  AutoSkeleton,
  SkeletonRepeat,
  type SkeletonAnimation,
  type SkeletonColorScheme,
  type SkeletonRect,
} from '@autoskel/web';

type DemoTab = 'tailwind' | 'vanilla' | 'native';
type PreviewMode = 'full' | 'custom';

const AVATAR_SVG =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><rect width="80" height="80" rx="40" fill="#3b82f6"/><circle cx="40" cy="31" r="14" fill="#dbeafe"/><path d="M16 68c4-14 14-20 24-20s20 6 24 20" fill="#dbeafe"/></svg>`,
  );

const BANNER_SVG =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 220"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#2563eb"/><stop offset="100%" stop-color="#0ea5e9"/></linearGradient></defs><rect width="480" height="220" fill="url(#g)"/><circle cx="380" cy="60" r="42" fill="rgba(255,255,255,0.22)"/><path d="M0 175 L120 110 L240 165 L350 95 L480 155 L480 220 L0 220Z" fill="rgba(255,255,255,0.18)"/></svg>`,
  );

const PRODUCTS = [
  {
    id: 1,
    title: 'Mechanical Keyboard 75%',
    category: 'Peripherals',
    price: 'Rp 1.450.000',
    desc: 'Layout ringkas gasket-mount dengan switch tactile linear dan konektivitas tri-mode wireless.',
  },
  {
    id: 2,
    title: 'Studio Monitor Headphones',
    category: 'Audio',
    price: 'Rp 2.190.000',
    desc: 'Respons frekuensi flat untuk editing audio, dilengkapi earpad memory foam nyaman seharian.',
  },
  {
    id: 3,
    title: 'USB-C 4K Docking Hub',
    category: 'Accessories',
    price: 'Rp 890.000',
    desc: 'Dual display HDMI 60Hz, power delivery 100W, gigabit ethernet, serta pembaca kartu SD cepat.',
  },
];

const METRICS = [
  { label: 'Active Users', value: '14.820', trend: '+12.4%' },
  { label: 'Conversion', value: '4.68%', trend: '+0.8%' },
  { label: 'Revenue (MRR)', value: 'Rp 128 jt', trend: '+18.2%' },
];

// Deep custom React components — zero skeleton logic needed inside them on Web!
function MetricCard({
  label,
  value,
  trend,
  dark,
}: {
  label: string;
  value: string;
  trend: string;
  dark: boolean;
}) {
  return (
    <article
      className={`min-w-0 rounded-2xl border p-5 shadow-sm transition-colors ${
        dark ? 'border-slate-700 bg-slate-900 text-slate-100' : 'border-slate-200 bg-white text-slate-900'
      }`}
    >
      <p className={`text-xs font-medium uppercase tracking-wide ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
        {label}
      </p>
      <div className="mt-3 flex flex-wrap items-baseline justify-between gap-2">
        <span className="min-w-0 text-2xl font-bold">{value}</span>
        <span
          className={`inline-flex shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
            dark ? 'bg-emerald-950 text-emerald-300' : 'bg-emerald-50 text-emerald-700'
          }`}
        >
          {trend}
        </span>
      </div>
    </article>
  );
}

function ProductCard({
  title,
  category,
  price,
  desc,
  dark,
}: {
  title: string;
  category: string;
  price: string;
  desc: string;
  dark: boolean;
}) {
  return (
    <article
      className={`flex min-w-0 flex-col gap-4 rounded-2xl border p-4 shadow-sm ${
        dark ? 'border-slate-700 bg-slate-900 text-slate-100' : 'border-slate-200 bg-white text-slate-900'
      }`}
    >
      <img
        src={BANNER_SVG}
        alt={title}
        className="h-36 w-full rounded-xl object-cover"
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span
          className={`inline-flex shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${
            dark ? 'bg-blue-950 text-blue-300' : 'bg-blue-50 text-blue-700'
          }`}
        >
          {category}
        </span>
        <span className="text-sm font-bold">{price}</span>
      </div>
      <div className="min-w-0">
        <h3 className="text-base font-semibold leading-snug">{title}</h3>
        <p className={`mt-1.5 text-sm leading-relaxed ${dark ? 'text-slate-400' : 'text-slate-600'}`}>
          {desc}
        </p>
      </div>
      <div className="mt-auto flex flex-wrap items-center gap-3 pt-1">
        <img
          src={AVATAR_SVG}
          alt="Seller"
          className="h-8 w-8 shrink-0 rounded-full"
        />
        <button
          type="button"
          className="ml-auto rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
        >
          Lihat Detail
        </button>
      </div>
    </article>
  );
}

const RN_CODE_EXAMPLE = `import { useResolveClassNames } from 'uniwind';
import { StyleSheet } from 'react-native';
import { AutoSkeleton, Skel, createUniwindAdapter } from '@autoskel/native/react-native';

// Adapter opsional agar Uniwind className (rounded-*, text-*, bg-*) akurat 100%
const uniwind = createUniwindAdapter(useResolveClassNames);

export function ProductCard({ item }: { item: Product }) {
  return (
    // Custom component memakai Skel.* agar context loading menembus ke dalam
    <Skel.View className="flex-col md:flex-row gap-4 p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200">
      <Skel.Image source={{ uri: item.image }} className="w-16 h-16 rounded-full" />
      <Skel.View className="flex-1 gap-2">
        <Skel.Text className="text-lg font-bold text-slate-900 dark:text-white">
          {item.title}
        </Skel.Text>
        <Skel.Text numberOfLines={2} className="text-sm text-slate-500">
          {item.description}
        </Skel.Text>
      </Skel.View>
      <Skel.Pressable style={styles.cta}>
        <Skel.Text style={styles.ctaLabel}>Beli</Skel.Text>
      </Skel.Pressable>
    </Skel.View>
  );
}

export function FeedScreen({ isLoading, items }: Props) {
  return (
    <AutoSkeleton
      loading={isLoading}
      resolveClassName={uniwind.resolveClassName}
      colorScheme="light"
    >
      <ProductCard item={items[0]} />
    </AutoSkeleton>
  );
}

const styles = StyleSheet.create({
  cta: { backgroundColor: '#2563eb', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 10 },
  ctaLabel: { color: '#fff', fontSize: 13, fontWeight: '600' },
});`;

function getWidthLabel(width: number): string {
  if (width < 576) return 'Mobile';
  if (width < 896) return 'Tablet';
  return 'Desktop';
}

export function App() {
  const [loading, setLoading] = useState(true);
  const [animation, setAnimation] = useState<SkeletonAnimation>('shimmer');
  const [colorScheme, setColorScheme] = useState<SkeletonColorScheme>('light');
  const [tab, setTab] = useState<DemoTab>('tailwind');
  const [previewMode, setPreviewMode] = useState<PreviewMode>('full');
  const [customWidth, setCustomWidth] = useState<number>(720);
  const [rects, setRects] = useState<SkeletonRect[]>([]);

  const dark = colorScheme === 'dark';

  const stats = useMemo(() => {
    const counts = { card: 0, text: 0, media: 0, control: 0, block: 0 };
    for (const r of rects) {
      if (r.role === 'card') counts.card += 1;
      else if (r.role === 'text') counts.text += 1;
      else if (r.role === 'media') counts.media += 1;
      else if (r.role === 'control') counts.control += 1;
      else counts.block += 1;
    }
    return counts;
  }, [rects]);

  const activeButtonClass = dark
    ? 'bg-slate-100 text-slate-900'
    : 'bg-slate-900 text-white';
  const inactiveButtonClass = dark
    ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
    : 'bg-slate-100 text-slate-600 hover:bg-slate-200';

  const selectPreset = (preset: 'full' | 1024 | 720 | 375) => {
    if (preset === 'full') {
      setPreviewMode('full');
    } else {
      setPreviewMode('custom');
      setCustomWidth(preset);
    }
  };

  return (
    <div
      className={`min-h-screen overflow-x-hidden transition-colors ${
        dark ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'
      }`}
    >
      <div className="mx-auto max-w-6xl px-3 py-5 sm:px-6 sm:py-8">
        <header className="mb-6 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div className="min-w-0">
            <span className="inline-flex rounded-full bg-blue-600/10 px-3 py-1 text-xs font-semibold text-blue-600">
              @autoskel PoC • Hybrid Layout-Preserving
            </span>
            <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
              Auto Skeleton Generator Demo
            </h1>
            <p className={`mt-1 text-sm ${dark ? 'text-slate-400' : 'text-slate-600'}`}>
              Membaca layout &amp; responsive breakpoint langsung dari Browser DOM / Yoga + Uniwind.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setLoading((v) => !v)}
              className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
                loading
                  ? 'bg-blue-600 text-white hover:bg-blue-700'
                  : 'bg-emerald-600 text-white hover:bg-emerald-700'
              }`}
            >
              {loading ? 'Mode: Skeleton (Loading)' : 'Mode: Konten Asli'}
            </button>

            <select
              value={animation}
              onChange={(e) => setAnimation(e.target.value as SkeletonAnimation)}
              className={`rounded-lg border px-3 py-2 text-sm ${
                dark ? 'border-slate-700 bg-slate-900 text-slate-100' : 'border-slate-300 bg-white text-slate-900'
              }`}
              aria-label="Animation"
            >
              <option value="shimmer">Shimmer</option>
              <option value="pulse">Pulse</option>
              <option value="none">Static</option>
            </select>

            <button
              type="button"
              onClick={() => setColorScheme((s) => (s === 'light' ? 'dark' : 'light'))}
              className={`rounded-lg border px-3 py-2 text-sm font-medium ${
                dark ? 'border-slate-700 bg-slate-900 text-slate-100' : 'border-slate-300 bg-white text-slate-900'
              }`}
            >
              {dark ? 'Light Theme' : 'Dark Theme'}
            </button>
          </div>
        </header>

        {/* Controls Bar */}
        <div
          className={`mb-5 flex flex-col gap-4 rounded-2xl border p-4 lg:flex-row lg:items-center lg:justify-between ${
            dark ? 'border-slate-800 bg-slate-900' : 'border-slate-200 bg-white'
          }`}
        >
          <div className="flex flex-wrap gap-2">
            {(
              [
                ['tailwind', 'Tailwind CSS'],
                ['vanilla', 'Vanilla CSS'],
                ['native', 'React Native + Uniwind'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`rounded-lg px-3.5 py-1.5 text-sm font-semibold transition ${
                  tab === id
                    ? 'bg-blue-600 text-white'
                    : dark
                      ? 'text-slate-300 hover:bg-slate-800'
                      : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {tab !== 'native' && (
            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className={`mr-1 text-xs font-medium ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
                  Lebar Preview:
                </span>
                {(
                  [
                    ['full', 'Full'],
                    [1024, '1024px'],
                    [720, '720px'],
                    [375, '375px'],
                  ] as const
                ).map(([preset, label]) => {
                  const isActive =
                    preset === 'full'
                      ? previewMode === 'full'
                      : previewMode === 'custom' && customWidth === preset;
                  return (
                    <button
                      key={String(preset)}
                      type="button"
                      onClick={() => selectPreset(preset)}
                      className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                        isActive ? activeButtonClass : inactiveButtonClass
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2 sm:ml-2">
                <input
                  type="range"
                  min={320}
                  max={1152}
                  step={1}
                  value={previewMode === 'full' ? 1152 : customWidth}
                  onChange={(e) => {
                    setPreviewMode('custom');
                    setCustomWidth(Number(e.target.value));
                  }}
                  aria-label="Preview container width"
                  className="h-1.5 w-full min-w-[120px] max-w-[180px] cursor-pointer accent-blue-600"
                />
                <span
                  className={`shrink-0 rounded-md px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                    dark ? 'bg-slate-800 text-slate-200' : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {previewMode === 'full'
                    ? 'Full'
                    : `${customWidth}px • ${getWidthLabel(customWidth)}`}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Live Scan Inspector */}
        {tab !== 'native' && (
          <div
            className={`mb-5 flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-xl border px-4 py-2.5 text-xs ${
              dark ? 'border-slate-800 bg-slate-900/70 text-slate-300' : 'border-slate-200 bg-white text-slate-600'
            }`}
          >
            <strong className={dark ? 'text-slate-100' : 'text-slate-900'}>DOM Scanner Inspector:</strong>
            <span>Cards: <b>{stats.card}</b></span>
            <span>Text lines: <b>{stats.text}</b></span>
            <span>Media: <b>{stats.media}</b></span>
            <span>Controls / Badges: <b>{stats.control}</b></span>
            <span>Empty Blocks: <b>{stats.block}</b></span>
            <span className="ml-auto opacity-75">Total rects: {rects.length}</span>
          </div>
        )}

        {/* Active Demo Area (uses CSS container queries so slider/presets match real mobile/tablet layouts!) */}
        <div
          className={`@container mx-auto w-full ${
            previewMode === 'custom'
              ? dark
                ? 'rounded-2xl border border-dashed border-slate-700 p-3 sm:p-4'
                : 'rounded-2xl border border-dashed border-slate-300 p-3 sm:p-4'
              : ''
          }`}
          style={previewMode === 'custom' ? { maxWidth: `${customWidth}px` } : undefined}
        >
          {previewMode === 'custom' && tab !== 'native' && (
            <div className={`mb-3 flex items-center justify-between text-[11px] font-medium ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
              <span>Simulasi Container</span>
              <span className="tabular-nums">{customWidth}px • {getWidthLabel(customWidth)}</span>
            </div>
          )}

          {tab === 'tailwind' && (
            <AutoSkeleton
              loading={loading}
              animation={animation}
              colorScheme={colorScheme}
              onScan={setRects}
            >
              <div className="space-y-6">
                <div className="grid grid-cols-1 gap-4 @md:grid-cols-2 @2xl:grid-cols-3">
                  {METRICS.map((m) => (
                    <MetricCard key={m.label} {...m} dark={dark} />
                  ))}
                </div>

                <div className="flex flex-col gap-2 @xl:flex-row @xl:items-center @xl:justify-between">
                  <div className="min-w-0">
                    <h2 className="text-lg font-bold">Katalog Produk Populer</h2>
                    <p className={`text-sm ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
                      Saat loading, SkeletonRepeat mengulang template 3 kali meski data API masih kosong.
                    </p>
                  </div>
                  <span
                    data-skeleton="ignore"
                    className={`shrink-0 self-start rounded-md border px-2.5 py-1 text-xs font-medium @xl:self-auto ${
                      dark ? 'border-slate-700 text-slate-400' : 'border-slate-200 text-slate-500'
                    }`}
                  >
                    data-skeleton="ignore"
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-5 @xl:grid-cols-2 @4xl:grid-cols-3">
                  <SkeletonRepeat
                    count={3}
                    fallback={PRODUCTS.map((p) => (
                      <ProductCard key={p.id} {...p} dark={dark} />
                    ))}
                  >
                    {(idx) => {
                      const sample = PRODUCTS[idx % PRODUCTS.length] ?? PRODUCTS[0]!;
                      return <ProductCard {...sample} dark={dark} />;
                    }}
                  </SkeletonRepeat>
                </div>
              </div>
            </AutoSkeleton>
          )}

          {tab === 'vanilla' && (
            <AutoSkeleton
              loading={loading}
              animation={animation}
              colorScheme={colorScheme}
              onScan={setRects}
            >
              <div className="vc-scope" data-theme={colorScheme}>
                <section className="vc-profile-card">
                  <div className="vc-profile-main">
                    <img className="vc-avatar" src={AVATAR_SVG} alt="Avatar" />
                    <div>
                      <h2 className="vc-profile-title">Raka Pratama</h2>
                      <p className="vc-profile-bio">
                        Frontend &amp; React Native Engineer yang fokus pada desain sistem, performa rendering, dan arsitektur cross-platform.
                      </p>
                      <div className="vc-tag-row">
                        <span className="vc-badge">Vanilla CSS</span>
                        <span className="vc-badge">Container Queries</span>
                        <span className="vc-badge">Zero Tailwind</span>
                      </div>
                    </div>
                  </div>
                  <button type="button" className="vc-btn">
                    Ikuti Profil
                  </button>
                </section>

                <section className="vc-article-grid">
                  <article className="vc-card">
                    <img className="vc-thumb" src={BANNER_SVG} alt="Article 1" />
                    <h3 className="vc-card-title">Mengapa DOM Measurement Lebih Tahan Banting dari CSS Parser</h3>
                    <p className="vc-card-body">
                      Dengan membaca computed style dan Range.getClientRects(), breakpoint container query dan CSS grid langsung akurat tanpa menulis ulang parser.
                    </p>
                    <div className="vc-card-footer">
                      <span className="vc-badge">Arsitektur</span>
                      <button type="button" className="vc-btn">Baca</button>
                    </div>
                  </article>

                  <article className="vc-card">
                    <img className="vc-thumb" src={BANNER_SVG} alt="Article 2" />
                    <h3 className="vc-card-title">Empty State &amp; Aksesibilitas Saat Loading</h3>
                    <p className="vc-card-body">
                      Gunakan data-skeleton-lines untuk teks yang belum tersedia serta inert dan aria-busy agar screen reader tetap nyaman.
                    </p>
                    <div className="vc-card-footer">
                      <span className="vc-badge">A11y</span>
                      <button type="button" className="vc-btn">Baca</button>
                    </div>
                  </article>
                </section>

                <section className="vc-newsletter">
                  <h3 className="vc-card-title">Berlangganan Update Rilis Package</h3>
                  <p className="vc-card-body">Contoh elemen form (input + button) dengan Pure Vanilla CSS.</p>
                  <div className="vc-form-row">
                    <input className="vc-input" type="email" placeholder="nama@domain.com" readOnly />
                    <button type="button" className="vc-btn">Daftar</button>
                  </div>
                </section>
              </div>
            </AutoSkeleton>
          )}

          {tab === 'native' && (
            <div
              className={`min-w-0 rounded-2xl border p-4 sm:p-6 ${
                dark ? 'border-slate-800 bg-slate-900' : 'border-slate-200 bg-white'
              }`}
            >
              <h2 className="text-lg font-bold">Contoh Penggunaan di React Native + Uniwind / StyleSheet</h2>
              <p className={`mt-1 text-sm ${dark ? 'text-slate-400' : 'text-slate-600'}`}>
                Container <code>View</code> mempertahankan <code>className</code> Uniwind dan <code>style</code> manual agar Yoga tetap menghitung layout responsifnya. Untuk menembus custom component tanpa Babel plugin, gunakan <code>Skel.*</code>.
              </p>
              <pre className="mt-4 max-w-full overflow-x-auto rounded-xl bg-slate-950 p-4 text-xs leading-relaxed text-slate-100">
                <code>{RN_CODE_EXAMPLE}</code>
              </pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
