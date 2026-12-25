'use client';

import { useMemo, useState } from 'react';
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

/**
 * @internal Returns the same object until a field changes. As a context value, a new object would
 * render every skeleton of the app again.
 */
export function useStableDefaults<T extends { theme?: Partial<SkeletonTheme> }>(defaults: T): T {
  const [stable, setStable] = useState(defaults);
  if (hasSameFields(stable, defaults)) return stable;
  setStable(defaults);
  return defaults;
}

function hasSameFields(a: object, b: object): boolean {
  const left = a as Record<string, unknown>;
  const right = b as Record<string, unknown>;
  return [...Object.keys(left), ...Object.keys(right)].every(
    (key) =>
      Object.is(left[key], right[key]) ||
      (key === 'theme' && hasSameFields(left.theme ?? {}, right.theme ?? {})),
  );
}
