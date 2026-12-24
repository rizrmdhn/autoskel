'use client';

import { useMemo, type ComponentType, type ReactNode } from 'react';
import { hasCardChrome, useSkeletonLoading } from '@rizrmdhn/autoskel-core';
import type { SkeletonBoneProps } from './bone.js';
import { containsKept, KeptContent } from './kept.js';
import { useNativeRuntime } from './runtimeContext.js';
import { createMeasuredComponents, type MeasuredComponents } from './transform.js';
import {
  extractLayoutStyle,
  resolveControlStyle,
  toNumber,
  UNLABELLED_PROPS,
  type NativeStyleAdapter,
  type RNPrimitives,
  type RNStyle,
  type ShimmerRenderer,
  type SkeletonMetaProps,
} from './types.js';
import { parseUniwindClassHints } from './uniwind.js';

export interface SkelPrimitiveExtraProps extends SkeletonMetaProps {
  children?: ReactNode;
  /** Optional hook-safe adapter override (prefer passing `styleAdapter` on `<AutoSkeleton>`) */
  styleAdapter?: NativeStyleAdapter;
  /** Optional pure non-hook className resolver override */
  resolveClassName?: (className?: string) => RNStyle;
  renderShimmer?: ShimmerRenderer;
  [key: string]: unknown;
}

