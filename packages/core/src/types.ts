/** `shimmer` sweeps a highlight across, `pulse` fades in and out, `none` is static. */
export type SkeletonAnimation = 'shimmer' | 'pulse' | 'none';

/**
 * What a bone stands for. `ignore` hides an element and everything inside it without
 * drawing bones. `keep` leaves it visible and usable while the rest is loading.
 */
export type SkeletonRole =
  | 'card'
  | 'text'
  | 'media'
  | 'control'
  | 'block'
  | 'circle'
  | 'ignore'
  | 'keep';

/** The roles that are drawn. */
export type SkeletonBoneRole = Exclude<SkeletonRole, 'ignore' | 'keep'>;

export type SkeletonColorScheme = 'light' | 'dark';

/** Any CSS color works on the web, including `var(--token)`. */
export interface SkeletonTheme {
  /** Color of the bones. */
  baseColor: string;
  /** Color of the moving highlight in the `shimmer` animation. */
  highlightColor: string;
  /** Background of cards. On the web, cards keep their own background unless you set this. */
  cardBackgroundColor: string;
  /** Border of cards. On the web, cards keep their own border color unless you set this. */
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

/** Colors and borders copied from the real element. All values are CSS values. */
export interface SkeletonSurface {
  backgroundColor?: string;
  /** Gradients only. */
  backgroundImage?: string;
  borderColor?: string;
  /** Top, right, bottom and left widths in pixels. */
  borderWidths?: readonly [number, number, number, number];
}

/** One measured bone, in pixels relative to the skeleton's wrapper. */
export interface SkeletonRect extends SkeletonSurface {
  id: string;
  role: SkeletonBoneRole;
  x: number;
  y: number;
  width: number;
  height: number;
  borderRadius: number | string;
  zIndex: number;
  /** The widest side of a card's border. `borderWidths` has each side. */
  borderWidth?: number;
  /** Shimmer color of a bone on a colored card. The theme's is used when left out. */
  highlightColor?: string;
  /** The real card stays visible, because it has kept content. Only its `sections` are drawn. */
  isFrame?: boolean;
  /** Tinted or bordered parts of a card, such as its header or footer. */
  sections?: SkeletonCardSection[];
}

/** Part of a card with its own surface, in pixels relative to the card. */
export interface SkeletonCardSection extends SkeletonSurface {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface RawTextRect {
  x: number;
  y: number;
  width: number;
  height: number;
  borderRadius: number;
  groupKey: string;
  backgroundColor?: string;
  highlightColor?: string;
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
