import { FlashList } from '@shopify/flash-list';
import { Text, View } from 'react-native';
import { AutoSkeleton, Skel } from '@/components/ui/auto-skeleton';
import type { DemoProps } from './types';

interface Order {
  id: string;
  customer: string;
  total: string;
}

const ORDERS: Order[] = Array.from({ length: 200 }, (_, i) => ({
  id: `order-${i}`,
  customer: ['Maya Putri', 'Sam Lee', 'Christopher Alexander'][i % 3]!,
  total: `$${(i * 37) % 400}.00`,
}));

/** An empty list draws no rows, so it gets about one screen of samples while loading. */
const SAMPLE_ORDERS: Order[] = Array.from({ length: 6 }, (_, i) => ({
  id: `sample-${i}`,
  customer: 'Customer name',
  total: '$000.00',
}));

function OrderRow({ order }: { order: Order }) {
  return (
    <Skel.View className="flex-row items-center gap-3 px-4 py-3">
      <Skel.View
        skeletonRole="circle"
        className="h-8 w-8 items-center justify-center rounded-full bg-blue-100 dark:bg-blue-950"
      >
        <Skel.Text className="text-xs font-bold text-blue-700 dark:text-blue-300">
          {order.customer[0]}
        </Skel.Text>
      </Skel.View>
      <Skel.Text className="flex-1 text-sm text-slate-900 dark:text-slate-50">
        {order.customer}
      </Skel.Text>
      <Skel.Text className="text-sm text-slate-500 dark:text-slate-400">{order.total}</Skel.Text>
    </Skel.View>
  );
}

function ListHeader() {
  return (
    <Skel.View skeletonRole="keep" className="px-4 pt-4">
      <Text className="text-base font-bold text-slate-900 dark:text-slate-50">Latest orders</Text>
    </Skel.View>
  );
}

function ListFooter() {
  return (
    <Skel.Text className="px-4 py-3 text-xs text-slate-500">{ORDERS.length} orders</Skel.Text>
  );
}

export function ListDemo({ loading, customBones }: DemoProps) {
  return (
    <AutoSkeleton {...(!customBones && { boneComponent: undefined })} loading={loading}>
      <View
        testID="list"
        className="h-72 overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900"
      >
        <FlashList
          data={loading ? SAMPLE_ORDERS : ORDERS}
          keyExtractor={(order) => order.id}
          renderItem={({ item }) => <OrderRow order={item} />}
          ListHeaderComponent={ListHeader}
          ListFooterComponent={ListFooter}
          nestedScrollEnabled
        />
      </View>
    </AutoSkeleton>
  );
}
