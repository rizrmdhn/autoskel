import type { SkeletonAnimation, SkeletonColorScheme, SkeletonRect } from '@rizrmdhn/autoskel-web';

/** What every demo gets from the controls above it. */
export interface DemoProps {
  loading: boolean;
  animation: SkeletonAnimation;
  colorScheme: SkeletonColorScheme;
  onScan: (rects: SkeletonRect[]) => void;
}
