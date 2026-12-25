'use client';

import { useContext, useEffect, useMemo, useRef, type ReactNode, type Ref } from 'react';
import { useSkeleton, type SkeletonBoneRole, type SkeletonTheme } from '@rizrmdhn/autoskel-core';
import type { MeasurableNode } from './fade.js';
import { IdleContent } from './kept.js';
import { createPulseHook } from './pulse.js';
import { createReduceMotionHook } from './reduceMotion.js';
import { useNativeRuntime } from './runtimeContext.js';
import { createShimmer } from './shimmer.js';
import { SurfaceContext, useBoneTheme } from './surface.js';
import type {
  RNAnimatedValue,
  RNLayoutEvent,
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
  onLayout?: (event: RNLayoutEvent) => void;
  className?: string;
  style?: RNStyleProp;
  children?: ReactNode;
}

type AnimatedBoneProps = Omit<BoneSurfaceProps, 'baseColor' | 'opacity' | 'children'> & {
  theme: SkeletonTheme;
};

const MARKER_STYLE: RNStyle = { position: 'absolute', width: 0, height: 0 };

export function createSkeletonBone(rn: RNPrimitives) {
  const useReduceMotion = createReduceMotionHook(rn);
  const usePulse = createPulseHook(rn);
  const { isSupported: canShimmer, useSweep, useBoneWidth, Highlight } = createShimmer(rn);

  function BoneSurface({
    nodeRef,
    role,
    width,
    height,
    borderRadius,
    baseColor,
    opacity,
    onLayout,
    className,
    style,
    children,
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
        onLayout={onLayout}
      >
        {children}
      </rn.Animated.View>
    );
  }

  BoneSurface.displayName = 'BoneSurface';

  function ShimmerBone({ progress, theme, ...surface }: AnimatedBoneProps & { progress: RNAnimatedValue }) {
    const { width, onLayout } = useBoneWidth(surface.width);
    return (
      <BoneSurface {...surface} baseColor={theme.baseColor} opacity={1} onLayout={onLayout}>
        {width > 0 && <Highlight progress={progress} width={width} theme={theme} />}
      </BoneSurface>
    );
  }

  ShimmerBone.displayName = 'ShimmerBone';

  // Outside `<AutoSkeleton>` there is no shared animation.
  function StandalonePulseBone({ theme, ...surface }: AnimatedBoneProps) {
    const opacity = usePulse(true, theme.animationDurationMs);
    return <BoneSurface {...surface} baseColor={theme.baseColor} opacity={opacity} />;
  }

  StandalonePulseBone.displayName = 'StandalonePulseBone';

  function StandaloneShimmerBone(props: AnimatedBoneProps) {
    return <ShimmerBone {...props} progress={useSweep(true, props.theme.animationDurationMs)} />;
  }

  StandaloneShimmerBone.displayName = 'StandaloneShimmerBone';

  function SkeletonBone({
    role = 'block',
    width,
    height,
    borderRadius,
    className,
    style,
    renderShimmer,
  }: SkeletonBoneProps) {
    const { loading, animation: requestedAnimation } = useSkeleton();
    const theme = useBoneTheme();
    const surfaceColor = useContext(SurfaceContext);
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
    const isShimmer = canShimmer && animation === 'shimmer';
    useEffect(() => {
      const node = nodeRef.current;
      if (!fadingBones || !loading || isWaiting || !node) return;
      fadingBones.set(node, {
        role,
        borderRadius: resolvedRadius,
        renderShimmer: effectiveRenderShimmer,
        surfaceColor,
        isMarker: effectiveRenderShimmer !== undefined,
      });
      return () => {
        fadingBones.delete(node);
      };
      // With `isShimmer`, because switching to or from it mounts another node.
    }, [
      fadingBones,
      loading,
      isWaiting,
      isShimmer,
      role,
      resolvedRadius,
      effectiveRenderShimmer,
      surfaceColor,
    ]);

    const surface = {
      nodeRef,
      role,
      width,
      height,
      borderRadius: resolvedRadius,
      className,
      style,
    };

    if (isWaiting) {
      return <BoneSurface {...surface} baseColor="transparent" opacity={0} />;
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

    const Bone = runtime.boneComponent;
    if (Bone) {
      return (
        <BoneSurface {...surface} baseColor="transparent" opacity={1}>
          <IdleContent>
            <Bone />
          </IdleContent>
        </BoneSurface>
      );
    }

    if (animation === 'none') {
      return <BoneSurface {...surface} baseColor={theme.baseColor} opacity={1} />;
    }

    const { sharedOpacity, sharedProgress } = runtime;
    if (isShimmer) {
      return sharedProgress ? (
        <ShimmerBone {...surface} theme={theme} progress={sharedProgress} />
      ) : (
        <StandaloneShimmerBone {...surface} theme={theme} />
      );
    }
    return sharedOpacity ? (
      <BoneSurface {...surface} baseColor={theme.baseColor} opacity={sharedOpacity} />
    ) : (
      <StandalonePulseBone {...surface} theme={theme} />
    );
  }

  SkeletonBone.displayName = 'SkeletonBone';
  return SkeletonBone;
}
