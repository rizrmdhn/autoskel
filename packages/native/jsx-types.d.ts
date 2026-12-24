// Lets TypeScript accept `skeletonRole` and `skeletonLines` on React Native's own components.
import type { SkeletonRole } from '@rizrmdhn/autoskel-core';

interface SkeletonProps {
  /** Overrides what is detected while loading. `keep` stays visible. */
  skeletonRole?: SkeletonRole;
}

declare module 'react-native' {
  interface ViewProps extends SkeletonProps {}
  interface TextProps extends SkeletonProps {
    /** Lines to draw while loading. */
    skeletonLines?: number;
  }
  interface ImagePropsBase extends SkeletonProps {}
}
