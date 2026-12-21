import { useMemo, type ReactNode } from 'react';
import {
  resolveTheme,
  SkeletonProvider,
  type SkeletonAnimation,
  type SkeletonColorScheme,
  type SkeletonConfig,
  type SkeletonTheme,
} from '@autoskel/core';
import { createSkeletonBone } from './bone.js';
import { createSkelPrimitives } from './primitives.js';
import { createTreeTransformer } from './transform.js';
import type { RNPrimitives, RNStyle, ShimmerRenderer } from './types.js';

export interface NativeAutoSkeletonProps {
  loading: boolean;
  animation?: SkeletonAnimation;
  colorScheme?: SkeletonColorScheme;
  theme?: Partial<SkeletonTheme>;
  defaultLines?: number;
  /** Pass `createUniwindAdapter(useResolveClassNames).resolveClassName` for exact Uniwind resolution */
  resolveClassName?: (className?: string) => RNStyle;
  /** Optional custom shimmer renderer (e.g. Reanimated + LinearGradient) */
  renderShimmer?: ShimmerRenderer;
  children: ReactNode;
}

/**
 * Factory binding `@autoskel/native` to a concrete React Native module (`react-native`
 * in apps, or a lightweight mock module in Node/Vitest tests).
 */
export function createNativeAutoSkeleton(rn: RNPrimitives) {
  const SkeletonBone = createSkeletonBone(rn);
  const { transformNativeTree } = createTreeTransformer(rn, SkeletonBone);
  const Skel = createSkelPrimitives(rn, SkeletonBone);

  function AutoSkeleton({
    loading,
    animation = 'pulse',
    colorScheme = 'light',
    theme: themeOverrides,
    defaultLines = 1,
    resolveClassName,
    renderShimmer,
    children,
  }: NativeAutoSkeletonProps) {
    const resolvedTheme = useMemo(
      () => resolveTheme(colorScheme, themeOverrides),
      [colorScheme, themeOverrides],
    );

    const config = useMemo<SkeletonConfig>(
      () => ({
        loading,
        animation,
        theme: resolvedTheme,
        minLineHeight: 12,
        defaultLines,
      }),
      [loading, animation, resolvedTheme, defaultLines],
    );

    const content = loading
      ? transformNativeTree(children, { resolveClassName, renderShimmer })
      : children;

    return <SkeletonProvider value={config}>{content}</SkeletonProvider>;
  }

  AutoSkeleton.displayName = 'NativeAutoSkeleton';

  return {
    AutoSkeleton,
    Skel,
    SkeletonBone,
    transformNativeTree,
  };
}
