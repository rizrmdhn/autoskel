export interface CodeFile {
  title: string;
  code: string;
}

/** A terminal command, written for the package manager the visitor picks. */
export interface Command {
  run: 'add' | 'dlx';
  args: string;
}

export type Snippet = CodeFile | Command;

export const PACKAGE_MANAGERS = {
  pnpm: { add: 'pnpm add', dlx: 'pnpm dlx' },
  npm: { add: 'npm install', dlx: 'npx' },
  yarn: { add: 'yarn add', dlx: 'yarn dlx' },
  bun: { add: 'bun add', dlx: 'bunx --bun' },
} as const;

export type PackageManager = keyof typeof PACKAGE_MANAGERS;

export interface UsageGuide {
  id: string;
  label: string;
  note: string;
  files: CodeFile[];
}

export const INSTALL: Command = { run: 'add', args: '@rizrmdhn/autoskel-web' };

export const PRODUCT_CARD: CodeFile = {
  title: 'components/product-card.tsx',
  code: `export interface Product {
  id: string;
  name: string;
  price: string;
}

// Sample data of a realistic length, so the skeleton gets the right size
export const sampleProduct: Product = { id: 'sample', name: 'Product name here', price: '$000' };

export function ProductCard({ product }: { product: Product }) {
  return (
    <article className="card">
      <h3>{product.name}</h3>
      <p>{product.price}</p>
    </article>
  );
}`,
};

/** Optional: static parts of a card stay visible. */
export const KEEP: CodeFile = {
  title: 'Optional: keep labels and buttons visible',
  code: `const sampleOrder = { number: '#00000', total: '$000.00' };

export function OrderCard({ isLoading, order = sampleOrder, onRefresh }: OrderCardProps) {
  return (
    <AutoSkeleton loading={isLoading}>
      <article className="card">
        <h2 data-skeleton="keep">Order details</h2>
        <button type="button" data-skeleton="keep" onClick={onRefresh}>Refresh</button>
        <dl>
          <dt data-skeleton="keep">Order number</dt>
          <dd>{order.number}</dd>
          <dt data-skeleton="keep">Total</dt>
          <dd>{order.total}</dd>
        </dl>
      </article>
    </AutoSkeleton>
  );
}`,
};

export const FRAMEWORKS: UsageGuide[] = [
  {
    id: 'react',
    label: 'React',
    note: 'Wrap the layout and pass your loading state. The list repeats a sample card while there is no data.',
    files: [
      {
        title: 'components/product-list.tsx',
        code: `import { AutoSkeleton, SkeletonRepeat } from '@rizrmdhn/autoskel-web';
import { ProductCard, sampleProduct, type Product } from '@/components/product-card';

interface ProductListProps {
  isLoading: boolean;
  products: Product[];
}

export function ProductList({ isLoading, products }: ProductListProps) {
  return (
    <AutoSkeleton loading={isLoading}>
      <SkeletonRepeat count={3} template={<ProductCard product={sampleProduct} />}>
        {products.map((product) => <ProductCard key={product.id} product={product} />)}
      </SkeletonRepeat>
    </AutoSkeleton>
  );
}`,
      },
    ],
  },
  {
    id: 'next',
    label: 'Next.js',
    note: 'loading.tsx only renders while the page loads, so loading is always on. Keep the styles in the layout: they draw a simpler skeleton when a page is opened directly, before JavaScript runs.',
    files: [
      {
        title: 'app/products/loading.tsx',
        code: `import { AutoSkeleton, SkeletonRepeat } from '@rizrmdhn/autoskel-web';
import { ProductCard, sampleProduct } from '@/components/product-card';

export default function Loading() {
  return (
    <AutoSkeleton loading>
      <SkeletonRepeat count={3} template={<ProductCard product={sampleProduct} />} />
    </AutoSkeleton>
  );
}`,
      },
      {
        title: 'app/layout.tsx',
        code: `import { SKELETON_CSS, STYLE_ATTR } from '@rizrmdhn/autoskel-web/styles';

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <style {...{ [STYLE_ATTR]: 'true' }} dangerouslySetInnerHTML={{ __html: SKELETON_CSS }} />
      </head>
      <body>{children}</body>
    </html>
  );
}`,
      },
    ],
  },
  {
    id: 'start',
    label: 'TanStack Start',
    note: 'Add the styles to the root route, then use pendingComponent as in TanStack Router. It shows when navigating in the browser. On the first request, the server waits for the loader.',
    files: [
      {
        title: 'src/routes/__root.tsx',
        code: `import { createRootRoute, HeadContent, Outlet, Scripts } from '@tanstack/react-router';
import { SKELETON_CSS, STYLE_ATTR } from '@rizrmdhn/autoskel-web/styles';

export const Route = createRootRoute({
  head: () => ({
    styles: [{ [STYLE_ATTR]: 'true', children: SKELETON_CSS }],
  }),
  component: RootLayout,
});

function RootLayout() {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        <Outlet />
        <Scripts />
      </body>
    </html>
  );
}`,
      },
    ],
  },
  {
    id: 'router',
    label: 'TanStack Router',
    note: 'pendingComponent only renders while the loader runs, so loading is always on.',
    files: [
      {
        title: 'src/routes/products.tsx',
        code: `import { createFileRoute } from '@tanstack/react-router';
import { AutoSkeleton, SkeletonRepeat } from '@rizrmdhn/autoskel-web';
import { ProductCard, sampleProduct } from '@/components/product-card';
import { getProducts } from '@/api';

export const Route = createFileRoute('/products')({
  loader: () => getProducts(),
  pendingMs: 200, // By default nothing is shown for the first second
  pendingComponent: ProductsPending,
  component: ProductsPage,
});

function ProductsPending() {
  return (
    <AutoSkeleton loading>
      <SkeletonRepeat count={3} template={<ProductCard product={sampleProduct} />} />
    </AutoSkeleton>
  );
}

function ProductsPage() {
  const products = Route.useLoaderData();

  return products.map((product) => <ProductCard key={product.id} product={product} />);
}`,
      },
    ],
  },
  {
    id: 'query',
    label: 'TanStack Query',
    note: 'Pass isPending. It is only true before the first data arrives, so a background refetch keeps the content visible.',
    files: [
      {
        title: 'components/product-list.tsx',
        code: `import { useQuery } from '@tanstack/react-query';
import { AutoSkeleton, SkeletonRepeat } from '@rizrmdhn/autoskel-web';
import { ProductCard, sampleProduct } from '@/components/product-card';
import { getProducts } from '@/api';

export function ProductList() {
  const { data, isPending } = useQuery({ queryKey: ['products'], queryFn: getProducts });

  return (
    <AutoSkeleton loading={isPending}>
      <SkeletonRepeat count={3} template={<ProductCard product={sampleProduct} />}>
        {data?.map((product) => <ProductCard key={product.id} product={product} />)}
      </SkeletonRepeat>
    </AutoSkeleton>
  );
}`,
      },
    ],
  },
];

