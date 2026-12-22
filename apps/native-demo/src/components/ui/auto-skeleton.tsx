import {
  AutoSkeleton as BaseAutoSkeleton,
  createUniwindAdapter,
  type NativeAutoSkeletonProps,
} from '@rizrmdhn/autoskel-native/react-native';
import { useResolveClassNames } from 'uniwind';
import { Skeleton } from '@/components/ui/skeleton';

const uniwind = createUniwindAdapter(useResolveClassNames);

function Bone() {
  return <Skeleton className="absolute inset-0 rounded-none" />;
}

function AutoSkeleton(props: NativeAutoSkeletonProps) {
  return <BaseAutoSkeleton styleAdapter={uniwind} boneComponent={Bone} {...props} />;
}

export { AutoSkeleton };
export { Skel, SkeletonPlaceholder, SkeletonRepeat } from '@rizrmdhn/autoskel-native/react-native';
