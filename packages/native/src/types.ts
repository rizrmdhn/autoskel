import type { ComponentType, ReactNode } from 'react';
import type { SkeletonAnimation, SkeletonRole, SkeletonTheme } from '@rizrmdhn/autoskel-core';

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
  interpolate?: (config: {
    inputRange: number[];
    outputRange: Array<number | string>;
  }) => unknown;
}

export interface RNAnimatedComposite {
  start: (cb?: () => void) => void;
  stop: () => void;
}

export interface RNPrimitives {
  View: ComponentType<Record<string, unknown>>;
  Text: ComponentType<Record<string, unknown>>;
  Image: ComponentType<Record<string, unknown>>;
  Pressable?: ComponentType<Record<string, unknown>>;
  TouchableOpacity?: ComponentType<Record<string, unknown>>;
  TextInput?: ComponentType<Record<string, unknown>>;
  ScrollView?: ComponentType<Record<string, unknown>>;
  StyleSheet: {
    flatten: (style?: RNStyleProp) => RNStyle;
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

export type UniwindResolveHook = (className: string) => RNStyle;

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
  skeletonRole?: SkeletonRole;
  skeletonLines?: number;
  className?: string;
  style?: RNStyleProp;
}

export interface ShimmerRenderContext {
  role: Exclude<SkeletonRole, 'ignore'>;
  width?: number | string;
  height?: number | string;
  borderRadius: number;
  theme: SkeletonTheme;
  animation: SkeletonAnimation;
  className?: string;
  style?: RNStyleProp;
}

export type ShimmerRenderer = (ctx: ShimmerRenderContext) => ReactNode;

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
  'position',
  'top',
  'right',
  'bottom',
  'left',
  'zIndex',
] as const;

export function extractLayoutStyle(flatStyle: RNStyle): RNStyle {
  const out: RNStyle = {};
  for (const key of LAYOUT_KEYS) {
    if (flatStyle[key] !== undefined) {
      out[key] = flatStyle[key];
    }
  }
  return out;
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
