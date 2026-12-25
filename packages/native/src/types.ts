import type { ComponentType, ReactNode } from 'react';
import type { SkeletonAnimation, SkeletonBoneRole, SkeletonRole, SkeletonTheme } from '@rizrmdhn/autoskel-core';

export type RNStyle = Record<string, unknown>;
export type RNStyleProp = RNStyle | RNStyle[] | false | null | undefined;

export interface RNLayoutEvent {
  nativeEvent: {
    layout: {
      x: number;
      y: number;
      width: number;
      height: number;
    };
  };
}

export interface RNAnimatedValue {
  setValue?: (value: number) => void;
  interpolate?: (config: {
    inputRange: number[];
    outputRange: Array<number | string>;
  }) => unknown;
}

export interface RNAnimatedComposite {
  start: (cb?: () => void) => void;
  stop: () => void;
}

export interface RNAccessibilityInfo {
  isReduceMotionEnabled: () => Promise<boolean> | undefined;
  addEventListener: (
    event: 'reduceMotionChanged',
    handler: (enabled: boolean) => void,
  ) => unknown;
}

export interface RNAppearance {
  getColorScheme: () => string | null | undefined;
  addChangeListener: (listener: () => void) => { remove: () => void } | undefined;
}

export interface RNPlatform {
  OS: string;
  constants?: { reactNativeVersion?: { major: number; minor: number } };
}

export interface RNPrimitives {
  /** Used to find out if `shimmer` can draw a gradient. Without it, `shimmer` fades. */
  Platform?: RNPlatform;
  /** Used by `colorScheme="auto"`. */
  Appearance?: RNAppearance;
  /** Used to stop the built-in animation when Reduce Motion is on. */
  AccessibilityInfo?: RNAccessibilityInfo;
  View: ComponentType<Record<string, unknown>>;
  Text: ComponentType<Record<string, unknown>>;
  Image: ComponentType<Record<string, unknown>>;
  Pressable?: ComponentType<Record<string, unknown>>;
  TouchableOpacity?: ComponentType<Record<string, unknown>>;
  TextInput?: ComponentType<Record<string, unknown>>;
  ScrollView?: ComponentType<Record<string, unknown>>;
  StyleSheet: {
    /** React Native returns `undefined` when there is no style. */
    flatten: (style?: RNStyleProp) => RNStyle | undefined;
  };
  Animated: {
    View: ComponentType<Record<string, unknown>>;
    Value: new (value: number) => RNAnimatedValue;
    loop: (animation: RNAnimatedComposite) => RNAnimatedComposite;
    sequence: (animations: RNAnimatedComposite[]) => RNAnimatedComposite;
    timing: (
      value: RNAnimatedValue,
      config: {
        toValue: number;
        duration: number;
        useNativeDriver?: boolean;
      },
    ) => RNAnimatedComposite;
  };
}

/** `object` rather than `RNStyle`, so Uniwind's own style type is accepted without a cast. */
export type UniwindResolveHook = (className: string) => object | undefined;

export interface ClassNameResolverRenderProps {
  className?: string;
  children: (resolvedClassStyle: RNStyle) => ReactNode;
}

export interface NativeStyleAdapter {
  /**
   * Hook-safe React component that calls Uniwind's `useResolveClassNames` unconditionally
   * at top-level (100% Rules of Hooks & React Compiler compliant).
   */
  StyleResolver: ComponentType<ClassNameResolverRenderProps>;
}

export interface SkeletonMetaProps {
  /** Override what this element is detected as. */
  skeletonRole?: SkeletonRole;
  /** Number of text lines to draw, instead of measuring them. */
  skeletonLines?: number;
  className?: string;
  style?: RNStyleProp;
}

export interface ShimmerRenderContext {
  role: SkeletonBoneRole;
  width?: number | string;
  height?: number | string;
  borderRadius: number;
  theme: SkeletonTheme;
  animation: SkeletonAnimation;
  className?: string;
  style?: RNStyleProp;
}

/** Fills one bone with its own color and animation. The bone has the size and rounded corners. */
export type BoneComponent = ComponentType;

/** Draws a single bone, for example with Reanimated and a gradient. */
export type ShimmerRenderer = (ctx: ShimmerRenderContext) => ReactNode;

/** For containers while loading: they stay in the tree, but may be labelled with sample data. */
export const UNLABELLED_PROPS: Record<string, unknown> = Object.freeze({
  accessible: false,
  accessibilityLabel: undefined,
  accessibilityHint: undefined,
  accessibilityValue: undefined,
  'aria-label': undefined,
  'aria-valuetext': undefined,
});

export const INNER_HIDDEN_STYLE: RNStyle = Object.freeze({
  opacity: 0,
  margin: 0,
  marginTop: 0,
  marginRight: 0,
  marginBottom: 0,
  marginLeft: 0,
  marginHorizontal: 0,
  marginVertical: 0,
});

const LAYOUT_KEYS = [
  'display',
  'flex',
  'flexGrow',
  'flexShrink',
  'flexBasis',
  'width',
  'height',
  'minWidth',
  'minHeight',
  'maxWidth',
  'maxHeight',
  'aspectRatio',
  'alignSelf',
  'margin',
  'marginTop',
  'marginRight',
  'marginBottom',
  'marginLeft',
  'marginHorizontal',
  'marginVertical',
  'marginStart',
  'marginEnd',
  'marginInline',
  'marginInlineStart',
  'marginInlineEnd',
  'marginBlock',
  'marginBlockStart',
  'marginBlockEnd',
  'position',
  'inset',
  'insetInline',
  'insetInlineStart',
  'insetInlineEnd',
  'insetBlock',
  'insetBlockStart',
  'insetBlockEnd',
  'start',
  'end',
  'top',
  'right',
  'bottom',
  'left',
  'zIndex',
] as const;

export function extractLayoutStyle(flatStyle: RNStyle | undefined): RNStyle {
  const out: RNStyle = {};
  if (!flatStyle) return out;
  for (const key of LAYOUT_KEYS) {
    if (flatStyle[key] !== undefined) {
      out[key] = flatStyle[key];
    }
  }
  return out;
}

/**
 * The rest of the style, for an element measured inside a wrapper that already
 * has the layout style. Keeping both would apply `width: '50%'` twice.
 */
export function omitLayoutStyle(flatStyle: RNStyle | undefined): RNStyle {
  const out: RNStyle = { ...flatStyle };
  for (const key of LAYOUT_KEYS) {
    delete out[key];
  }
  return out;
}

/** `Pressable` also accepts a function of its press state as `style`. */
export function resolveControlStyle(style: unknown): RNStyleProp {
  return (typeof style === 'function' ? style({ pressed: false }) : style) as RNStyleProp;
}

export function getComponentLabel(type: unknown): string {
  if (typeof type === 'string') return type;
  if (typeof type === 'function') {
    const fn = type as { displayName?: string; name?: string };
    return fn.displayName || fn.name || '';
  }
  if (typeof type === 'object' && type !== null) {
    const obj = type as {
      displayName?: string;
      render?: { displayName?: string; name?: string };
    };
    return obj.displayName || obj.render?.displayName || obj.render?.name || '';
  }
  return '';
}

export function toNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}
