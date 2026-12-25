// Everything that does not need React. `index.ts` adds the React parts.
export type {
  ChromeDescriptor,
  ClassNameResolver,
  RawTextRect,
  SkeletonAnimation,
  SkeletonCardSection,
  SkeletonColorScheme,
  SkeletonConfig,
  SkeletonRect,
  SkeletonBoneRole,
  SkeletonRole,
  SkeletonSurface,
  SkeletonTheme,
  StyleObject,
} from './types.js';

export {
  DEFAULT_DARK_THEME,
  DEFAULT_LIGHT_THEME,
  SHADCN_THEME,
  areSkeletonRectsEqual,
  hasCardChrome,
  isTransparentColor,
  mergeInlineTextRects,
  parseSkeletonRole,
  resolveTheme,
  round2,
  synthesizeTextLines,
} from './classify.js';

export { blend, isColoredSurface, looksAlike, parseColor, type ParsedColor } from './color.js';
export { mergeTheme } from './defaults.js';
export { watchSkeleton, type SkeletonWatch } from './dev.js';
