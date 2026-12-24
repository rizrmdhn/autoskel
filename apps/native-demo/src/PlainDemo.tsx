import { FlatList, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { AutoSkeleton } from '@/components/ui/auto-skeleton';
import { PRODUCTS, type Product } from './data';
import type { DemoProps } from './types';

/** A custom component without `Skel`. The Babel plugin in `babel.config.js` makes it work. */
function ProductRow({ product }: { product: Product }) {
  return (
    <View className="flex-row items-center gap-3 py-2">
      <Text className="text-sm font-semibold text-slate-900 dark:text-slate-50">
        {product.title} <Text className="text-blue-600 dark:text-blue-400">{product.price}</Text>
      </Text>
      <View className="flex-1" />
      <TouchableOpacity className="rounded-lg bg-blue-600 px-3 py-2">
        <Text className="text-xs font-semibold text-white">Add</Text>
      </TouchableOpacity>
    </View>
  );
}

function Order() {
  return (
    <View className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
      <Text skeletonRole="keep" className="text-base font-bold text-slate-900 dark:text-slate-50">
        Your order
      </Text>
      <FlatList
        data={PRODUCTS}
        scrollEnabled={false}
        keyExtractor={(product) => String(product.id)}
        renderItem={({ item }) => <ProductRow product={item} />}
      />
      <TextInput
        defaultValue="Leave it at the door"
        className="mt-2 rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:text-slate-50"
      />
    </View>
  );
}

export function PlainDemo({ loading, animation, dark, customBones }: DemoProps) {
  return (
    <AutoSkeleton
      {...(!customBones && { boneComponent: undefined })}
      loading={loading}
      animation={animation}
      colorScheme={dark ? 'dark' : 'light'}
    >
      <Order />
    </AutoSkeleton>
  );
}
