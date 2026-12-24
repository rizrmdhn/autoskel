import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Text, View } from 'react-native';
import { AutoSkeleton } from '@/components/ui/auto-skeleton';
import type { DemoProps } from './types';

/** Components from other packages, added with `withSkeleton` in `skeletons.ts`. */
function Membership() {
  return (
    <LinearGradient
      testID="packages"
      colors={['#2563eb', '#7c3aed']}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 16, padding: 16 }}
    >
      <Image
        source={require('../assets/avatar.png')}
        skeletonRole="circle"
        style={{ width: 48, height: 48, borderRadius: 24 }}
      />
      <View className="flex-1 gap-1">
        <Text className="text-base font-bold text-white">Gold member</Text>
        <Text className="text-sm text-blue-100">2,480 points</Text>
      </View>
      <Ionicons name="star" size={24} color="#fde047" />
    </LinearGradient>
  );
}

export function PackagesDemo({ loading, customBones }: DemoProps) {
  return (
    <AutoSkeleton {...(!customBones && { boneComponent: undefined })} loading={loading}>
      <Membership />
    </AutoSkeleton>
  );
}
