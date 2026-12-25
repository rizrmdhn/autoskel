'use client';

import { useMemo } from 'react';
import type { SkeletonTheme } from './types.js';

/** @internal Returns the same object until a field changes, so an inline `theme` is fine. */
export function useStableTheme(theme: Partial<SkeletonTheme> = {}): Partial<SkeletonTheme> {
  const {
    baseColor,
    highlightColor,
    cardBackgroundColor,
    cardBorderColor,
    borderRadius,
    animationDurationMs,
  } = theme;
  return useMemo(
    () => ({
      baseColor,
      highlightColor,
      cardBackgroundColor,
      cardBorderColor,
      borderRadius,
      animationDurationMs,
    }),
    [
      baseColor,
      highlightColor,
      cardBackgroundColor,
      cardBorderColor,
      borderRadius,
      animationDurationMs,
    ],
  );
}
