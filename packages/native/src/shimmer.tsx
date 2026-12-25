'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import type { SkeletonTheme } from '@rizrmdhn/autoskel-core';
import type { RNAnimatedValue, RNLayoutEvent, RNPrimitives, RNStyle } from './types.js';

/** The style that draws a gradient, or `undefined` where React Native has none. */
function findGradientStyle({ Platform }: RNPrimitives): string | undefined {
  if (Platform?.OS === 'web') return 'backgroundImage';
  const version = Platform?.constants?.reactNativeVersion;
  // Gradients came with 0.76, and only for the New Architecture.
  if (!version || !('nativeFabricUIManager' in globalThis)) return undefined;
  return version.major > 0 || version.minor >= 76 ? 'experimental_backgroundImage' : undefined;
}

/**
 * The same color, but invisible. iOS mixes `transparent` in as black, which gives a gray edge.
 * For other formats the bone's own color looks the same, unless it is translucent.
 */
export function toInvisible(color: string, baseColor: string): string {
  const hex = /^#([\da-f]{3}|[\da-f]{6})(?:[\da-f]{1,2})?$/i.exec(color)?.[1];
  if (hex) return `#${hex}${hex.length === 3 ? '0' : '00'}`;
  const rgb = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/i.exec(color);
  return rgb ? `rgba(${rgb[1]}, ${rgb[2]}, ${rgb[3]}, 0)` : baseColor;
}

/** The highlight that moves over the bones. Without `isSupported`, use the pulse instead. */
export function createShimmer(rn: RNPrimitives) {
  const gradientStyle = findGradientStyle(rn);
  const gradientKey = gradientStyle ?? 'backgroundImage';

  /** Goes from 0 to 1 while active, and starts over. */
  function useSweep(isActive: boolean, durationMs: number): RNAnimatedValue {
    const [progress] = useState(() => new rn.Animated.Value(0));

    useEffect(() => {
      if (!isActive) return;
      // It stopped halfway when the last load ended, and a native loop would start each round there.
      progress.setValue?.(0);
      const loop = rn.Animated.loop(
        rn.Animated.timing(progress, {
          toValue: 1,
          duration: durationMs,
          // React Native for Web has no native driver, and with it on, a loop there runs only once.
          useNativeDriver: rn.Platform?.OS !== 'web',
        }),
      );
      loop.start();
      return () => loop.stop();
    }, [isActive, progress, durationMs]);

    return progress;
  }

  /** Moves over one bone. The native driver only moves by pixels, so it needs the width. */
  function Highlight({
    progress,
    width,
    theme,
  }: {
    progress: RNAnimatedValue;
    width: number;
    theme: SkeletonTheme;
  }) {
    const { baseColor, highlightColor } = theme;
    const style = useMemo<RNStyle>(() => {
      const edge = toInvisible(highlightColor, baseColor);
      const start = rn.I18nManager?.isRTL ? width : -width;
      const translateX = progress.interpolate?.({ inputRange: [0, 1], outputRange: [start, -start] });
      return {
        position: 'absolute',
        top: 0,
        bottom: 0,
        left: 0,
        width,
        [gradientKey]: `linear-gradient(90deg, ${edge} 0%, ${highlightColor} 50%, ${edge} 100%)`,
        transform: [{ translateX }],
      };
    }, [progress, width, baseColor, highlightColor]);

    return <rn.Animated.View style={style} />;
  }

  Highlight.displayName = 'Highlight';

  /** The width of a bone: the given one, or else measured. */
  function useBoneWidth(width: unknown) {
    const [measured, setMeasured] = useState(0);
    const onLayout = useCallback(
      (event: RNLayoutEvent) => setMeasured(event.nativeEvent.layout.width),
      [],
    );
    return typeof width === 'number' ? { width } : { width: measured, onLayout };
  }

  return { isSupported: gradientStyle !== undefined, useSweep, useBoneWidth, Highlight };
}
