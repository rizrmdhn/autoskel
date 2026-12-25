'use client';

import {
  Children,
  cloneElement,
  Fragment,
  isValidElement,
  type ComponentType,
  type ReactElement,
  type ReactNode,
} from 'react';
import { parseSkeletonRole } from '@rizrmdhn/autoskel-core';
import type { SkeletonBoneProps } from './bone.js';
import { containsKept, KeptContent } from './kept.js';
import { createMeasuredComponents, type MeasuredComponents } from './measured.js';
import { createResolvedBones, hasCardStyle } from './resolved.js';
import { Surface } from './surface.js';
import { getComponentLabel, UNLABELLED_PROPS } from './elements.js';
import { resolveControlStyle } from './style.js';
import type { RNPrimitives, RNStyle, RNStyleProp, ShimmerRenderer } from './types.js';

export interface NativeTransformContext {
  /** Pure non-hook resolver override (optional; prefer `styleAdapter` on `<AutoSkeleton>`) */
  resolveClassName?: (className?: string) => RNStyle;
  renderShimmer?: ShimmerRenderer;
}

/**
 * - `media`: one bone with the size from `style`. The component is not mounted while loading.
 * - `block`, `circle`: one bone. The component is mounted invisibly to measure it.
 * - `text`: one bone for each line. The component is mounted invisibly to measure it.
 * - `card`: stays visible, and only what is inside turns into bones.
 */
export type WithSkeletonRole = 'media' | 'block' | 'circle' | 'text' | 'card';

export interface WithSkeletonOptions {
  /** Corner radius of the bone, when it comes from a theme and not from `style`. Not for `card`. */
  borderRadius?: number;
}

/** Components from other packages, added with `withSkeleton`. */
export type RegisteredComponents = Map<
  unknown,
  WithSkeletonOptions & { role: WithSkeletonRole; SkelComponent: ComponentType<Record<string, unknown>> }
>;

const VIEW_NAMES = new Set(['View', 'RCTView', 'SafeAreaView', 'ScrollView', 'RCTScrollView']);
const TEXT_NAMES = new Set(['Text', 'RCTText', 'AnimatedText']);
const IMAGE_NAMES = new Set(['Image', 'RCTImageView', 'FastImage', 'ExpoImage']);
const CONTROL_NAMES = new Set([
  'Pressable',
  'TouchableOpacity',
  'TouchableHighlight',
  'TouchableWithoutFeedback',
  'TextInput',
  'Button',
]);

