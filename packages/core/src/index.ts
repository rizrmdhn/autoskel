export type {
  ChromeDescriptor,
  ClassNameResolver,
  RawTextRect,
  SkeletonAnimation,
  SkeletonCardSection,
  SkeletonColorScheme,
  SkeletonConfig,
  SkeletonRect,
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

export {
  DEFAULT_SKELETON_CONFIG,
  SkeletonContext,
  SkeletonLoadingContext,
  SkeletonProvider,
  useSkeleton,
  useSkeletonLoading,
  type SkeletonProviderProps,
} from './context.js';

export {
  SkeletonPlaceholder,
  SkeletonRepeat,
  type SkeletonPlaceholderProps,
  type SkeletonRepeatProps,
} from './components.js';
