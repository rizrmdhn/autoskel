import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { CodeIcon, EyeIcon } from 'lucide-react';
import {
  AutoSkeleton,
  SkeletonRepeat,
  type SkeletonAnimation,
  type SkeletonColorScheme,
  type SkeletonRect,
} from '@rizrmdhn/autoskel-web';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Slider } from '@/components/ui/slider';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { KeepDemo } from './KeepDemo';
import { NativeExample } from './NativeExample';
import { ShadcnDemo } from './ShadcnDemo';
import { VanillaJsDemo } from './VanillaJsDemo';

type DemoTab = 'tailwind' | 'shadcn' | 'vanilla' | 'vanilla-js' | 'native';
type View = 'preview' | 'code';
type PreviewMode = 'full' | 'custom';

const TABS: ReadonlyArray<{ id: DemoTab; label: string }> = [
  { id: 'tailwind', label: 'Tailwind CSS' },
  { id: 'shadcn', label: 'shadcn/ui' },
  { id: 'vanilla', label: 'Vanilla CSS' },
  { id: 'vanilla-js', label: 'Vanilla JS' },
  { id: 'native', label: 'React Native + Uniwind' },
];

// The docs are deployed one level above this app, and have their own dev server.
const DOCS_URL = import.meta.env.DEV ? 'http://localhost:3000/' : '../';

const WIDTH_PRESETS = ['full', '1024', '720', '375'] as const;
const MAX_WIDTH = 1152;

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
    price: '$149',
    desc: 'Compact gasket-mount layout with tactile switches and tri-mode wireless connectivity.',
  },
  {
    id: 2,
    title: 'Studio Monitor Headphones',
    category: 'Audio',
    price: '$219',
    desc: 'Flat frequency response tuned for audio editing, with memory foam earpads for all-day comfort.',
  },
  {
    id: 3,
    title: 'USB-C 4K Docking Hub',
    category: 'Accessories',
    price: '$89',
    desc: 'Dual HDMI 60Hz output, 100W power delivery, gigabit ethernet, and a fast SD card reader.',
  },
];

