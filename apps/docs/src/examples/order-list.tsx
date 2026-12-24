import { AutoSkeleton, SHADCN_THEME } from '@rizrmdhn/autoskel-web';
import { useVirtualizer } from '@tanstack/react-virtual';
import { useRef } from 'react';

interface Order {
  id: string;
  customer: string;
  total: string;
}

const customers = ['Sofia Davis', 'Jackson Lee', 'Isabella Nguyen', 'William Kim', 'Olivia Martin'];

const orders: Order[] = Array.from({ length: 1000 }, (_, index) => ({
  id: `#${10001 + index}`,
  customer: customers[index % customers.length]!,
  total: `$${((index * 37) % 400) + 20}.00`,
}));

const sampleOrder: Order = { id: '#00000', customer: 'Customer name', total: '$000.00' };

function OrderRow({ order }: { order: Order }) {
  return (
    <div className="flex items-center gap-3 border-b px-4 py-3">
      <div className="grid size-9 shrink-0 place-items-center rounded-full bg-primary text-sm text-primary-foreground">
        {order.customer[0]}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{order.customer}</p>
        <p className="text-sm text-muted-foreground">{order.id}</p>
      </div>
      <span className="text-sm font-medium tabular-nums">{order.total}</span>
    </div>
  );
}

export default function OrderList({ loading }: { loading: boolean }) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const virtualizer = useVirtualizer({
    count: loading ? 10 : orders.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => 65,
  });

  return (
    <div ref={scrollRef} className="h-80 overflow-auto rounded-xl border">
      <AutoSkeleton loading={loading} theme={SHADCN_THEME}>
        <div className="relative" style={{ height: virtualizer.getTotalSize() }}>
          {virtualizer.getVirtualItems().map((row) => (
            <div
              key={row.key}
              ref={virtualizer.measureElement}
              data-index={row.index}
              className="absolute top-0 w-full"
              style={{ transform: `translateY(${row.start}px)` }}
            >
              <OrderRow order={(!loading && orders[row.index]) || sampleOrder} />
            </div>
          ))}
        </div>
      </AutoSkeleton>
    </div>
  );
}
