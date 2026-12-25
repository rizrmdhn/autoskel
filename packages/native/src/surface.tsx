'use client';

import { createContext, useContext, useMemo, type ReactNode } from 'react';
import {
  blend,
  isColoredSurface,
  parseColor,
  useSkeleton,
  type ParsedColor,
  type SkeletonTheme,
} from '@rizrmdhn/autoskel-core';
import { useNativeRuntime } from './runtimeContext.js';
import type { RNStyle } from './types.js';

/** The color behind the bones, or `null` when no card around them has a readable one. */
export const SurfaceContext = createContext<ParsedColor | null>(null);

type BoneColors = Pick<SkeletonTheme, 'baseColor' | 'highlightColor'>;

// Text has no inherited color in React Native, so unlike on the web, these are fixed.
const ON_DARK: BoneColors = {
  baseColor: 'rgba(255, 255, 255, 0.25)',
  highlightColor: 'rgba(255, 255, 255, 0.45)',
};
const ON_LIGHT: BoneColors = {
  baseColor: 'rgba(15, 23, 42, 0.25)',
  highlightColor: 'rgba(15, 23, 42, 0.45)',
};

/** The average of a gradient, or a single color. */
function readSurface(backgroundColor: unknown, gradient: unknown): ParsedColor | null {
  const colors = Array.isArray(gradient) ? gradient : [backgroundColor];
  const parsed = colors
    .map((color) => (typeof color === 'string' ? parseColor(color) : null))
    .filter((color) => color !== null);
  if (parsed.length === 0) return null;
  const average = (i: 0 | 1 | 2 | 3) =>
    parsed.reduce((sum, color) => sum + color[i], 0) / parsed.length;
  return [average(0), average(1), average(2), average(3)];
}

/** Tells the bones inside a container which color is behind them. */
export function Surface({
  style,
  gradient,
  children,
}: {
  style: RNStyle;
  /** `colors` of a gradient component. */
  gradient?: unknown;
  children: ReactNode;
}) {
  const outer = useContext(SurfaceContext);
  const { baseColor } = useSkeleton().theme;
  const { backgroundColor } = style;
  const surface = useMemo(() => {
    const own = readSurface(backgroundColor, gradient);
    // Without a known color behind it, a translucent card should not count as an opaque one.
    return own ? blend(own, outer ?? parseColor(baseColor)) : outer;
  }, [backgroundColor, gradient, outer, baseColor]);

  return <SurfaceContext.Provider value={surface}>{children}</SurfaceContext.Provider>;
}

/** The theme, with colors that stand out on a colored card. A custom `baseColor` stays. */
export function useBoneTheme(): SkeletonTheme {
  const { theme } = useSkeleton();
  const { keepBoneColor } = useNativeRuntime();
  const surface = useContext(SurfaceContext);
  return useMemo(() => {
    const bone = parseColor(theme.baseColor);
    if (keepBoneColor || !surface || !bone || !isColoredSurface(surface, bone)) return theme;
    return { ...theme, ...(surface[0] < 0.75 ? ON_DARK : ON_LIGHT) };
  }, [theme, keepBoneColor, surface]);
}
