import { AutoSkeleton, SHADCN_THEME, SkeletonRepeat } from '@rizrmdhn/autoskel-web';
import { useEffect, useRef, useState } from 'react';

interface Order {
  id: string;
  customer: string;
}

const PAGE_SIZE = 8;
const TOTAL = 40;
const customers = ['Sofia Davis', 'Jackson Lee', 'Isabella Nguyen', 'William Kim', 'Olivia Martin'];

const orders: Order[] = Array.from({ length: TOTAL }, (_, index) => ({
  id: `#${10001 + index}`,
  customer: customers[index % customers.length]!,
}));

const sampleOrder: Order = { id: '#00000', customer: 'Customer name' };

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
    </div>
  );
}

export default function InfiniteList({ loading }: { loading: boolean }) {
  const [count, setCount] = useState(PAGE_SIZE);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const canLoadMore = !loading && !isLoadingMore && count < TOTAL;

  // Starts the next page when the end of the list is almost in view.
  useEffect(() => {
    if (!canLoadMore) return;
    const observer = new IntersectionObserver(
      ([entry]) => entry?.isIntersecting && setIsLoadingMore(true),
      { root: scrollRef.current, rootMargin: '100px' },
    );
    observer.observe(endRef.current!);
    return () => observer.disconnect();
  }, [canLoadMore]);

  // Stands in for your request.
  useEffect(() => {
    if (!isLoadingMore) return;
    const timer = setTimeout(() => {
      setCount((current) => current + PAGE_SIZE);
      setIsLoadingMore(false);
    }, 1200);
    return () => clearTimeout(timer);
  }, [isLoadingMore]);

  return (
    <div ref={scrollRef} className="h-80 overflow-auto rounded-xl border">
      {/* The first page */}
      <AutoSkeleton loading={loading} theme={SHADCN_THEME}>
        <SkeletonRepeat count={6} template={<OrderRow order={sampleOrder} />}>
          {orders.slice(0, count).map((order) => (
            <OrderRow key={order.id} order={order} />
          ))}
        </SkeletonRepeat>
      </AutoSkeleton>

      {/* The next pages */}
      <AutoSkeleton loading={isLoadingMore} theme={SHADCN_THEME}>
        <SkeletonRepeat count={3} template={<OrderRow order={sampleOrder} />} />
      </AutoSkeleton>
      <div ref={endRef} />
    </div>
  );
}
