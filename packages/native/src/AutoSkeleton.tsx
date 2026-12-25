'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  resolveTheme,
  SkeletonProvider,
  useLoadedEffect,
  useSkeletonLoading,
  useSkeletonTiming,
  useStableTheme,
  watchSkeleton,
  type SkeletonAnimation,
  type SkeletonColorScheme,
  type SkeletonConfig,
  type SkeletonTheme,
} from '@rizrmdhn/autoskel-core';
import { createSkeletonBone } from './bone.js';
import { createDarkModeHook } from './colorScheme.js';
import { useWithDefaults } from './defaults.js';
import { findEmptyList } from './dev.js';
import { createFadeLayer, type FadingBones } from './fade.js';
import { createMeasuredComponents } from './measured.js';
import { createSkelBindings } from './primitives.js';
import { createPulseHook } from './pulse.js';
import { createReduceMotionHook } from './reduceMotion.js';
import { NativeRuntimeProvider, useNativeRuntime, type NativeRuntimeValue } from './runtimeContext.js';
import { createShimmer } from './shimmer.js';
import { createTreeTransformer } from './transform.js';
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
  /** Milliseconds to wait before drawing bones, so fast loads show none. @default 0 */
  delay?: number;
  /** Milliseconds a skeleton stays once drawn, so it does not flash. @default 0 */
  minDuration?: number;
  /**
   * Milliseconds the bones take to fade out over the content. Needs React Native 0.82 or newer.
   * @default 0
   */
  fadeDuration?: number;
  /**
   * `shimmer` needs React Native 0.76 or newer with the New Architecture, and fades otherwise.
   * Becomes `none` when Reduce Motion is on.
   * @default 'pulse'
   */
  animation?: SkeletonAnimation;
  /**
   * Preset that `theme` builds on. `auto` follows the system, or `Appearance.setColorScheme`.
   * @default 'light'
   */
  colorScheme?: SkeletonColorScheme | 'auto';
  /** Overrides on top of the preset. */
  theme?: Partial<SkeletonTheme>;
  /** Lines to draw for empty text without `skeletonLines`. @default 1 */
  defaultLines?: number;
  /**
   * Hook-safe Uniwind adapter created at module scope via `createUniwindAdapter(useResolveClassNames)`.
   * For NativeWind 5, use `createNativeWindAdapter(useCssElement)`.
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
  /** Label for screen readers while loading. @default 'Loading content' */
  ariaLabel?: string;
  /**
   * Announced by screen readers when loading ends, for example `Orders loaded`. Nothing is announced
   * without it, or when the whole component is removed instead, such as a Suspense fallback.
   */
  loadedMessage?: string;
  /** The real layout. Custom components inside it should use `Skel.*`. */
  children: ReactNode;
}

export interface NativeAutoSkeletonBindings {
  AutoSkeleton: (props: NativeAutoSkeletonProps) => ReactNode;
  Skel: ReturnType<typeof createSkelBindings>['Skel'];
  SkeletonBone: ReturnType<typeof createSkeletonBone>;
  withSkeleton: ReturnType<typeof createSkelBindings>['withSkeleton'];
  transformNativeTree: ReturnType<typeof createTreeTransformer>['transformNativeTree'];
  /** @internal Used by the JSX runtime. */
  replacements: ReturnType<typeof createSkelBindings>['replacements'];
  /** @internal Used by the JSX runtime. */
  registered: ReturnType<typeof createSkelBindings>['registered'];
}

