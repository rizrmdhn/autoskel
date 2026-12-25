'use client';

import type { ComponentPropsWithRef, ComponentType, ElementType, ReactNode } from 'react';
import { useSkeletonLoading, type SkeletonRole } from '@rizrmdhn/autoskel-core';
import type { SkeletonBoneProps } from './bone.js';
import { containsKept, KeptContent } from './kept.js';
import {
  createMeasuredComponents,
  type MeasuredComponents,
  type MeasuredControlProps,
} from './measured.js';
import { createResolvedBones, hasCardStyle } from './resolved.js';
import { useIsMeasuring } from './runtimeContext.js';
import { Surface } from './surface.js';
import type { RegisteredComponents, WithSkeletonOptions, WithSkeletonRole } from './transform.js';
import { getComponentLabel, UNLABELLED_PROPS } from './elements.js';
import { resolveControlStyle } from './style.js';
import type {
  NativeStyleAdapter,
  RNPrimitives,
  RNStyle,
  ShimmerRenderer,
  SkeletonMetaProps,
} from './types.js';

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

type AnyComponent = ComponentType<Record<string, unknown>>;

/** Separates the props of the real component from the ones for its bone. */
function splitProps({
  skeletonRole,
  skeletonLines,
  styleAdapter,
  resolveClassName,
  renderShimmer,
  ...plainProps
}: SkelPrimitiveExtraProps) {
  const { className, style } = plainProps;
  return {
    skeletonRole,
    skeletonLines,
    plainProps,
    boneProps: { className, style, styleAdapter, resolveClassName, renderShimmer },
  };
}

function useIsBone(skeletonRole: string | undefined): boolean {
  const loading = useSkeletonLoading();
  const isMeasuring = useIsMeasuring();
  return loading && !isMeasuring && skeletonRole !== 'keep';
}

/** `Pressable` also accepts a function of its press state as `children`. */
function keepChildren(children: unknown): ReactNode {
  if (typeof children !== 'function') return <KeptContent>{children as ReactNode}</KeptContent>;
  const renderKept = (...args: unknown[]) => <KeptContent>{children(...args)}</KeptContent>;
  return renderKept as unknown as ReactNode;
}

