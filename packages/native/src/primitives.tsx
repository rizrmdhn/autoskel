import type { ComponentType, ReactNode } from 'react';
import { hasCardChrome, useSkeleton } from '@autoskel/core';
import type { SkeletonBoneProps } from './bone.js';
import { createMeasuredComponents } from './transform.js';
import {
  extractLayoutStyle,
  toNumber,
  type RNPrimitives,
  type RNStyle,
  type ShimmerRenderer,
  type SkeletonMetaProps,
} from './types.js';
import { parseUniwindClassHints } from './uniwind.js';

export interface SkelPrimitiveExtraProps extends SkeletonMetaProps {
  children?: ReactNode;
  resolveClassName?: (className?: string) => RNStyle;
  renderShimmer?: ShimmerRenderer;
  [key: string]: unknown;
}

export function createSkelPrimitives(
  rn: RNPrimitives,
  SkeletonBone: ComponentType<SkeletonBoneProps>,
) {
  const { MeasuredTextBone, MeasuredControlBone } = createMeasuredComponents(
    rn,
    SkeletonBone,
  );

  function resolveMerged(
    className: string | undefined,
    style: SkelPrimitiveExtraProps['style'],
    resolver?: (cls?: string) => RNStyle,
  ): RNStyle {
    const classStyle = resolver ? resolver(className) : parseUniwindClassHints(className);
    const flat = rn.StyleSheet.flatten(style);
    return { ...classStyle, ...flat };
  }

  function SkelView({
    skeletonRole,
    skeletonLines: _l,
    resolveClassName,
    renderShimmer,
    className,
    style,
    children,
    ...rest
  }: SkelPrimitiveExtraProps) {
    const { loading } = useSkeleton();
    if (!loading) {
      return (
        <rn.View {...rest} className={className} style={style}>
          {children}
        </rn.View>
      );
    }

    if (skeletonRole === 'ignore') return null;

    const resolved = resolveMerged(className, style, resolveClassName);
    if (skeletonRole === 'block' || skeletonRole === 'circle' || children === undefined) {
      const flat = rn.StyleSheet.flatten(style);
      return (
        <SkeletonBone
          role={skeletonRole === 'circle' ? 'circle' : 'block'}
          className={className}
          style={extractLayoutStyle(flat)}
          borderRadius={
            skeletonRole === 'circle' ? 9999 : toNumber(resolved.borderRadius, 8)
          }
          renderShimmer={renderShimmer}
        />
      );
    }

    const isCard =
      skeletonRole === 'card' ||
      hasCardChrome({
        backgroundColor:
          typeof resolved.backgroundColor === 'string'
            ? resolved.backgroundColor
            : undefined,
        borderWidth: toNumber(resolved.borderWidth, 0),
        borderColor:
          typeof resolved.borderColor === 'string' ? resolved.borderColor : undefined,
        hasShadow:
          toNumber(resolved.elevation, 0) > 0 ||
          toNumber(resolved.shadowOpacity, 0) > 0,
      });

    return (
      <rn.View
        {...rest}
        className={className}
        style={style}
        pointerEvents="none"
        data-skeleton-role={isCard ? 'card' : undefined}
      >
        {children}
      </rn.View>
    );
  }

  function SkelText({
    skeletonRole,
    skeletonLines,
    resolveClassName,
    renderShimmer,
    className,
    style,
    children,
    ...rest
  }: SkelPrimitiveExtraProps) {
    const { loading } = useSkeleton();
    if (!loading) {
      return (
        <rn.Text {...rest} className={className} style={style}>
          {children}
        </rn.Text>
      );
    }

    if (skeletonRole === 'ignore') return null;

    const resolved = resolveMerged(className, style, resolveClassName);
    return (
      <MeasuredTextBone
        className={className}
        style={style}
        resolvedStyle={resolved}
        skeletonLines={skeletonLines}
        originalProps={{ ...rest, children }}
        renderShimmer={renderShimmer}
      />
    );
  }

  function SkelImage({
    skeletonRole,
    skeletonLines: _l,
    resolveClassName,
    renderShimmer,
    className,
    style,
    ...rest
  }: SkelPrimitiveExtraProps) {
    const { loading } = useSkeleton();
    if (!loading) {
      return <rn.Image {...rest} className={className} style={style} />;
    }

    if (skeletonRole === 'ignore') return null;

    const resolved = resolveMerged(className, style, resolveClassName);
    const flat = rn.StyleSheet.flatten(style);
    return (
      <SkeletonBone
        role={skeletonRole === 'circle' ? 'circle' : 'media'}
        className={className}
        style={extractLayoutStyle(flat)}
        width={
          typeof resolved.width === 'number' || typeof resolved.width === 'string'
            ? resolved.width
            : undefined
        }
        height={
          typeof resolved.height === 'number' || typeof resolved.height === 'string'
            ? resolved.height
            : undefined
        }
        borderRadius={
          skeletonRole === 'circle' ? 9999 : toNumber(resolved.borderRadius, 8)
        }
        renderShimmer={renderShimmer}
      />
    );
  }

  function SkelPressable({
    skeletonRole,
    skeletonLines: _l,
    resolveClassName,
    renderShimmer,
    className,
    style,
    children,
    ...rest
  }: SkelPrimitiveExtraProps) {
    const PressableComp = rn.Pressable ?? rn.TouchableOpacity ?? rn.View;
    const { loading } = useSkeleton();
    if (!loading) {
      return (
        <PressableComp {...rest} className={className} style={style}>
          {children}
        </PressableComp>
      );
    }

    if (skeletonRole === 'ignore') return null;

    const resolved = resolveMerged(className, style, resolveClassName);
    return (
      <MeasuredControlBone
        ControlComponent={PressableComp}
        className={className}
        style={style}
        resolvedStyle={resolved}
        originalProps={{ ...rest, children }}
        renderShimmer={renderShimmer}
      />
    );
  }

  SkelView.displayName = 'Skel.View';
  SkelText.displayName = 'Skel.Text';
  SkelImage.displayName = 'Skel.Image';
  SkelPressable.displayName = 'Skel.Pressable';

  return {
    View: SkelView,
    Text: SkelText,
    Image: SkelImage,
    Pressable: SkelPressable,
  };
}
