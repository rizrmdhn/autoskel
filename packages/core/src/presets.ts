import { mergeTheme } from './defaults.js';
import type { SkeletonColorScheme, SkeletonTheme } from './types.js';

/** Used when `colorScheme` is `light`, the default. */
export const DEFAULT_LIGHT_THEME: SkeletonTheme = {
  baseColor: '#e2e8f0',
  highlightColor: '#f8fafc',
  cardBackgroundColor: 'rgba(255, 255, 255, 0.92)',
  cardBorderColor: 'rgba(226, 232, 240, 0.9)',
  borderRadius: 8,
  animationDurationMs: 1400,
};

/** Used when `colorScheme` is `dark`. */
export const DEFAULT_DARK_THEME: SkeletonTheme = {
  baseColor: '#334155',
  highlightColor: '#475569',
  cardBackgroundColor: 'rgba(15, 23, 42, 0.85)',
  cardBorderColor: 'rgba(51, 65, 85, 0.9)',
  borderRadius: 8,
  animationDurationMs: 1400,
};

/**
 * Colors from shadcn/ui's CSS variables, so they follow your theme and dark mode.
 * Web only: React Native has no CSS variables.
 */
export const SHADCN_THEME: SkeletonTheme = {
  baseColor: 'var(--muted, #e2e8f0)',
  highlightColor:
    'color-mix(in oklab, var(--muted, #e2e8f0) 86%, var(--foreground, #0f172a))',
  cardBackgroundColor: 'var(--card, #ffffff)',
  cardBorderColor: 'var(--border, #e2e8f0)',
  borderRadius: 8,
  animationDurationMs: 1400,
};

/** Merges `overrides` into the preset for `colorScheme`. */
export function resolveTheme(
  colorScheme: SkeletonColorScheme = 'light',
  overrides?: Partial<SkeletonTheme>,
): SkeletonTheme {
  return mergeTheme(colorScheme === 'dark' ? DEFAULT_DARK_THEME : DEFAULT_LIGHT_THEME, overrides);
}
