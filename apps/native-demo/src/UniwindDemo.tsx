import {
  AutoSkeleton,
  createUniwindAdapter,
  SkeletonRepeat,
  Skel,
} from '@rizrmdhn/autoskel-native/react-native';
import { View } from 'react-native';
import { useResolveClassNames } from 'uniwind';
import { PRODUCTS, type Product } from './data';
import type { DemoProps } from './types';

// Module scope, so the adapter keeps one identity across renders.
const uniwind = createUniwindAdapter(useResolveClassNames);

/** A custom component: `Skel.*` picks up the loading state from context. */
function ProductCard({ product }: { product: Product }) {
  return (
    <Skel.View className="gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
      <Skel.Image
        source={require('../assets/cover.png')}
        resizeMode="cover"
        className="h-32 w-full rounded-xl"
      />
      <Skel.View className="flex-row items-center justify-between gap-3">
        <Skel.Text className="flex-1 text-base font-semibold text-slate-900 dark:text-slate-50">
          {product.title}
        </Skel.Text>
        <Skel.Text className="text-sm font-bold text-blue-600 dark:text-blue-400">
          {product.price}
        </Skel.Text>
      </Skel.View>
      <Skel.Text
        numberOfLines={2}
        className="text-sm leading-5 text-slate-500 dark:text-slate-400"
      >
        {product.description}
      </Skel.Text>
      <Skel.Pressable className="self-start rounded-lg bg-blue-600 px-4 py-2">
        <Skel.Text className="text-xs font-semibold text-white">View details</Skel.Text>
      </Skel.Pressable>
    </Skel.View>
  );
}

export function UniwindDemo({ loading, animation, dark }: DemoProps) {
  // Nothing to render yet while loading, as with a real request.
  const products = loading ? [] : PRODUCTS;

  return (
    <AutoSkeleton
      loading={loading}
      animation={animation}
      colorScheme={dark ? 'dark' : 'light'}
      styleAdapter={uniwind}
    >
      <View className="gap-4">
        <SkeletonRepeat
          count={3}
          fallback={() =>
            products.map((product) => <ProductCard key={product.id} product={product} />)
          }
        >
          {(index) => <ProductCard product={PRODUCTS[index % PRODUCTS.length]!} />}
        </SkeletonRepeat>
      </View>
    </AutoSkeleton>
  );
}
