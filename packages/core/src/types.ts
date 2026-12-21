export type SkeletonAnimation = 'shimmer' | 'pulse' | 'none';

export type SkeletonRole =
  | 'card'
  | 'text'
  | 'media'
  | 'control'
  | 'block'
  | 'circle'
  | 'ignore';

export type SkeletonColorScheme = 'light' | 'dark';

export interface SkeletonTheme {
  baseColor: string;
  highlightColor: string;
  cardBackgroundColor: string;
  cardBorderColor: string;
  borderRadius: number;
  animationDurationMs: number;
}

export interface SkeletonConfig {
  loading: boolean;
  animation: SkeletonAnimation;
  theme: SkeletonTheme;
  minLineHeight: number;
  defaultLines: number;
}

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