export function createSkelPrimitives(
  rn: RNPrimitives,
  SkeletonBone: ComponentType<SkeletonBoneProps>,
  measured?: MeasuredComponents,
) {
  const { MeasuredTextBone, MeasuredControlBone } =
    measured ?? createMeasuredComponents(rn, SkeletonBone);

  function resolvePureMerged(
    className: string | undefined,
    style: SkelPrimitiveExtraProps['style'],
    resolver?: (cls?: string) => RNStyle,
  ): RNStyle {
    const classStyle = resolver ? resolver(className) : parseUniwindClassHints(className);
    const flat = rn.StyleSheet.flatten(style);
    return { ...classStyle, ...flat };
  }

  function SkelViewLoading({
    skeletonRole,
    skeletonLines: _l,
    styleAdapter,
    resolveClassName,
    renderShimmer,
    className,
    style,
    children,
    ...rest
  }: SkelPrimitiveExtraProps) {
    const runtime = useNativeRuntime();
    const layoutStyle = useMemo(
      () => extractLayoutStyle(rn.StyleSheet.flatten(style)),
      [style],
    );
    const effectiveRenderShimmer = renderShimmer ?? runtime.renderShimmer;
    const StyleResolver = styleAdapter?.StyleResolver ?? runtime.StyleResolver;
    const pureResolver = resolveClassName ?? runtime.resolveClassName;

    const renderContent = (classStyle: RNStyle) => {
      const flat = rn.StyleSheet.flatten(style);
      const resolved: RNStyle = { ...classStyle, ...flat };

      if (skeletonRole === 'block' || skeletonRole === 'circle' || children === undefined) {
        return (
          <SkeletonBone
            role={skeletonRole === 'circle' ? 'circle' : 'block'}
            className={className}
            style={layoutStyle}
            borderRadius={
              skeletonRole === 'circle' ? 9999 : toNumber(resolved.borderRadius, 8)
            }
            renderShimmer={effectiveRenderShimmer}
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
          {...UNLABELLED_PROPS}
          className={className}
          style={style}
          pointerEvents={containsKept(children) ? 'box-none' : 'none'}
          data-skeleton-role={isCard ? 'card' : undefined}
        >
          {children}
        </rn.View>
      );
    };

    if (StyleResolver && !resolveClassName) {
      return <StyleResolver className={className}>{renderContent}</StyleResolver>;
    }

    return renderContent(
      pureResolver ? pureResolver(className) : parseUniwindClassHints(className),
    );
  }

  function SkelView(props: SkelPrimitiveExtraProps) {
    const loading = useSkeletonLoading() && props.skeletonRole !== 'keep';
    if (!loading) {
      const {
        skeletonRole,
        skeletonLines: _l,
        styleAdapter: _sa,
        resolveClassName: _rc,
        renderShimmer: _rs,
        className,
        style,
        children,
        ...rest
      } = props;
      return (
        <rn.View {...rest} className={className} style={style}>
          {skeletonRole === 'keep' ? <KeptContent>{children}</KeptContent> : children}
        </rn.View>
      );
    }

    if (props.skeletonRole === 'ignore') return null;
    return <SkelViewLoading {...props} />;
  }

  function SkelTextLoading({
    skeletonRole: _r,
    skeletonLines,
    styleAdapter,
    resolveClassName,
    renderShimmer,
    className,
    style,
    children,
    ...rest
  }: SkelPrimitiveExtraProps) {
    const runtime = useNativeRuntime();
    const effectiveRenderShimmer = renderShimmer ?? runtime.renderShimmer;
    const StyleResolver = styleAdapter?.StyleResolver ?? runtime.StyleResolver;
    const pureResolver = resolveClassName ?? runtime.resolveClassName;

    const renderText = (classStyle: RNStyle) => {
      const flat = rn.StyleSheet.flatten(style);
      return (
        <MeasuredTextBone
          className={className}
          style={style}
          resolvedStyle={{ ...classStyle, ...flat }}
          skeletonLines={skeletonLines}
          originalProps={{ ...rest, children }}
          renderShimmer={effectiveRenderShimmer}
        />
      );
    };

    if (StyleResolver && !resolveClassName) {
      return <StyleResolver className={className}>{renderText}</StyleResolver>;
    }

    return renderText(resolvePureMerged(className, undefined, pureResolver));
  }

  function SkelText(props: SkelPrimitiveExtraProps) {
    const loading = useSkeletonLoading() && props.skeletonRole !== 'keep';
    if (!loading) {
      const {
        skeletonRole,
        skeletonLines: _l,
        styleAdapter: _sa,
        resolveClassName: _rc,
        renderShimmer: _rs,
        className,
        style,
        children,
        ...rest
      } = props;
      return (
        <rn.Text {...rest} className={className} style={style}>
          {skeletonRole === 'keep' ? <KeptContent>{children}</KeptContent> : children}
        </rn.Text>
      );
    }

    if (props.skeletonRole === 'ignore') return null;
    return <SkelTextLoading {...props} />;
  }

  function SkelImageLoading({
    skeletonRole,
    skeletonLines: _l,
    styleAdapter,
    resolveClassName,
    renderShimmer,
    className,
    style,
  }: SkelPrimitiveExtraProps) {
    const runtime = useNativeRuntime();
    const layoutStyle = useMemo(
      () => extractLayoutStyle(rn.StyleSheet.flatten(style)),
      [style],
    );
    const effectiveRenderShimmer = renderShimmer ?? runtime.renderShimmer;
    const StyleResolver = styleAdapter?.StyleResolver ?? runtime.StyleResolver;
    const pureResolver = resolveClassName ?? runtime.resolveClassName;

    const renderImage = (classStyle: RNStyle) => {
      const flat = rn.StyleSheet.flatten(style);
      const resolved: RNStyle = { ...classStyle, ...flat };
      return (
        <SkeletonBone
          role={skeletonRole === 'circle' ? 'circle' : 'media'}
          className={className}
          style={layoutStyle}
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
          renderShimmer={effectiveRenderShimmer}
        />
      );
    };

    if (StyleResolver && !resolveClassName) {
      return <StyleResolver className={className}>{renderImage}</StyleResolver>;
    }

    return renderImage(
      pureResolver ? pureResolver(className) : parseUniwindClassHints(className),
    );
  }

  function SkelImage(props: SkelPrimitiveExtraProps) {
    const loading = useSkeletonLoading() && props.skeletonRole !== 'keep';
    if (!loading) {
      const {
        skeletonRole: _r,
        skeletonLines: _l,
        styleAdapter: _sa,
        resolveClassName: _rc,
        renderShimmer: _rs,
        className,
        style,
        ...rest
      } = props;
      return <rn.Image {...rest} className={className} style={style} />;
    }

    if (props.skeletonRole === 'ignore') return null;
    return <SkelImageLoading {...props} />;
  }

  function SkelPressableLoading({
    skeletonRole: _r,
    skeletonLines: _l,
    styleAdapter,
    resolveClassName,
    renderShimmer,
    className,
    style: styleProp,
    children,
    ...rest
  }: SkelPrimitiveExtraProps) {
    const style = resolveControlStyle(styleProp);
    const PressableComp = rn.Pressable ?? rn.TouchableOpacity ?? rn.View;
    const runtime = useNativeRuntime();
    const effectiveRenderShimmer = renderShimmer ?? runtime.renderShimmer;
    const StyleResolver = styleAdapter?.StyleResolver ?? runtime.StyleResolver;
    const pureResolver = resolveClassName ?? runtime.resolveClassName;

    const renderPressable = (classStyle: RNStyle) => {
      const flat = rn.StyleSheet.flatten(style);
      return (
        <MeasuredControlBone
          ControlComponent={PressableComp}
          className={className}
          style={style}
          resolvedStyle={{ ...classStyle, ...flat }}
          originalProps={{ ...rest, children }}
          renderShimmer={effectiveRenderShimmer}
        />
      );
    };

    if (StyleResolver && !resolveClassName) {
      return <StyleResolver className={className}>{renderPressable}</StyleResolver>;
    }

    return renderPressable(resolvePureMerged(className, undefined, pureResolver));
  }

  function SkelPressable(props: SkelPrimitiveExtraProps) {
    const PressableComp = rn.Pressable ?? rn.TouchableOpacity ?? rn.View;
    const loading = useSkeletonLoading() && props.skeletonRole !== 'keep';
    if (!loading) {
      const {
        skeletonRole,
        skeletonLines: _l,
        styleAdapter: _sa,
        resolveClassName: _rc,
        renderShimmer: _rs,
        className,
        style,
        children,
        ...rest
      } = props;
      return (
        <PressableComp {...rest} className={className} style={style}>
          {skeletonRole === 'keep' ? <KeptContent>{children}</KeptContent> : children}
        </PressableComp>
      );
    }

    if (props.skeletonRole === 'ignore') return null;
    return <SkelPressableLoading {...props} />;
  }

  SkelViewLoading.displayName = 'Skel.ViewLoading';
  SkelTextLoading.displayName = 'Skel.TextLoading';
  SkelImageLoading.displayName = 'Skel.ImageLoading';
  SkelPressableLoading.displayName = 'Skel.PressableLoading';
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
