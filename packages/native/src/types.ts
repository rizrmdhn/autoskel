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
  announceForAccessibility?: (message: string) => void;
  announceForAccessibilityWithOptions?: (message: string, options: { queue: boolean }) => void;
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
  /** Used to stop the built-in animation when Reduce Motion is on, and for `loadedMessage`. */
  AccessibilityInfo?: RNAccessibilityInfo;
  /** Used to move `shimmer` from right to left. */
  I18nManager?: { isRTL?: boolean };
  /** Used to animate only the bones on and around the screen. */
  Dimensions?: { get: (dimension: 'window') => { width: number; height: number } };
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
