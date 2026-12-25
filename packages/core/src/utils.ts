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
  synthesizeTextLines,
} from './classify.js';

export { mergeTheme } from './defaults.js';
export { watchForEmptySkeleton, type EmptySkeletonCheck } from './dev.js';
