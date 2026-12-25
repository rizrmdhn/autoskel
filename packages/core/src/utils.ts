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

export { hasCardChrome, parseSkeletonRole } from './classify.js';
export {
  blend,
  isColoredSurface,
  isTransparentColor,
  looksAlike,
  parseColor,
  type ParsedColor,
} from './color.js';
export {
  areSkeletonRectsEqual,
  mergeInlineTextRects,
  round2,
  synthesizeTextLines,
} from './geometry.js';
export {
  DEFAULT_DARK_THEME,
  DEFAULT_LIGHT_THEME,
  SHADCN_THEME,
  resolveTheme,
} from './presets.js';
export { mergeTheme } from './defaults.js';
export { watchSkeleton, type SkeletonWatch } from './dev.js';
