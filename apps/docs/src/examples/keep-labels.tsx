import { AutoSkeleton, SHADCN_THEME } from '@rizrmdhn/autoskel-web';
import { useState } from 'react';

const order = [
  { label: 'Order number', value: '#10482' },
  { label: 'Customer', value: 'Sofia Davis' },
  { label: 'Total', value: '$437.00' },
];

export default function KeepLabels({ loading }: { loading: boolean }) {
  const [refreshes, setRefreshes] = useState(0);

  return (
    <AutoSkeleton loading={loading} theme={SHADCN_THEME}>
      <section className="rounded-xl border bg-card p-5 text-card-foreground">
        <div className="flex items-center justify-between gap-3">
          <h3 data-skeleton="keep" className="font-semibold">
            Order details
          </h3>
          <button
            type="button"
            data-skeleton="keep"
            onClick={() => setRefreshes((count) => count + 1)}
            className="rounded-md border px-3 py-1.5 text-sm tabular-nums"
          >
            Refresh ({refreshes})
          </button>
        </div>
        <dl className="mt-4 grid gap-4 @md:grid-cols-3">
          {order.map(({ label, value }) => (
            <div key={label}>
              <dt data-skeleton="keep" className="text-sm text-muted-foreground">
                {label}
              </dt>
              <dd className="mt-1 font-medium">{value}</dd>
            </div>
          ))}
        </dl>
      </section>
    </AutoSkeleton>
  );
}
