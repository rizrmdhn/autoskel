'use client';

import { useMemo, type ComponentType, type ReactNode } from 'react';
import { hasCardChrome } from '@rizrmdhn/autoskel-core';
import type { SkeletonBoneProps } from './bone.js';
import type { MeasuredComponents, MeasuredControlProps, MeasuredTextProps } from './measured.js';
import { useNativeRuntime } from './runtimeContext.js';
import { extractLayoutStyle, toNumber } from './style.js';
import type {
  NativeStyleAdapter,
  RNPrimitives,
  RNStyle,
  RNStyleProp,
  ShimmerRenderer,
} from './types.js';
import { parseUniwindClassHints } from './uniwind.js';

interface StyleSource {
  /** Styles to use when `className` and `style` do not have them. */
  defaultStyle?: RNStyle;
  className?: string;
  style?: RNStyleProp;
  /** Used instead of the one on `<AutoSkeleton>`. */
  styleAdapter?: NativeStyleAdapter;
  /** Used instead of any adapter. */
  resolveClassName?: (className?: string) => RNStyle;
}

interface ResolvedBoneProps extends StyleSource {
  renderShimmer?: ShimmerRenderer;
}

/** Whether a visible background, border or shadow makes a container look like a card. */
export function hasCardStyle(style: RNStyle): boolean {
  const { backgroundColor, borderColor } = style;
  return hasCardChrome({
    backgroundColor: typeof backgroundColor === 'string' ? backgroundColor : undefined,
    borderWidth: toNumber(style.borderWidth, 0),
    borderColor: typeof borderColor === 'string' ? borderColor : undefined,
    hasShadow: toNumber(style.elevation, 0) > 0 || toNumber(style.shadowOpacity, 0) > 0,
  });
}

function toSize(value: unknown): number | string | undefined {
  return typeof value === 'number' || typeof value === 'string' ? value : undefined;
}

/** Bones that need the styles of a `className`. For both `Skel.*` and transformed elements. */
export function createResolvedBones(
  rn: RNPrimitives,
  SkeletonBone: ComponentType<SkeletonBoneProps>,
  { MeasuredTextBone, MeasuredControlBone }: MeasuredComponents,
) {
  /** Gives `children` the styles of `className`, with `style` on top. */
  function ResolvedStyle({
    defaultStyle,
    className,
    style,
    styleAdapter,
    resolveClassName,
    children,
  }: StyleSource & { children: (resolved: RNStyle) => ReactNode }) {
    const runtime = useNativeRuntime();
    const StyleResolver = styleAdapter?.StyleResolver ?? runtime.StyleResolver;
    const render = (classStyle: RNStyle) =>
      children({ ...defaultStyle, ...classStyle, ...rn.StyleSheet.flatten(style) });

    if (StyleResolver && !resolveClassName) {
      return <StyleResolver className={className}>{render}</StyleResolver>;
    }
    const resolve = resolveClassName ?? runtime.resolveClassName ?? parseUniwindClassHints;
    return render(resolve(className));
  }

  /** Takes the place of an element, which is not mounted. */
  function ResolvedBone({
    role,
    isSized = false,
    renderShimmer,
    ...source
  }: ResolvedBoneProps & {
    role: 'block' | 'circle' | 'media';
    /** Also read `width` and `height` from the classes. */
    isSized?: boolean;
  }) {
    const { className, style } = source;
    const layoutStyle = useMemo(() => extractLayoutStyle(rn.StyleSheet.flatten(style)), [style]);
    return (
      <ResolvedStyle {...source}>
        {(resolved) => (
          <SkeletonBone
            role={role}
            className={className}
            style={layoutStyle}
            width={isSized ? toSize(resolved.width) : undefined}
            height={isSized ? toSize(resolved.height) : undefined}
            borderRadius={role === 'circle' ? 9999 : toNumber(resolved.borderRadius, 8)}
            renderShimmer={renderShimmer}
          />
        )}
      </ResolvedStyle>
    );
  }

  function ResolvedTextBone({
    TextComponent,
    skeletonLines,
    originalProps,
    renderShimmer,
    ...source
  }: ResolvedBoneProps &
    Pick<MeasuredTextProps, 'TextComponent' | 'skeletonLines' | 'originalProps'>) {
    return (
      <ResolvedStyle {...source}>
        {(resolved) => (
          <MeasuredTextBone
            TextComponent={TextComponent}
            className={source.className}
            style={source.style}
            resolvedStyle={resolved}
            skeletonLines={skeletonLines}
            originalProps={originalProps}
            renderShimmer={renderShimmer}
          />
        )}
      </ResolvedStyle>
    );
  }

  function ResolvedControlBone({
    ControlComponent,
    MeasuredBone = MeasuredControlBone,
    isCircle,
    originalProps,
    renderShimmer,
    ...source
  }: ResolvedBoneProps &
    Pick<MeasuredControlProps, 'ControlComponent' | 'isCircle' | 'originalProps'> & {
      MeasuredBone?: ComponentType<MeasuredControlProps>;
    }) {
    return (
      <ResolvedStyle {...source}>
        {(resolved) => (
          <MeasuredBone
            ControlComponent={ControlComponent}
            className={source.className}
            style={source.style}
            resolvedStyle={resolved}
            isCircle={isCircle}
            originalProps={originalProps}
            renderShimmer={renderShimmer}
          />
        )}
      </ResolvedStyle>
    );
  }

  ResolvedStyle.displayName = 'ResolvedStyle';
  ResolvedBone.displayName = 'ResolvedBone';
  ResolvedTextBone.displayName = 'ResolvedTextBone';
  ResolvedControlBone.displayName = 'ResolvedControlBone';

  return { ResolvedStyle, ResolvedBone, ResolvedTextBone, ResolvedControlBone };
}
