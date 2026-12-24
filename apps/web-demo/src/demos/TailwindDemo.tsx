import { AutoSkeleton, SkeletonRepeat } from '@rizrmdhn/autoskel-web';
import { AVATAR_SVG, BANNER_SVG } from './images';
import { KeepDemo } from './KeepDemo';
import type { DemoProps } from './types';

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

export function TailwindDemo({ loading, animation, colorScheme, onScan }: DemoProps) {
  const dark = colorScheme === 'dark';

  return (
    <AutoSkeleton
      loading={loading}
      animation={animation}
      colorScheme={colorScheme}
      onScan={onScan}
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
  );
}
