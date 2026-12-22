/** `shimmer` sweeps a highlight across, `pulse` fades in and out, `none` is static. */
export type SkeletonAnimation = 'shimmer' | 'pulse' | 'none';

/** What a bone stands for. `ignore` skips the element and everything inside it. */
export type SkeletonRole =
  | 'card'
  | 'text'
  | 'media'
  | 'control'
  | 'block'
  | 'circle'
  | 'ignore';

export type SkeletonColorScheme = 'light' | 'dark';

/** Any CSS color works on the web, including `var(--token)`. */
export interface SkeletonTheme {
  /** Color of the bones. */
  baseColor: string;
  /** Color of the moving highlight in the `shimmer` animation. */
  highlightColor: string;
  /** Background of card outlines. */
  cardBackgroundColor: string;
  /** Border of card outlines. */
  cardBorderColor: string;
  /** Corner radius in pixels, for elements without their own. */
  borderRadius: number;
  /** Length of one animation cycle in milliseconds. */
  animationDurationMs: number;
}

/** The resolved settings that `useSkeleton` returns. */
export interface SkeletonConfig {
  loading: boolean;
  animation: SkeletonAnimation;
  theme: SkeletonTheme;
  minLineHeight: number;
  defaultLines: number;
}

/** One measured bone, in pixels relative to the skeleton's wrapper. */
export interface SkeletonRect {
  id: string;
  role: Exclude<SkeletonRole, 'ignore'>;
  x: number;
  y: number;
  width: number;
  height: number;
  borderRadius: number | string;
  zIndex: number;
  borderWidth?: number;
}

export interface RawTextRect {
  x: number;
  y: number;
  width: number;
  height: number;
  borderRadius: number;
  groupKey: string;
  fontSize: number;
}

export interface ChromeDescriptor {
  backgroundColor?: string | null;
  borderWidth?: number | null;
  borderColor?: string | null;
  hasShadow?: boolean;
}

export type StyleObject = Record<string, unknown>;

export type ClassNameResolver = (className: string) => StyleObject;
