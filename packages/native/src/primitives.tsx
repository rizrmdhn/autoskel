'use client';

import {
  useMemo,
  type ComponentPropsWithRef,
  type ComponentType,
  type ElementType,
  type ReactNode,
} from 'react';
import { hasCardChrome, useSkeletonLoading, type SkeletonRole } from '@rizrmdhn/autoskel-core';
import type { SkeletonBoneProps } from './bone.js';
import { containsKept, KeptContent } from './kept.js';
import { useNativeRuntime } from './runtimeContext.js';
import {
  createMeasuredComponents,
  type MeasuredComponents,
  type MeasuredControlProps,
  type RegisteredComponents,
  type WithSkeletonRole,
} from './transform.js';
import {
  extractLayoutStyle,
  getComponentLabel,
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

export interface WithSkeletonProps {
  /** Overrides the role for this one. `keep` stays visible while loading. */
  skeletonRole?: SkeletonRole;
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
  const { MeasuredTextBone, MeasuredControlBone, MeasuredBlockBone } =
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

  function SkelMediaLoading({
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

  function createSkelMedia(name: string, MediaComponent: ComponentType<Record<string, unknown>>) {
    function SkelMedia(props: SkelPrimitiveExtraProps) {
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
        return <MediaComponent {...rest} className={className} style={style} />;
      }

      if (props.skeletonRole === 'ignore') return null;
      return <SkelMediaLoading {...props} />;
    }

    SkelMedia.displayName = `Skel.${name}`;
    return SkelMedia;
  }

  function createSkelControl(
    name: string,
    ControlComponent: ComponentType<Record<string, unknown>> = rn.View,
    MeasuredBone: ComponentType<MeasuredControlProps> = MeasuredControlBone,
  ) {
    function SkelControlLoading({
      skeletonRole,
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
          <MeasuredBone
            ControlComponent={ControlComponent}
            className={className}
            style={style}
            resolvedStyle={{ ...classStyle, ...flat }}
            isCircle={skeletonRole === 'circle'}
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
  SkelMediaLoading.displayName = 'Skel.MediaLoading';
  SkelText.displayName = 'Skel.Text';

  const Skel = {
    View: createSkelView(true),
    Text: SkelText,
    Image: createSkelMedia('Image', rn.Image),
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

  function createSkelCard(name: string, CardComponent: ComponentType<Record<string, unknown>>) {
    function SkelCard({ skeletonRole, ...props }: SkelPrimitiveExtraProps) {
      const loading = useIsBone(skeletonRole);
      if (!loading) {
        return (
          <CardComponent {...props}>
            {skeletonRole === 'keep' ? <KeptContent>{props.children}</KeptContent> : props.children}
          </CardComponent>
        );
      }
      if (skeletonRole === 'ignore') return null;
      return (
        <CardComponent
          {...props}
          {...UNLABELLED_PROPS}
          pointerEvents={containsKept(props.children) ? 'box-none' : 'none'}
          data-skeleton-role="card"
        />
      );
    }

    SkelCard.displayName = `Skel.${name}`;
    return SkelCard;
  }

  const registered: RegisteredComponents = new Map();

  /**
   * A `Skel` version of a component from another package. Plain ones then also work where
   * React Native's own do: written directly inside `<AutoSkeleton>`, or with the Babel plugin.
   */
  function withSkeleton<T extends ElementType>(
    Component: T,
    role: WithSkeletonRole = 'block',
  ): (props: ComponentPropsWithRef<T> & WithSkeletonProps) => ReactNode {
    const known = registered.get(Component);
    let SkelComponent = known?.role === role ? known.SkelComponent : undefined;
    if (!SkelComponent) {
      const Plain = Component as ComponentType<Record<string, unknown>>;
      const name = getComponentLabel(Component) || 'Component';
      if (role === 'media') SkelComponent = createSkelMedia(name, Plain);
      else if (role === 'card') SkelComponent = createSkelCard(name, Plain);
      else SkelComponent = createSkelBlock(name, Plain, role);
      registered.set(Component, { role, SkelComponent });
      replacements.set(Component, SkelComponent);
    }
    return SkelComponent as (props: ComponentPropsWithRef<T> & WithSkeletonProps) => ReactNode;
  }

  function createSkelBlock(
    name: string,
    BlockComponent: ComponentType<Record<string, unknown>>,
    role: 'block' | 'circle',
  ) {
    const SkelBlock = createSkelControl(name, BlockComponent, MeasuredBlockBone);
    if (role === 'block') return SkelBlock;

    function SkelCircle({ skeletonRole = 'circle', ...props }: SkelPrimitiveExtraProps) {
      return <SkelBlock {...props} skeletonRole={skeletonRole} />;
    }

    SkelCircle.displayName = `Skel.${name}`;
    return SkelCircle;
  }

  return { Skel, replacements, registered, withSkeleton };
}