const METRICS = [
  { label: 'Active Users', value: '14,820', trend: '+12.4%' },
  { label: 'Conversion', value: '4.68%', trend: '+0.8%' },
  { label: 'Revenue (MRR)', value: '$128k', trend: '+18.2%' },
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
      className={`flex min-w-0 flex-col gap-4 overflow-hidden rounded-2xl border px-4 pt-4 shadow-sm ${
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
      <div
        className={`-mx-4 mt-auto flex flex-wrap items-center gap-3 border-t px-4 py-3 ${
          dark ? 'border-slate-700 bg-slate-800' : 'border-slate-200 bg-slate-100'
        }`}
      >
        <img
          src={AVATAR_SVG}
          alt="Seller"
          className="h-8 w-8 shrink-0 rounded-full"
        />
        <button
          type="button"
          className="ml-auto rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
        >
          View Details
        </button>
      </div>
    </article>
  );
}

function PromoCard() {
  return (
    <article className="flex min-w-0 flex-col overflow-hidden rounded-2xl bg-blue-600 text-white shadow-sm">
      <div className="p-5">
        <h3 className="text-base font-semibold">Free shipping this week</h3>
        <p className="mt-1.5 text-sm text-blue-100">
          Colored cards keep their own background while loading.
        </p>
      </div>
      <div className="mt-auto border-t border-blue-500 bg-blue-700 px-5 py-3 text-xs text-blue-100">
        Ends Sunday
      </div>
    </article>
  );
}

function UpgradeCard() {
  return (
    <article className="min-w-0 rounded-2xl bg-linear-to-br from-violet-600 to-fuchsia-500 p-5 text-white shadow-sm">
      <h3 className="text-base font-semibold">Upgrade to Pro</h3>
      <p className="mt-1.5 text-sm text-violet-100">Gradients are kept as well.</p>
      <button
        type="button"
        className="mt-4 rounded-lg bg-white px-4 py-2 text-xs font-semibold text-violet-700"
      >
        See plans
      </button>
    </article>
  );
}

// Loaded when opened, because the syntax highlighter is large.
const CodeView = lazy(() => import('./CodeView'));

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
  const [view, setView] = useState<View>('preview');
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

  // The `dark` class goes on <html> so shadcn popovers, which render in a portal, get it too.
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
  }, [dark]);

  const selectPreset = (preset: string) => {
    if (preset === 'full') {
      setPreviewMode('full');
    } else if (preset) {
      setPreviewMode('custom');
      setCustomWidth(Number(preset));
    }
  };

  const widthLabel =
    previewMode === 'full' ? 'Full' : `${customWidth}px • ${getWidthLabel(customWidth)}`;

  // The native demo has its own controls inside its frame.
  const hasControls = view === 'preview' && tab !== 'native';
  const isResized = hasControls && previewMode === 'custom';

  return (
    <div className="min-h-screen overflow-x-hidden">
      <Tabs
        value={tab}
        onValueChange={(next) => setTab(next as DemoTab)}
        className="mx-auto max-w-6xl gap-5 px-3 py-5 sm:px-6 sm:py-8"
      >
        <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div className="min-w-0">
            <Badge variant="secondary">@rizrmdhn/autoskel • Hybrid Layout-Preserving</Badge>
            <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
              Auto Skeleton Playground
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Reads layout and responsive breakpoints directly from the Browser DOM / Yoga + Uniwind.
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <Button variant="outline" asChild>
              <a href={DOCS_URL}>Docs</a>
            </Button>
            <Button
              variant="outline"
              onClick={() => setColorScheme((s) => (s === 'light' ? 'dark' : 'light'))}
            >
              {dark ? 'Light Theme' : 'Dark Theme'}
            </Button>
          </div>
        </header>

        <TabsList className="max-w-full flex-wrap justify-start group-data-horizontal/tabs:h-auto">
          {TABS.map(({ id, label }) => (
            <TabsTrigger key={id} value={id} className="flex-none px-3 py-1">
              {label}
            </TabsTrigger>
          ))}
        </TabsList>

        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <ToggleGroup
            type="single"
            variant="outline"
            spacing={0}
            aria-label="View"
            value={view}
            onValueChange={(next) => next && setView(next as View)}
          >
            <ToggleGroupItem value="preview">
              <EyeIcon />
              Preview
            </ToggleGroupItem>
            <ToggleGroupItem value="code">
              <CodeIcon />
              Code
            </ToggleGroupItem>
          </ToggleGroup>

          {hasControls && (
            <div className="flex flex-wrap items-center gap-3">
              <Button
                variant={loading ? 'default' : 'secondary'}
                onClick={() => setLoading((v) => !v)}
              >
                {loading ? 'Mode: Skeleton (Loading)' : 'Mode: Live Content'}
              </Button>

              <Select
                value={animation}
                onValueChange={(next) => setAnimation(next as SkeletonAnimation)}
              >
                <SelectTrigger aria-label="Animation">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent position="popper">
                  <SelectItem value="shimmer">Shimmer</SelectItem>
                  <SelectItem value="pulse">Pulse</SelectItem>
                  <SelectItem value="none">Static</SelectItem>
                </SelectContent>
              </Select>
              <ToggleGroup
                type="single"
                variant="outline"
                size="sm"
                spacing={0}
                aria-label="Preview width"
                value={previewMode === 'full' ? 'full' : String(customWidth)}
                onValueChange={selectPreset}
              >
                {WIDTH_PRESETS.map((preset) => (
                  <ToggleGroupItem key={preset} value={preset}>
                    {preset === 'full' ? 'Full' : `${preset}px`}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
              <Slider
                className="w-36"
                min={320}
                max={MAX_WIDTH}
                step={1}
                value={[previewMode === 'full' ? MAX_WIDTH : customWidth]}
                onValueChange={([next]) => {
                  if (next === undefined) return;
                  setPreviewMode('custom');
                  setCustomWidth(next);
                }}
                aria-label="Preview container width"
              />
              <Badge variant="secondary" className="tabular-nums">
                {widthLabel}
              </Badge>
            </div>
          )}
        </div>

        {/* Live Scan Inspector */}
        {hasControls && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-lg border px-4 py-2.5 text-xs text-muted-foreground">
            <strong className="text-foreground">DOM Scanner Inspector:</strong>
            <span>Cards: <b>{stats.card}</b></span>
            <span>Text lines: <b>{stats.text}</b></span>
            <span>Media: <b>{stats.media}</b></span>
            <span>Controls / Badges: <b>{stats.control}</b></span>
            <span>Empty Blocks: <b>{stats.block}</b></span>
            <span className="ml-auto">Total rects: {rects.length}</span>
          </div>
        )}

        {/* Active Demo Area (uses CSS container queries so slider/presets match real mobile/tablet layouts!) */}
        <TabsContent
          value={tab}
          className={cn(
            '@container mx-auto w-full',
            isResized && 'rounded-2xl border border-dashed p-3 sm:p-4',
          )}
          style={isResized ? { maxWidth: `${customWidth}px` } : undefined}
        >
          {isResized && (
            <div className="mb-3 flex items-center justify-between text-xs font-medium text-muted-foreground">
              <span>Container Preview</span>
              <span className="tabular-nums">{widthLabel}</span>
            </div>
          )}

          {view === 'code' && (
            <Suspense>
              <CodeView tab={tab} />
            </Suspense>
          )}

          {view === 'preview' && tab === 'tailwind' && (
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

                <KeepDemo dark={dark} />

                <div className="flex flex-col gap-2 @xl:flex-row @xl:items-center @xl:justify-between">
                  <div className="min-w-0">
                    <h2 className="text-lg font-bold">Popular Products</h2>
                    <p className={`text-sm ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
                      While loading, SkeletonRepeat renders 3 placeholder cards even when API data is empty.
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
                    template={(idx) => {
                      const sample = PRODUCTS[idx % PRODUCTS.length] ?? PRODUCTS[0]!;
                      return <ProductCard {...sample} dark={dark} />;
                    }}
                  >
                    {PRODUCTS.map((p) => (
                      <ProductCard key={p.id} {...p} dark={dark} />
                    ))}
                  </SkeletonRepeat>
                </div>

                <div className="grid grid-cols-1 gap-5 @xl:grid-cols-2">
                  <PromoCard />
                  <UpgradeCard />
                </div>
              </div>
            </AutoSkeleton>
          )}

          {view === 'preview' && tab === 'shadcn' && (
            <ShadcnDemo loading={loading} animation={animation} onScan={setRects} />
          )}

          {view === 'preview' && tab === 'vanilla' && (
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
                      <h2 className="vc-profile-title">Alex Rivera</h2>
                      <p className="vc-profile-bio">
                        Frontend &amp; React Native engineer focused on design systems, rendering performance, and cross-platform architecture.
                      </p>
                      <div className="vc-tag-row">
                        <span className="vc-badge">Vanilla CSS</span>
                        <span className="vc-badge">Container Queries</span>
                        <span className="vc-badge">Zero Tailwind</span>
                      </div>
                    </div>
                  </div>
                  <button type="button" className="vc-btn">
                    Follow Profile
                  </button>
                </section>

                <section className="vc-article-grid">
                  <article className="vc-card">
                    <img className="vc-thumb" src={BANNER_SVG} alt="Article 1" />
                    <h3 className="vc-card-title">Why DOM Measurement Beats Custom CSS Parsers</h3>
                    <p className="vc-card-body">
                      Reading computed styles and Range.getClientRects() keeps container queries and CSS grids accurate without rebuilding a parser.
                    </p>
                    <div className="vc-card-footer">
                      <span className="vc-badge">Architecture</span>
                      <button type="button" className="vc-btn">Read</button>
                    </div>
                  </article>

                  <article className="vc-card">
                    <img className="vc-thumb" src={BANNER_SVG} alt="Article 2" />
                    <h3 className="vc-card-title">Empty States &amp; Accessibility While Loading</h3>
                    <p className="vc-card-body">
                      Use data-skeleton-lines for missing text along with inert and aria-busy so screen readers and keyboard focus stay predictable.
                    </p>
                    <div className="vc-card-footer">
                      <span className="vc-badge">A11y</span>
                      <button type="button" className="vc-btn">Read</button>
                    </div>
                  </article>
                </section>

                <section className="vc-card vc-card-accent">
                  <h3 className="vc-card-title">Colored Cards Keep Their Background</h3>
                  <p className="vc-card-body">
                    The card and its footer are drawn in their own colors while loading.
                  </p>
                  <div className="vc-card-footer">
                    <span>Plain CSS, no extra attributes</span>
                  </div>
                </section>

                <section className="vc-newsletter">
                  <h3 className="vc-card-title">Subscribe for Package Updates</h3>
                  <p className="vc-card-body">Form element example (input + button) styled with pure Vanilla CSS.</p>
                  <div className="vc-form-row">
                    <input className="vc-input" type="email" placeholder="email@example.com" readOnly />
                    <button type="button" className="vc-btn">Subscribe</button>
                  </div>
                </section>
              </div>
            </AutoSkeleton>
          )}

          {view === 'preview' && tab === 'vanilla-js' && (
            <VanillaJsDemo
              loading={loading}
              animation={animation}
              colorScheme={colorScheme}
              onScan={setRects}
            />
          )}

          {view === 'preview' && tab === 'native' && <NativeExample />}
        </TabsContent>
      </Tabs>
    </div>
  );
}
