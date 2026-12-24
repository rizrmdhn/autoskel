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
  return createSkelBindings(rn, SkeletonBone, measured).Skel;
}

export function createSkelBindings(
  rn: RNPrimitives,
  SkeletonBone: ComponentType<SkeletonBoneProps>,
  measured?: MeasuredComponents,
) {
  const { MeasuredTextBone, MeasuredControlBone } =
    measured ?? createMeasuredComponents(rn, SkeletonBone);

  function useIsBone(skeletonRole: string | undefined): boolean {
    const loading = useSkeletonLoading();
    const { isMeasuring } = useNativeRuntime();
    return loading && !isMeasuring && skeletonRole !== 'keep';
  }

  function resolvePureMerged(
    className: string | undefined,
    style: SkelPrimitiveExtraProps['style'],
    resolver?: (cls?: string) => RNStyle,
  ): RNStyle {
    const classStyle = resolver ? resolver(className) : parseUniwindClassHints(className);
    const flat = rn.StyleSheet.flatten(style);
    return { ...classStyle, ...flat };
  }

  /** `drawsSpacers`: whether an empty view without a visible background or border gets a bone. */
  function createSkelView(drawsSpacers: boolean) {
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
        const isEmptyBone = children === undefined && (drawsSpacers || isCard);

        if (skeletonRole === 'block' || skeletonRole === 'circle' || isEmptyBone) {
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
      const loading = useIsBone(props.skeletonRole);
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

    SkelViewLoading.displayName = 'Skel.ViewLoading';
    SkelView.displayName = 'Skel.View';
    return SkelView;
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
    const loading = useIsBone(props.skeletonRole);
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
    const loading = useIsBone(props.skeletonRole);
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

  function createSkelControl(
    name: string,
    ControlComponent: ComponentType<Record<string, unknown>> = rn.View,
  ) {
    function SkelControlLoading({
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
      const runtime = useNativeRuntime();
      const effectiveRenderShimmer = renderShimmer ?? runtime.renderShimmer;
      const StyleResolver = styleAdapter?.StyleResolver ?? runtime.StyleResolver;
      const pureResolver = resolveClassName ?? runtime.resolveClassName;

      const renderControl = (classStyle: RNStyle) => {
        const flat = rn.StyleSheet.flatten(style);
        return (
          <MeasuredControlBone
            ControlComponent={ControlComponent}
            className={className}
            style={style}
            resolvedStyle={{ ...classStyle, ...flat }}
            originalProps={{ ...rest, children }}
            renderShimmer={effectiveRenderShimmer}
          />
        );
      };

      if (StyleResolver && !resolveClassName) {
        return <StyleResolver className={className}>{renderControl}</StyleResolver>;
      }

      return renderControl(resolvePureMerged(className, undefined, pureResolver));
    }

    function SkelControl(props: SkelPrimitiveExtraProps) {
      const loading = useIsBone(props.skeletonRole);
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
          <ControlComponent {...rest} className={className} style={style}>
            {skeletonRole === 'keep' ? <KeptContent>{children}</KeptContent> : children}
          </ControlComponent>
        );
      }

      if (props.skeletonRole === 'ignore') return null;
      return <SkelControlLoading {...props} />;
    }

    SkelControlLoading.displayName = `Skel.${name}Loading`;
    SkelControl.displayName = `Skel.${name}`;
    return SkelControl;
  }

  SkelTextLoading.displayName = 'Skel.TextLoading';
  SkelImageLoading.displayName = 'Skel.ImageLoading';
  SkelText.displayName = 'Skel.Text';
  SkelImage.displayName = 'Skel.Image';

  const Skel = {
    View: createSkelView(true),
    Text: SkelText,
    Image: SkelImage,
    Pressable: createSkelControl('Pressable', rn.Pressable ?? rn.TouchableOpacity),
    TouchableOpacity: createSkelControl('TouchableOpacity', rn.TouchableOpacity ?? rn.Pressable),
    TextInput: createSkelControl('TextInput', rn.TextInput),
  };

  /** What the JSX runtime renders in place of plain components. */
  const replacements = new Map<unknown, ComponentType<SkelPrimitiveExtraProps>>([
    [rn.View, createSkelView(false)],
    [rn.Text, Skel.Text],
    [rn.Image, Skel.Image],
    [rn.Pressable, Skel.Pressable],
    [rn.TouchableOpacity, Skel.TouchableOpacity],
    [rn.TextInput, Skel.TextInput],
  ]);
  replacements.delete(undefined);

  return { Skel, replacements };
}