export function createTreeTransformer(
  rn: RNPrimitives,
  SkeletonBone: ComponentType<SkeletonBoneProps>,
  measured: MeasuredComponents = createMeasuredComponents(rn, SkeletonBone),
  registered?: RegisteredComponents,
) {
  const { ResolvedStyle, ResolvedBone, ResolvedTextBone, ResolvedControlBone } =
    createResolvedBones(rn, SkeletonBone, measured);

  function ResolvedContainer({
    element,
    isCard,
    pointerEvents,
    resolveClassName,
    children,
  }: {
    element: ReactElement<Record<string, unknown>>;
    /** Leave out to find out from the styles. */
    isCard?: true;
    pointerEvents: 'none' | 'box-none';
    resolveClassName?: (className?: string) => RNStyle;
    children: ReactNode;
  }) {
    const { className, style, colors } = element.props;
    return (
      <ResolvedStyle
        className={typeof className === 'string' ? className : undefined}
        style={style as RNStyleProp}
        resolveClassName={resolveClassName}
      >
        {(resolved) => (
          <Surface style={resolved} gradient={colors}>
            {cloneElement(
              element,
              {
                ...UNLABELLED_PROPS,
                pointerEvents,
                ...((isCard || hasCardStyle(resolved)) && { 'data-skeleton-role': 'card' }),
              },
              children,
            )}
          </Surface>
        )}
      </ResolvedStyle>
    );
  }

  ResolvedContainer.displayName = 'ResolvedContainer';

  function classifyType(type: unknown): 'view' | 'text' | 'image' | 'control' | 'other' {
    if (type === rn.View || type === rn.ScrollView) return 'view';
    if (type === rn.Text) return 'text';
    if (type === rn.Image) return 'image';
    if (
      type === rn.Pressable ||
      type === rn.TouchableOpacity ||
      type === rn.TextInput
    ) {
      return 'control';
    }

    const label = getComponentLabel(type);
    if (VIEW_NAMES.has(label)) return 'view';
    if (TEXT_NAMES.has(label)) return 'text';
    if (IMAGE_NAMES.has(label)) return 'image';
    if (CONTROL_NAMES.has(label)) return 'control';
    return 'other';
  }

  function transformNativeTree(
    node: ReactNode,
    ctx: NativeTransformContext = {},
  ): ReactNode {
    if (node === null || node === undefined || typeof node === 'boolean') {
      return node;
    }

    if (Array.isArray(node)) {
      return node.map((child, idx) => {
        const transformed = transformNativeTree(child, ctx);
        return isValidElement(transformed)
          ? cloneElement(transformed, { key: transformed.key ?? idx })
          : transformed;
      });
    }

    if (!isValidElement(node)) {
      return node;
    }

    const element = node as ReactElement<Record<string, unknown>>;
    const key = element.key ?? undefined;

    // Unwrap Fragment children recursively (avoid `Children.map` so React 19 doesn't mark keys `validated: 2`)
    if (element.type === Fragment) {
      return (
        <Fragment key={key}>
          {transformNativeTree(element.props.children as ReactNode, ctx)}
        </Fragment>
      );
    }

    const props = element.props;
    const explicitRole = parseSkeletonRole(
      typeof props.skeletonRole === 'string'
        ? props.skeletonRole
        : typeof props['data-skeleton'] === 'string'
          ? (props['data-skeleton'] as string)
          : undefined,
    );

    if (explicitRole === 'ignore') {
      return null;
    }

    if (explicitRole === 'keep') {
      return (
        <KeptContent key={key}>
          {cloneElement(element, { skeletonRole: undefined, skeletonLines: undefined })}
        </KeptContent>
      );
    }

    const boneProps = {
      className: typeof props.className === 'string' ? props.className : undefined,
      style: props.style as RNStyleProp,
      resolveClassName: ctx.resolveClassName,
      renderShimmer: ctx.renderShimmer,
    };

    if (explicitRole === 'block' || explicitRole === 'circle') {
      return <ResolvedBone key={key} role={explicitRole} {...boneProps} />;
    }

    const known = registered?.get(element.type);
    if (known) {
      const { SkelComponent, role } = known;
      const children =
        role === 'card'
          ? transformNativeTree(props.children as ReactNode, ctx)
          : (props.children as ReactNode);
      return (
        <SkelComponent key={key} {...props}>
          {children}
        </SkelComponent>
      );
    }

    const kind = classifyType(element.type);
    const { skeletonRole: _role, skeletonLines, ...originalProps } = props;

    // 1. Image -> one bone
    if (kind === 'image' || explicitRole === 'media') {
      return <ResolvedBone key={key} role="media" isSized {...boneProps} />;
    }

    // 2. Text -> one bone for each line
    if (kind === 'text' || explicitRole === 'text') {
      return (
        <ResolvedTextBone
          key={key}
          {...boneProps}
          skeletonLines={typeof skeletonLines === 'number' ? skeletonLines : undefined}
          originalProps={originalProps}
        />
      );
    }

    // 3. Control -> one bone with the size of the control
    if (kind === 'control' || explicitRole === 'control') {
      return (
        <ResolvedControlBone
          key={key}
          {...boneProps}
          ControlComponent={element.type as ComponentType<Record<string, unknown>>}
          style={resolveControlStyle(props.style)}
          originalProps={originalProps}
        />
      );
    }

    // 4. View / ScrollView container
    if (kind === 'view' || explicitRole === 'card') {
      const children = props.children as ReactNode;
      if (Children.count(children) === 0) {
        return <ResolvedBone key={key} role="block" {...boneProps} />;
      }

      return (
        <ResolvedContainer
          key={key}
          element={element}
          isCard={explicitRole === 'card' || undefined}
          // Kept content has to stay touchable.
          pointerEvents={containsKept(children) ? 'box-none' : 'none'}
          resolveClassName={ctx.resolveClassName}
        >
          {transformNativeTree(children, ctx)}
        </ResolvedContainer>
      );
    }

    // 5. Custom React components (black box at React element level):
    // leave untouched so SkeletonContext & NativeRuntimeContext flow down to `Skel.*`.
    return element;
  }

  return {
    transformNativeTree,
    MeasuredTextBone: measured.MeasuredTextBone,
    MeasuredControlBone: measured.MeasuredControlBone,
  };
}
