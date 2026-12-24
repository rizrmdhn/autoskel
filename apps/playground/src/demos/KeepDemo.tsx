import { useState } from 'react';

const ORDER = [
  { label: 'Order number', value: '#10482' },
  { label: 'Customer', value: 'Sofia Davis' },
  { label: 'Total', value: '$437.00' },
];

const ITEMS = [
  { name: 'Studio Monitor Headphones', quantity: 1, price: '$219.00' },
  { name: 'USB-C 4K Docking Hub', quantity: 2, price: '$178.00' },
  { name: 'Braided Audio Cable', quantity: 1, price: '$40.00' },
];

/** Labels, table headings and one button stay visible, only the data is drawn as bones. */
export function KeepDemo({ dark }: { dark: boolean }) {
  const [refreshes, setRefreshes] = useState(0);
  const muted = dark ? 'text-slate-400' : 'text-slate-500';
  const line = dark ? 'border-slate-700' : 'border-slate-200';

  return (
    <section
      className={`min-w-0 overflow-hidden rounded-2xl border shadow-sm ${line} ${
        dark ? 'bg-slate-900 text-slate-100' : 'bg-white text-slate-900'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 p-5">
        <div data-skeleton="keep" className="min-w-0">
          <h2 className="text-base font-semibold">Order details</h2>
          <p className={`mt-1 text-sm ${muted}`}>
            Labels and this button use data-skeleton="keep", so they stay usable while loading.
          </p>
        </div>
        <button
          type="button"
          data-skeleton="keep"
          onClick={() => setRefreshes((count) => count + 1)}
          className={`shrink-0 rounded-lg border px-3 py-1.5 text-xs font-semibold tabular-nums ${line}`}
        >
          Refresh ({refreshes})
        </button>
      </div>

      <dl className="grid grid-cols-1 gap-4 px-5 pb-5 @md:grid-cols-3">
        {ORDER.map(({ label, value }) => (
          <div key={label}>
            <dt data-skeleton="keep" className={`text-xs ${muted}`}>
              {label}
            </dt>
            <dd className="mt-1 text-sm font-semibold">{value}</dd>
          </div>
        ))}
      </dl>

      <table className={`w-full border-t text-left text-sm ${line}`}>
        <thead data-skeleton="keep" className={`text-xs ${muted}`}>
          <tr>
            <th className="px-5 py-2.5 font-medium">Product</th>
            <th className="px-2 py-2.5 font-medium">Qty</th>
            <th className="px-5 py-2.5 text-right font-medium">Price</th>
          </tr>
        </thead>
        <tbody>
          {ITEMS.map(({ name, quantity, price }) => (
            <tr key={name}>
              <td className="px-5 py-2.5">{name}</td>
              <td className="px-2 py-2.5">{quantity}</td>
              <td className="px-5 py-2.5 text-right font-medium">{price}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div
        className={`flex justify-end border-t px-5 py-3 ${line} ${dark ? 'bg-slate-800' : 'bg-slate-100'}`}
      >
        <button
          type="button"
          className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
        >
          Send invoice
        </button>
      </div>
    </section>
  );
}
