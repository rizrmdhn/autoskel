'use client';

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  resolveTheme,
  SkeletonProvider,
  type SkeletonAnimation,
  type SkeletonColorScheme,
  type SkeletonConfig,
  type SkeletonTheme,
} from '@rizrmdhn/autoskel-core';
import { createSkeletonBone } from './bone.js';
import { createSkelPrimitives } from './primitives.js';
import { NativeRuntimeProvider, type NativeRuntimeValue } from './runtimeContext.js';
import { createMeasuredComponents, createTreeTransformer } from './transform.js';
import type {
  BoneComponent,
  NativeStyleAdapter,
  RNPrimitives,
  RNStyle,
  ShimmerRenderer,
} from './types.js';

export interface NativeAutoSkeletonProps {
  /** Show the skeleton instead of the content. */
  loading: boolean;
  /** `shimmer` also fades unless you pass `renderShimmer`. @default 'pulse' */
  animation?: SkeletonAnimation;
  /** Preset that `theme` builds on. @default 'light' */
  colorScheme?: SkeletonColorScheme;
  /** Overrides on top of the preset. */
  theme?: Partial<SkeletonTheme>;
  /** Lines to draw for empty text without `skeletonLines`. @default 1 */
  defaultLines?: number;
  /**
   * Hook-safe Uniwind adapter created at module scope via `createUniwindAdapter(useResolveClassNames)`.
   * Flows automatically through context to both transformed trees and `Skel.*` primitives.
   */
  styleAdapter?: NativeStyleAdapter;
  /**
   * Pure non-hook `className` resolver (do NOT pass a React Hook such as `useResolveClassNames`).
   * Prefer `styleAdapter` for Uniwind.
   */
  resolveClassName?: (className?: string) => RNStyle;
  /** Optional custom shimmer renderer (e.g. Reanimated + LinearGradient) */
  renderShimmer?: ShimmerRenderer;
  /**
   * Fills each bone instead of the built-in color and fade, e.g. with `Skeleton` from React
   * Native Reusables. Position it with `absolute inset-0` or `StyleSheet.absoluteFill`.
   * `animation` is then ignored.
   */
  boneComponent?: BoneComponent;
  /** The real layout. Custom components inside it should use `Skel.*`. */
  children: ReactNode;
}

interface NativeAutoSkeletonBindings {
  AutoSkeleton: (props: NativeAutoSkeletonProps) => ReactNode;
  Skel: ReturnType<typeof createSkelPrimitives>;
  SkeletonBone: ReturnType<typeof createSkeletonBone>;
  transformNativeTree: ReturnType<typeof createTreeTransformer>['transformNativeTree'];
}

const bindingsCache = new WeakMap<RNPrimitives, NativeAutoSkeletonBindings>();

/**
 * Factory binding `@rizrmdhn/autoskel-native` to a concrete React Native module (`react-native`
 * in apps, or a lightweight mock module in Node/Vitest tests).
 *
 * Results are cached per `rn` module reference so component identities stay stable.
 */
export function createNativeAutoSkeleton(rn: RNPrimitives): NativeAutoSkeletonBindings {
  const cached = bindingsCache.get(rn);
  if (cached) return cached;

  const SkeletonBone = createSkeletonBone(rn);
  const measured = createMeasuredComponents(rn, SkeletonBone);
  const { transformNativeTree } = createTreeTransformer(rn, SkeletonBone, measured);
  const Skel = createSkelPrimitives(rn, SkeletonBone, measured);

  function AutoSkeleton({
    loading,
    animation = 'pulse',
    colorScheme = 'light',
    theme: themeOverrides,
    defaultLines = 1,
    styleAdapter,
    resolveClassName,
    renderShimmer,
    boneComponent,
    children,
  }: NativeAutoSkeletonProps) {
    const baseColor = themeOverrides?.baseColor;
    const highlightColor = themeOverrides?.highlightColor;
    const cardBackgroundColor = themeOverrides?.cardBackgroundColor;
    const cardBorderColor = themeOverrides?.cardBorderColor;
    const borderRadius = themeOverrides?.borderRadius;
    const animationDurationMs = themeOverrides?.animationDurationMs;

    const resolvedTheme = useMemo(() => {
      const overrides: Partial<SkeletonTheme> = {};
      if (baseColor !== undefined) overrides.baseColor = baseColor;
      if (highlightColor !== undefined) overrides.highlightColor = highlightColor;
      if (cardBackgroundColor !== undefined) overrides.cardBackgroundColor = cardBackgroundColor;
      if (cardBorderColor !== undefined) overrides.cardBorderColor = cardBorderColor;
      if (borderRadius !== undefined) overrides.borderRadius = borderRadius;
      if (animationDurationMs !== undefined) overrides.animationDurationMs = animationDurationMs;
      return resolveTheme(colorScheme, overrides);
    }, [
      colorScheme,
      baseColor,
      highlightColor,
      cardBackgroundColor,
      cardBorderColor,
      borderRadius,
      animationDurationMs,
    ]);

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

    // Single shared Animated.Value + loop for all descendant bones (zero per-bone loop overhead).
    const [sharedOpacity] = useState(() => new rn.Animated.Value(1));
    const shouldAnimate = loading && animation !== 'none' && !renderShimmer && !boneComponent;

    useEffect(() => {
      if (!shouldAnimate) return;
      const halfDuration = Math.round(resolvedTheme.animationDurationMs / 2);
      const loop = rn.Animated.loop(
        rn.Animated.sequence([
          rn.Animated.timing(sharedOpacity, {
            toValue: 0.45,
            duration: halfDuration,
            useNativeDriver: true,
          }),
          rn.Animated.timing(sharedOpacity, {
            toValue: 1,
            duration: halfDuration,
            useNativeDriver: true,
          }),
        ]),
      );
      loop.start();
      return () => {
        loop.stop();
        rn.Animated.timing(sharedOpacity, {
          toValue: 1,
          duration: 0,
          useNativeDriver: true,
        }).start();
      };
    }, [shouldAnimate, sharedOpacity, resolvedTheme.animationDurationMs]);

    const StyleResolver = styleAdapter?.StyleResolver;
    const runtimeValue = useMemo<NativeRuntimeValue>(
      () => ({
        StyleResolver,
        resolveClassName,
        renderShimmer,
        boneComponent,
        sharedOpacity,
      }),
      [StyleResolver, resolveClassName, renderShimmer, boneComponent, sharedOpacity],
    );

    const content = useMemo(
      () => (loading ? transformNativeTree(children) : children),
      [loading, children],
    );

    return (
      <SkeletonProvider value={config}>
        <NativeRuntimeProvider value={runtimeValue}>
          {content}
        </NativeRuntimeProvider>
      </SkeletonProvider>
    );
  }

  AutoSkeleton.displayName = 'NativeAutoSkeleton';

  const bindings: NativeAutoSkeletonBindings = {
    AutoSkeleton,
    Skel,
    SkeletonBone,
    transformNativeTree,
  };
  bindingsCache.set(rn, bindings);
  return bindings;
}
