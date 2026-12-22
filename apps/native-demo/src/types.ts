import type { SkeletonAnimation } from '@rizrmdhn/autoskel-native/react-native';

export interface DemoProps {
  loading: boolean;
  animation: SkeletonAnimation;
  dark: boolean;
  /** Draw bones with `components/ui/skeleton.tsx`. */
  customBones: boolean;
}