/** Absolute, so it takes no space and adds no `gap` in the parent. */
const STATUS_STYLE: RNStyle = { position: 'absolute', top: 0, left: 0, width: 1, height: 1 };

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

  const useReduceMotion = createReduceMotionHook(rn);
  const useDarkMode = createDarkModeHook(rn);
  const usePulse = createPulseHook(rn);
  const { isSupported: canShimmer, useSweep } = createShimmer(rn);
  const SkeletonBone = createSkeletonBone(rn);
  const measured = createMeasuredComponents(rn, SkeletonBone);
  const FadeLayer = createFadeLayer(rn, SkeletonBone);
  const { Skel, replacements, registered, withSkeleton } = createSkelBindings(rn, SkeletonBone, measured);
  const { transformNativeTree } = createTreeTransformer(rn, SkeletonBone, measured, registered);

  function AutoSkeleton(props: NativeAutoSkeletonProps) {
    const {
      loading: requestedLoading,
      delay = 0,
      minDuration = 0,
      fadeDuration: requestedFadeDuration = 0,
      animation: requestedAnimation = 'pulse',
      colorScheme: requestedColorScheme = 'light',
      theme,
      defaultLines = 1,
      styleAdapter,
      resolveClassName,
      renderShimmer,
      boneComponent,
      ariaLabel = 'Loading content',
      loadedMessage,
      children,
    } = useWithDefaults(props);
    const reduceMotion = useReduceMotion();
    const fadeDuration = reduceMotion ? 0 : requestedFadeDuration;
    const canFade = fadeDuration > 0;
    const timing = useSkeletonTiming(requestedLoading, delay, minDuration, fadeDuration);
    const { active: loading, fading } = timing;
    const [fadingBones] = useState<FadingBones>(() => new Map());
    const insideLoading = useSkeletonLoading();
    const { waiting: isOuterWaiting = false, onDraw: onOuterDraw } = useNativeRuntime();
    const outerWaiting = isOuterWaiting && insideLoading;
    const waiting = timing.waiting || outerWaiting;

    const hasDrawnRef = useRef(false);
    const childrenRef = useRef(children);
    useEffect(() => {
      if (loading) childrenRef.current = children;
    });
    const onDraw = useCallback(() => {
      hasDrawnRef.current = true;
      onOuterDraw?.();
    }, [onOuterDraw]);
    // Runs after the effects of the bones, so they have reported by now.
    useEffect(() => {
      if (!loading) return;
      return watchSkeleton({
        platform: 'native',
        isEmpty: () => !hasDrawnRef.current,
        findCause: () => findEmptyList(childrenRef.current),
      });
    }, [loading]);

    useLoadedEffect(loading, () => {
      // Inside another skeleton that is still loading, the content is not there yet.
      if (!loadedMessage || insideLoading) return;
      const info = rn.AccessibilityInfo;
      // Queued, or VoiceOver drops it when something else is read at that moment.
      if (info?.announceForAccessibilityWithOptions) {
        info.announceForAccessibilityWithOptions(loadedMessage, { queue: true });
      } else {
        info?.announceForAccessibility?.(loadedMessage);
      }
    });

    const isDarkMode = useDarkMode();
    const autoColorScheme = isDarkMode ? 'dark' : 'light';
    const colorScheme = requestedColorScheme === 'auto' ? autoColorScheme : requestedColorScheme;
    const animation = reduceMotion ? 'none' : requestedAnimation;
    const themeOverrides = useStableTheme(theme);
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

    // One animation for all bones inside, instead of one for each.
    const shouldAnimate =
      (loading || fading) && !waiting && animation !== 'none' && !renderShimmer && !boneComponent;
    const isShimmer = canShimmer && animation === 'shimmer';
    const { animationDurationMs } = resolvedTheme;
    const sharedOpacity = usePulse(shouldAnimate && !isShimmer, animationDurationMs);
    const progress = useSweep(shouldAnimate && isShimmer, animationDurationMs);
    const sharedProgress = isShimmer ? progress : undefined;

    const StyleResolver = styleAdapter?.StyleResolver;
    const keepBoneColor = themeOverrides.baseColor !== undefined;
    const runtimeValue = useMemo<NativeRuntimeValue>(
      () => ({
        StyleResolver,
        resolveClassName,
        renderShimmer,
        boneComponent,
        sharedOpacity,
        sharedProgress,
        keepBoneColor,
        waiting,
        fadingBones: canFade ? fadingBones : undefined,
        onDraw,
      }),
      [
        StyleResolver,
        resolveClassName,
        renderShimmer,
        boneComponent,
        sharedOpacity,
        sharedProgress,
        keepBoneColor,
        waiting,
        canFade,
        fadingBones,
        onDraw,
      ],
    );

    const content = useMemo(
      () => (loading ? transformNativeTree(children) : children),
      [loading, children],
    );

    return (
      <SkeletonProvider value={config}>
        <NativeRuntimeProvider value={runtimeValue}>
          {/* No wrapper around the content: it would change the layout. */}
          {loading && !insideLoading && (
            <rn.View
              accessible={true}
              role="status"
              aria-label={ariaLabel}
              aria-busy={true}
              pointerEvents="none"
              style={STATUS_STYLE}
            />
          )}
          {content}
          {canFade && (
            <FadeLayer loading={loading} fading={fading} duration={fadeDuration} bones={fadingBones} />
          )}
        </NativeRuntimeProvider>
      </SkeletonProvider>
    );
  }

  AutoSkeleton.displayName = 'NativeAutoSkeleton';

  const bindings: NativeAutoSkeletonBindings = {
    AutoSkeleton,
    Skel,
    SkeletonBone,
    withSkeleton,
    transformNativeTree,
    replacements,
    registered,
  };
  bindingsCache.set(rn, bindings);
  return bindings;
}