export const SHADCN: Snippet[] = [
  {
    run: 'dlx',
    args: 'shadcn@latest add https://rizrmdhn.github.io/autoskel/r/auto-skeleton.json',
  },
  {
    title: 'components/profile-card.tsx',
    code: `import { AutoSkeleton } from '@/components/ui/auto-skeleton';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

const sampleUser = { name: 'Full name', bio: 'A short bio about this person.' };

interface ProfileCardProps {
  isLoading: boolean;
  user?: { name: string; bio: string };
}

export function ProfileCard({ isLoading, user = sampleUser }: ProfileCardProps) {
  return (
    <AutoSkeleton loading={isLoading}>
      <Card>
        <CardHeader>
          <CardTitle>{user.name}</CardTitle>
        </CardHeader>
        <CardContent>{user.bio}</CardContent>
      </Card>
    </AutoSkeleton>
  );
}`,
  },
];

export const VANILLA_JS: Snippet[] = [
  INSTALL,
  {
    title: 'index.html',
    code: `<div id="profile">
  <!-- Sample content of a realistic length, so the skeleton gets the right size -->
  <article class="card">
    <h3>Full name</h3>
    <p>A short bio about this person.</p>
  </article>
</div>`,
  },
  {
    title: 'profile.js',
    code: `import { createSkeleton } from '@rizrmdhn/autoskel-web/vanilla';

const profile = document.querySelector('#profile');
const skeleton = createSkeleton(profile);

skeleton.start(); // Draws over the sample content already in #profile

const response = await fetch('/api/profile');
renderProfile(profile, await response.json());

skeleton.stop();`,
  },
];

export const NATIVE: Snippet[] = [
  { run: 'add', args: '@rizrmdhn/autoskel-native' },
  {
    title: 'FeedScreen.tsx',
    code: `import { useResolveClassNames } from 'uniwind';
import { StyleSheet } from 'react-native';
import { AutoSkeleton, Skel, createUniwindAdapter } from '@rizrmdhn/autoskel-native/react-native';

// Optional hook-safe adapter (call at module scope, NOT inside a component)
const uniwind = createUniwindAdapter(useResolveClassNames);

export function ProductCard({ item }: { item: Product }) {
  return (
    // Custom components use Skel.* so loading context flows through without a Babel plugin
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
        <Skel.Text style={styles.ctaLabel}>Buy</Skel.Text>
      </Skel.Pressable>
    </Skel.View>
  );
}

export function FeedScreen({ isLoading, items }: Props) {
  return (
    <AutoSkeleton
      loading={isLoading}
      styleAdapter={uniwind}
      colorScheme="light"
    >
      <ProductCard item={items[0]} />
    </AutoSkeleton>
  );
}

const styles = StyleSheet.create({
  cta: { backgroundColor: '#2563eb', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 10 },
  ctaLabel: { color: '#fff', fontSize: 13, fontWeight: '600' },
});`,
  },
];
