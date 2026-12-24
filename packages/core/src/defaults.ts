import type { SkeletonTheme } from './types.js';

function withoutUndefined<T extends object>(value: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(value).filter(([, entry]) => entry !== undefined),
  ) as Partial<T>;
}

/** Props win over defaults, except when `undefined`. `theme` is merged field by field. */
export function mergeSkeletonDefaults<T extends { theme?: Partial<SkeletonTheme> }>(
  defaults: Partial<T>,
  props: T,
): T {
  const merged: T = { ...props, ...defaults, ...withoutUndefined(props) };
  if (defaults.theme && props.theme) {
    merged.theme = { ...defaults.theme, ...withoutUndefined(props.theme) };
  }
  return merged;
}
