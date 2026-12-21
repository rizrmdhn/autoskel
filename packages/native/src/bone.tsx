import { useEffect, useRef } from 'react';
import { useSkeleton, type SkeletonRole } from '@autoskel/core';
import type { RNPrimitives, RNStyle, RNStyleProp, ShimmerRenderer } from './types.js';

export interface SkeletonBoneProps {
  role?: Exclude<SkeletonRole, 'ignore'>;
  width?: number | string;
  height?: number | string;
  borderRadius?: number;
  className?: string;
  style?: RNStyleProp;
  renderShimmer?: ShimmerRenderer;
}

export function createSkeletonBone(rn: RNPrimitives) {
  function SkeletonBone({
    role = 'block',
    width,
    height,
    borderRadius,
    className,
    style,
    renderShimmer,
  }: SkeletonBoneProps) {
    const { animation, theme } = useSkeleton();
    const opacityRef = useRef(new rn.Animated.Value(1));

    useEffect(() => {
      if (animation === 'none') return;
      const value = opacityRef.current;
      const loop = rn.Animated.loop(
        rn.Animated.sequence([
          rn.Animated.timing(value, {
            toValue: 0.45,
            duration: Math.round(theme.animationDurationMs / 2),
            useNativeDriver: true,
          }),
          rn.Animated.timing(value, {
            toValue: 1,
            duration: Math.round(theme.animationDurationMs / 2),
            useNativeDriver: true,
          }),
        ]),
      );
      loop.start();
      return () => {
        loop.stop();
      };
    }, [animation, theme.animationDurationMs]);

    const resolvedRadius =
      borderRadius !== undefined
        ? borderRadius
        : role === 'circle'
          ? 9999
          : theme.borderRadius;

    if (renderShimmer) {
      return (
        <>
          {renderShimmer({
            role,
            width,
            height,
            borderRadius: resolvedRadius,
            theme,
            animation,
            className,
            style,
          })}
        </>
      );
    }

    const baseStyle: RNStyle = {
      backgroundColor: theme.baseColor,
      borderRadius: resolvedRadius,
      overflow: 'hidden',
      ...(width !== undefined ? { width } : null),
      ...(height !== undefined ? { height } : null),
    };

    const flat = rn.StyleSheet.flatten(style);
    const mergedStyle: RNStyle = {
      ...flat,
      ...baseStyle,
      opacity: animation === 'none' ? 1 : opacityRef.current,
    };

    return (
      <rn.Animated.View
        className={className}
        style={mergedStyle}
        accessible={false}
        importantForAccessibility="no"
        pointerEvents="none"
        data-skeleton-role={role}
      />
    );
  }

  SkeletonBone.displayName = 'SkeletonBone';
  return SkeletonBone;
}
