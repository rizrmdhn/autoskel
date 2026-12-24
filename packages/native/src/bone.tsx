'use client';

import { useEffect, useMemo, useRef, useState, type Ref } from 'react';
import { useSkeleton, type SkeletonBoneRole } from '@rizrmdhn/autoskel-core';
import type { MeasurableNode } from './fade.js';
import { IdleContent } from './kept.js';
import { createReduceMotionHook } from './reduceMotion.js';
import { useNativeRuntime } from './runtimeContext.js';
import type {
  BoneComponent,
  RNAnimatedValue,
  RNPrimitives,
  RNStyle,
  RNStyleProp,
  ShimmerRenderer,
} from './types.js';

export interface SkeletonBoneProps {
  role?: SkeletonBoneRole;
  width?: number | string;
  height?: number | string;
  borderRadius?: number;
  className?: string;
  style?: RNStyleProp;
  renderShimmer?: ShimmerRenderer;
}

interface BoneSurfaceProps {
  nodeRef?: Ref<MeasurableNode>;
  role: SkeletonBoneRole;
  width?: number | string;
  height?: number | string;
  borderRadius: number;
  baseColor: string;
  opacity: number | RNAnimatedValue;
  boneComponent?: BoneComponent;
  className?: string;
  style?: RNStyleProp;
}

const MARKER_STYLE: RNStyle = { position: 'absolute', width: 0, height: 0 };

export function createSkeletonBone(rn: RNPrimitives) {
  const useReduceMotion = createReduceMotionHook(rn);

  function BoneSurface({
    nodeRef,
    role,
    width,
    height,
    borderRadius,
    baseColor,
    opacity,
    boneComponent: Bone,
    className,
    style,
  }: BoneSurfaceProps) {
    const mergedStyle = useMemo<RNStyle>(() => {
      const flat = rn.StyleSheet.flatten(style);
      return {
        ...flat,
        backgroundColor: baseColor,
        borderRadius,
        overflow: 'hidden',
        ...(width !== undefined ? { width } : null),
        ...(height !== undefined ? { height } : null),
        opacity,
      };
    }, [style, baseColor, borderRadius, width, height, opacity]);

    return (
      <rn.Animated.View
        ref={nodeRef}
        className={className}
        style={mergedStyle}
        accessible={false}
        aria-hidden={true}
        pointerEvents="none"
        data-skeleton-role={role}
      >
        {Bone && (
          <IdleContent>
            <Bone />
          </IdleContent>
        )}
      </rn.Animated.View>
    );
  }

  BoneSurface.displayName = 'BoneSurface';

  function StandaloneAnimatedBone({
    nodeRef,
    role,
    width,
    height,
    borderRadius,
    baseColor,
    animationDurationMs,
    className,
    style,
  }: Omit<BoneSurfaceProps, 'opacity'> & { animationDurationMs: number }) {
    const [localOpacity] = useState(() => new rn.Animated.Value(1));

    useEffect(() => {
      const halfDuration = Math.round(animationDurationMs / 2);
      const loop = rn.Animated.loop(
        rn.Animated.sequence([
          rn.Animated.timing(localOpacity, {
            toValue: 0.45,
            duration: halfDuration,
            useNativeDriver: true,
          }),
          rn.Animated.timing(localOpacity, {
            toValue: 1,
            duration: halfDuration,
            useNativeDriver: true,
          }),
        ]),
      );
      loop.start();
      return () => {
        loop.stop();
        rn.Animated.timing(localOpacity, {
          toValue: 1,
          duration: 0,
          useNativeDriver: true,
        }).start();
      };
    }, [localOpacity, animationDurationMs]);

    return (
      <BoneSurface
        nodeRef={nodeRef}
        role={role}
        width={width}
        height={height}
        borderRadius={borderRadius}
        baseColor={baseColor}
        opacity={localOpacity}
        className={className}
        style={style}
      />
    );
  }

  StandaloneAnimatedBone.displayName = 'StandaloneAnimatedBone';

  function SkeletonBone({
    role = 'block',
    width,
    height,
    borderRadius,
    className,
    style,
    renderShimmer,
  }: SkeletonBoneProps) {
    const { loading, animation: requestedAnimation, theme } = useSkeleton();
    const reduceMotion = useReduceMotion();
    const animation = reduceMotion ? 'none' : requestedAnimation;
    const runtime = useNativeRuntime();
    const { onDraw, fadingBones } = runtime;
    const nodeRef = useRef<MeasurableNode>(null);
    useEffect(() => onDraw?.(), [onDraw]);

    const resolvedRadius =
      borderRadius !== undefined
        ? borderRadius
        : role === 'circle'
          ? 9999
          : theme.borderRadius;

    const effectiveRenderShimmer = renderShimmer ?? runtime.renderShimmer;
    const isWaiting = Boolean(runtime.waiting) && loading;
    useEffect(() => {
      const node = nodeRef.current;
      if (!fadingBones || !loading || isWaiting || !node) return;
      fadingBones.set(node, {
        role,
        borderRadius: resolvedRadius,
        renderShimmer: effectiveRenderShimmer,
        isMarker: effectiveRenderShimmer !== undefined,
      });
      return () => {
        fadingBones.delete(node);
      };
    }, [fadingBones, loading, isWaiting, role, resolvedRadius, effectiveRenderShimmer]);

    if (isWaiting) {
      return (
        <BoneSurface
          nodeRef={nodeRef}
          role={role}
          width={width}
          height={height}
          borderRadius={resolvedRadius}
          baseColor="transparent"
          opacity={0}
          className={className}
          style={style}
        />
      );
    }

    if (effectiveRenderShimmer) {
      return (
        <IdleContent>
          {fadingBones && loading && <rn.View ref={nodeRef} style={MARKER_STYLE} />}
          {effectiveRenderShimmer({
            role,
            width,
            height,
            borderRadius: resolvedRadius,
            theme,
            animation,
            className,
            style,
          })}
        </IdleContent>
      );
    }

    if (runtime.boneComponent) {
      return (
        <BoneSurface
          nodeRef={nodeRef}
          role={role}
          width={width}
          height={height}
          borderRadius={resolvedRadius}
          baseColor="transparent"
          opacity={1}
          boneComponent={runtime.boneComponent}
          className={className}
          style={style}
        />
      );
    }

    if (animation === 'none') {
      return (
        <BoneSurface
          nodeRef={nodeRef}
          role={role}
          width={width}
          height={height}
          borderRadius={resolvedRadius}
          baseColor={theme.baseColor}
          opacity={1}
          className={className}
          style={style}
        />
      );
    }

    if (runtime.sharedOpacity !== null) {
      return (
        <BoneSurface
          nodeRef={nodeRef}
          role={role}
          width={width}
          height={height}
          borderRadius={resolvedRadius}
          baseColor={theme.baseColor}
          opacity={runtime.sharedOpacity}
          className={className}
          style={style}
        />
      );
    }

    return (
      <StandaloneAnimatedBone
        nodeRef={nodeRef}
        role={role}
        width={width}
        height={height}
        borderRadius={resolvedRadius}
        baseColor={theme.baseColor}
        animationDurationMs={theme.animationDurationMs}
        className={className}
        style={style}
      />
    );
  }

  SkeletonBone.displayName = 'SkeletonBone';
  return SkeletonBone;
}
