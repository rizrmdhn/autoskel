import type { SkeletonTheme } from './types.js';

function withoutUndefined<T extends object>(value: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(value).filter(([, entry]) => entry !== undefined),
  ) as Partial<T>;
}

/** @internal Puts `overrides` on top of `base`, except fields that are `undefined`. */
export function mergeTheme<T extends Partial<SkeletonTheme>>(
  base: T,
  overrides?: Partial<SkeletonTheme>,
): T {
  return overrides ? { ...base, ...withoutUndefined(overrides) } : base;
}

/** Props win over defaults, except when `undefined`. `theme` is merged field by field. */
export function mergeSkeletonDefaults<T extends { theme?: Partial<SkeletonTheme> }>(
  defaults: Partial<T>,
  props: T,
): T {
  const merged: T = { ...props, ...defaults, ...withoutUndefined(props) };
  if (defaults.theme && props.theme) {
    merged.theme = mergeTheme(defaults.theme, props.theme);
  }
  return merged;
}
