'use client';

import { useState, type ReactNode } from 'react';
import CustomBones from '@/examples/custom-bones';
import InfiniteList from '@/examples/infinite-list';
import KeepLabels from '@/examples/keep-labels';
import OrderList from '@/examples/order-list';
import ProductList from '@/examples/product-list';
import ProfileCard from '@/examples/profile-card';

const EXAMPLES = {
  'custom-bones': CustomBones,
  'infinite-list': InfiniteList,
  'keep-labels': KeepLabels,
  'order-list': OrderList,
  'product-list': ProductList,
  'profile-card': ProfileCard,
};

export type ExampleName = keyof typeof EXAMPLES;

const VIEWS = ['Preview', 'Code'] as const;

export function ExamplePreview({ name, code }: { name: ExampleName; code: ReactNode }) {
  const [view, setView] = useState<(typeof VIEWS)[number]>('Preview');
  const [loading, setLoading] = useState(true);
  const Content = EXAMPLES[name];

  return (
    <div className="not-prose my-6 overflow-hidden rounded-xl border bg-background text-left">
      <div className="flex items-center justify-between gap-2 border-b px-3 py-2">
        <div role="group" aria-label="View" className="flex gap-1">
          {VIEWS.map((item) => (
            <button
              key={item}
              type="button"
              aria-pressed={view === item}
              onClick={() => setView(item)}
              className="rounded-md px-2.5 py-1 text-sm font-medium text-muted-foreground hover:text-foreground aria-pressed:bg-muted aria-pressed:text-foreground"
            >
              {item}
            </button>
          ))}
        </div>
        {view === 'Preview' && (
          <button
            type="button"
            onClick={() => setLoading((value) => !value)}
            className="rounded-md border px-2.5 py-1 text-sm font-medium hover:bg-muted"
          >
            {loading ? 'Show content' : 'Show skeleton'}
          </button>
        )}
      </div>
      {view === 'Preview' ? (
        <div className="@container p-4 sm:p-6">
          <Content loading={loading} />
        </div>
      ) : (
        <div className="p-3">{code}</div>
      )}
    </div>
  );
}
