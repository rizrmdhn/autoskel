import Link from 'next/link';
import { Example } from '@/components/example';
import { playgroundUrl } from '@/lib/shared';

export default function HomePage() {
  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-14 sm:py-20">
      <h1 className="max-w-2xl text-3xl font-bold tracking-tight sm:text-5xl">
        Loading skeletons that match your layout
      </h1>
      <p className="mt-4 max-w-2xl text-lg text-muted-foreground">
        Wrap your real component in <code>AutoSkeleton</code>. It measures the layout and draws the
        skeleton for you, on the web and in React Native.
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link
          href="/docs"
          className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
        >
          Get started
        </Link>
        <a href={playgroundUrl} className="rounded-md border px-4 py-2 text-sm font-medium hover:bg-muted">
          Open the playground
        </a>
      </div>
      <div className="mt-10">
        <Example name="product-list" />
      </div>
    </main>
  );
}