/** Renders `Plain`, or `Loading` in its place inside a loading `<AutoSkeleton>`. */
function createSkel(
  name: string,
  Plain: AnyComponent,
  Loading: ComponentType<SkelPrimitiveExtraProps>,
  hasContent = true,
) {
  function SkelComponent(props: SkelPrimitiveExtraProps) {
    const isBone = useIsBone(props.skeletonRole);
    if (!isBone) {
      const { skeletonRole, plainProps } = splitProps(props);
      if (skeletonRole !== 'keep' || !hasContent) return <Plain {...plainProps} />;
      return <Plain {...plainProps}>{keepChildren(plainProps.children)}</Plain>;
    }
    if (props.skeletonRole === 'ignore') return null;
    return <Loading {...props} />;
  }

  Loading.displayName = `Skel.${name}Loading`;
  SkelComponent.displayName = `Skel.${name}`;
  return SkelComponent;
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
  measured: MeasuredComponents = createMeasuredComponents(rn, SkeletonBone),
) {
  const { ResolvedStyle, ResolvedBone, ResolvedTextBone, ResolvedControlBone } =
    createResolvedBones(rn, SkeletonBone, measured);

  /** `drawsSpacers`: whether an empty view without a visible background or border gets a bone. */
  function createSkelView(drawsSpacers: boolean) {
    function SkelViewLoading(props: SkelPrimitiveExtraProps) {
      const { skeletonRole, plainProps, boneProps } = splitProps(props);
      const isEmpty = plainProps.children === undefined;
      const bone = (
        <ResolvedBone role={skeletonRole === 'circle' ? 'circle' : 'block'} {...boneProps} />
      );
      if (skeletonRole === 'block' || skeletonRole === 'circle' || (isEmpty && drawsSpacers)) {
        return bone;
      }

      return (
        <ResolvedStyle {...boneProps}>
          {(resolved) => {
            const isCard = skeletonRole === 'card' || hasCardStyle(resolved);
            if (isEmpty && isCard) return bone;
            return (
              <Surface style={resolved}>
                <rn.View
                  {...plainProps}
                  {...UNLABELLED_PROPS}
                  pointerEvents={containsKept(plainProps.children) ? 'box-none' : 'none'}
                  data-skeleton-role={isCard ? 'card' : undefined}
                />
              </Surface>
            );
          }}
        </ResolvedStyle>
      );
    }

    return createSkel('View', rn.View, SkelViewLoading);
  }

  function createSkelText(name: string, TextComponent?: AnyComponent) {
    function SkelTextLoading(props: SkelPrimitiveExtraProps) {
      const { skeletonLines, plainProps, boneProps } = splitProps(props);
      return (
        <ResolvedTextBone
          {...boneProps}
          TextComponent={TextComponent}
          skeletonLines={skeletonLines}
          originalProps={plainProps}
        />
      );
    }

    return createSkel(name, TextComponent ?? rn.Text, SkelTextLoading);
  }

  function createSkelMedia(name: string, MediaComponent: AnyComponent, defaultStyle?: RNStyle) {
    function SkelMediaLoading(props: SkelPrimitiveExtraProps) {
      const { skeletonRole, boneProps } = splitProps(props);
      return (
        <ResolvedBone
          role={skeletonRole === 'circle' ? 'circle' : 'media'}
          isSized
          defaultStyle={defaultStyle}
          {...boneProps}
        />
      );
    }

    return createSkel(name, MediaComponent, SkelMediaLoading, false);
  }

  function createSkelControl(
    name: string,
    ControlComponent: AnyComponent = rn.View,
    MeasuredBone?: ComponentType<MeasuredControlProps>,
    defaultStyle?: RNStyle,
  ) {
    function SkelControlLoading(props: SkelPrimitiveExtraProps) {
      const { skeletonRole, plainProps, boneProps } = splitProps(props);
      return (
        <ResolvedControlBone
          {...boneProps}
          defaultStyle={defaultStyle}
          ControlComponent={ControlComponent}
          MeasuredBone={MeasuredBone}
          style={resolveControlStyle(boneProps.style)}
          isCircle={skeletonRole === 'circle'}
          originalProps={plainProps}
        />
      );
    }

    return createSkel(name, ControlComponent, SkelControlLoading);
  }

  const Skel = {
    View: createSkelView(true),
    Text: createSkelText('Text'),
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

  function createSkelCard(name: string, CardComponent: AnyComponent) {
    function SkelCardLoading(props: SkelPrimitiveExtraProps) {
      const { plainProps, boneProps } = splitProps(props);
      return (
        <ResolvedStyle {...boneProps}>
          {(resolved) => (
            <Surface style={resolved} gradient={plainProps.colors}>
              <CardComponent
                {...plainProps}
                {...UNLABELLED_PROPS}
                pointerEvents={containsKept(plainProps.children) ? 'box-none' : 'none'}
                data-skeleton-role="card"
              />
            </Surface>
          )}
        </ResolvedStyle>
      );
    }

    return createSkel(name, CardComponent, SkelCardLoading);
  }

  const registered: RegisteredComponents = new Map();

  /**
   * A `Skel` version of a component from another package. Plain ones then also work where
   * React Native's own do: written directly inside `<AutoSkeleton>`, or with the Babel plugin.
   */
  function withSkeleton<T extends ElementType>(
    Component: T,
    role: WithSkeletonRole = 'block',
    { borderRadius }: WithSkeletonOptions = {},
  ): (props: ComponentPropsWithRef<T> & WithSkeletonProps) => ReactNode {
    const known = registered.get(Component);
    let SkelComponent =
      known?.role === role && known.borderRadius === borderRadius ? known.SkelComponent : undefined;
    if (!SkelComponent) {
      const Plain = Component as AnyComponent;
      const name = getComponentLabel(Component) || 'Component';
      const defaultStyle = borderRadius === undefined ? undefined : { borderRadius };
      if (role === 'media') SkelComponent = createSkelMedia(name, Plain, defaultStyle);
      else if (role === 'text') SkelComponent = createSkelText(name, Plain);
      else if (role === 'card') SkelComponent = createSkelCard(name, Plain);
      else SkelComponent = createSkelBlock(name, Plain, role, defaultStyle);
      registered.set(Component, { role, borderRadius, SkelComponent });
      replacements.set(Component, SkelComponent);
    }
    return SkelComponent as (props: ComponentPropsWithRef<T> & WithSkeletonProps) => ReactNode;
  }

  function createSkelBlock(
    name: string,
    BlockComponent: AnyComponent,
    role: 'block' | 'circle',
    defaultStyle?: RNStyle,
  ) {
    const SkelBlock = createSkelControl(
      name,
      BlockComponent,
      measured.MeasuredBlockBone,
      defaultStyle,
    );
    if (role === 'block') return SkelBlock;

    function SkelCircle({ skeletonRole = 'circle', ...props }: SkelPrimitiveExtraProps) {
      return <SkelBlock {...props} skeletonRole={skeletonRole} />;
    }

    SkelCircle.displayName = `Skel.${name}`;
    return SkelCircle;
  }

  return { Skel, replacements, registered, withSkeleton };
}
