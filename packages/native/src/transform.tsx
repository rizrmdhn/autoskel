'use client';

import {
  Children,
  cloneElement,
  Fragment,
  isValidElement,
  useCallback,
  useMemo,
  useState,
  type ComponentType,
  type ReactElement,
  type ReactNode,
} from 'react';
import {
  hasCardChrome,
  parseSkeletonRole,
  synthesizeTextLines,
  useSkeleton,
} from '@rizrmdhn/autoskel-core';
import type { SkeletonBoneProps } from './bone.js';
import { containsKept, KeptContent } from './kept.js';
import { NativeRuntimeProvider, useNativeRuntime } from './runtimeContext.js';
import {
  extractLayoutStyle,
  getComponentLabel,
  INNER_HIDDEN_STYLE,
  omitLayoutStyle,
  resolveControlStyle,
  toNumber,
  UNLABELLED_PROPS,
  type RNLayoutEvent,
  type RNPrimitives,
  type RNStyle,
  type RNStyleProp,
  type ShimmerRenderer,
} from './types.js';
import {
  extractLayoutClassNames,
  omitLayoutClassNames,
  parseUniwindClassHints,
} from './uniwind.js';

export interface NativeTransformContext {
  /** Pure non-hook resolver override (optional; prefer `styleAdapter` on `<AutoSkeleton>`) */
  resolveClassName?: (className?: string) => RNStyle;
  renderShimmer?: ShimmerRenderer;
}

export interface MeasuredComponents {
  MeasuredTextBone: ComponentType<MeasuredTextProps>;
  MeasuredControlBone: ComponentType<MeasuredControlProps>;
  MeasuredBlockBone: ComponentType<MeasuredControlProps>;
}

/**
 * - `media`: one bone with the size from `style`. The component is not mounted while loading.
 * - `block`, `circle`: one bone. The component is mounted invisibly to measure it.
 * - `card`: stays visible, and only what is inside turns into bones.
 */
export type WithSkeletonRole = 'media' | 'block' | 'circle' | 'card';

/** Components from other packages, added with `withSkeleton`. */
export type RegisteredComponents = Map<
  unknown,
  { role: WithSkeletonRole; SkelComponent: ComponentType<Record<string, unknown>> }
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

/** Keeps the keyboard closed while loading. */
const HIDDEN_INPUT_PROPS = { editable: false, autoFocus: false };

function hasVisibleShadow(style: RNStyle): boolean {
  const elevation = toNumber(style.elevation, 0);
  const shadowOpacity = toNumber(style.shadowOpacity, 0);
  return elevation > 0 || shadowOpacity > 0;
}

function getStyleChrome(style: RNStyle) {
  return {
    backgroundColor:
      typeof style.backgroundColor === 'string' ? style.backgroundColor : undefined,
    borderWidth: toNumber(style.borderWidth, 0),
    borderColor: typeof style.borderColor === 'string' ? style.borderColor : undefined,
    hasShadow: hasVisibleShadow(style),
  };
}

function hasTextContent(children: ReactNode): boolean {
  let found = false;
  Children.forEach(children, (child) => {
    if (typeof child === 'string' && child.trim().length > 0) found = true;
    if (typeof child === 'number') found = true;
  });
  return found;
}

export interface MeasuredTextProps {
  className?: string;
  style?: RNStyleProp;
  resolvedStyle: RNStyle;
  skeletonLines?: number;
  originalProps: Record<string, unknown>;
  renderShimmer?: ShimmerRenderer;
}

export interface MeasuredControlProps {
  ControlComponent: ComponentType<Record<string, unknown>>;
  className?: string;
  style?: RNStyleProp;
  resolvedStyle: RNStyle;
  originalProps: Record<string, unknown>;
  renderShimmer?: ShimmerRenderer;
  /** Only for `MeasuredBlockBone`. */
  isCircle?: boolean;
}

const FILL_STYLE: RNStyle = { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 };

/** Whether the style decides the size, instead of the component itself. */
function hasOwnSize(style: RNStyle): boolean {
  return (
    ['width', 'height', 'flex', 'flexGrow', 'aspectRatio'].some((key) => style[key] !== undefined) ||
    style.position === 'absolute'
  );
}

export function createMeasuredComponents(
  rn: RNPrimitives,
  SkeletonBone: ComponentType<SkeletonBoneProps>,
): MeasuredComponents {
  function MeasuredTextBone({
    className,
    style,
    resolvedStyle,
    skeletonLines,
    originalProps,
    renderShimmer,
  }: MeasuredTextProps) {
    const { defaultLines } = useSkeleton();
    const runtime = useNativeRuntime();
    const [layout, setLayout] = useState<{ width: number; height: number } | null>(null);

    const fontSize = toNumber(resolvedStyle.fontSize, 14);
    const lineHeight = toNumber(resolvedStyle.lineHeight, Math.round(fontSize * 1.4));
    const numberOfLines = toNumber(originalProps.numberOfLines, 0);
    const textPresent = hasTextContent(originalProps.children as ReactNode);

    const computedLines = (() => {
      if (skeletonLines && skeletonLines > 0) return skeletonLines;
      if (layout && layout.height > 0) {
        const estimated = Math.max(1, Math.round(layout.height / Math.max(lineHeight, 10)));
        return numberOfLines > 0 ? Math.min(estimated, numberOfLines) : estimated;
      }
      if (numberOfLines > 0) return numberOfLines;
      return textPresent ? 1 : defaultLines;
    })();

    const boxWidth =
      layout?.width && layout.width > 0
        ? layout.width
        : toNumber(resolvedStyle.width, textPresent ? 160 : 180);
    const boxHeight =
      layout?.height && layout.height > 0
        ? layout.height
        : computedLines * lineHeight;

    const lines = useMemo(
      () =>
        synthesizeTextLines(
          { x: 0, y: 0, width: boxWidth, height: boxHeight },
          computedLines,
          fontSize,
          'rn-text',
        ),
      [boxWidth, boxHeight, computedLines, fontSize],
    );

    const originalOnLayout =
      typeof originalProps.onLayout === 'function'
        ? (originalProps.onLayout as (e: RNLayoutEvent) => void)
        : undefined;

    const handleLayout = useCallback(
      (event: RNLayoutEvent) => {
        const next = event?.nativeEvent?.layout;
        if (next) {
          setLayout((prev) => {
            if (
              prev &&
              Math.abs(prev.width - next.width) < 0.5 &&
              Math.abs(prev.height - next.height) < 0.5
            ) {
              return prev;
            }
            return { width: next.width, height: next.height };
          });
        }
        originalOnLayout?.(event);
      },
      [originalOnLayout],
    );

    const containerLayout = useMemo(
      () => extractLayoutStyle(rn.StyleSheet.flatten(style)),
      [style],
    );
    const innerStyle = useMemo(
      () => omitLayoutStyle(rn.StyleSheet.flatten(style)),
      [style],
    );
    const wrapperClassName = useMemo(
      () => extractLayoutClassNames(className),
      [className],
    );
    const effectiveRenderShimmer = renderShimmer ?? runtime.renderShimmer;

    const measuringRuntime = useMemo(() => ({ ...runtime, isMeasuring: true }), [runtime]);

    return (
      <rn.View
        className={wrapperClassName}
        style={containerLayout}
        onLayout={handleLayout}
        pointerEvents="none"
        accessible={false}
        aria-hidden={true}
        data-skeleton-role="text-wrapper"
      >
        {/* Keep original Text mounted invisibly so Yoga + Uniwind compute exact wrapping */}
        <NativeRuntimeProvider value={measuringRuntime}>
          <rn.Text
            {...originalProps}
            className={omitLayoutClassNames(className)}
            style={[innerStyle, INNER_HIDDEN_STYLE]}
            accessible={false}
          />
        </NativeRuntimeProvider>
        <rn.View
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
          }}
          pointerEvents="none"
        >
          {lines.map((line) => (
            <SkeletonBone
              key={line.id}
              role="text"
              width={layout ? line.width : computedLines === 1 ? '75%' : line.width}
              height={line.height}
              borderRadius={typeof line.borderRadius === 'number' ? line.borderRadius : 4}
              renderShimmer={effectiveRenderShimmer}
              style={{
                position: 'absolute',
                left: line.x,
                top: line.y,
              }}
            />
          ))}
        </rn.View>
      </rn.View>
    );
  }

  MeasuredTextBone.displayName = 'MeasuredTextBone';

  function MeasuredControlBone({
    ControlComponent,
    className,
    style,
    resolvedStyle,
    originalProps,
    renderShimmer,
  }: MeasuredControlProps) {
    const { theme } = useSkeleton();
    const runtime = useNativeRuntime();
    const borderRadius = toNumber(resolvedStyle.borderRadius, theme.borderRadius);

    const layoutStyle = useMemo(
      () => extractLayoutStyle(rn.StyleSheet.flatten(style)),
      [style],
    );
    const innerStyle = useMemo(
      () => omitLayoutStyle(rn.StyleSheet.flatten(style)),
      [style],
    );
    const wrapperClassName = useMemo(
      () => extractLayoutClassNames(className),
      [className],
    );
    const effectiveRenderShimmer = renderShimmer ?? runtime.renderShimmer;

    return (
      <rn.View
        className={wrapperClassName}
        style={layoutStyle}
        pointerEvents="none"
        accessible={false}
        aria-hidden={true}
        data-skeleton-role="control-wrapper"
      >
        {/* Suspend SkeletonContext inside the hidden measuring control so nested Skel.Text doesn't spawn duplicate bones */}
        <KeptContent>
          <ControlComponent
            {...originalProps}
            className={omitLayoutClassNames(className)}
            style={[innerStyle, INNER_HIDDEN_STYLE]}
            disabled={true}
            accessible={false}
            {...(ControlComponent === rn.TextInput && HIDDEN_INPUT_PROPS)}
          />
        </KeptContent>
        <SkeletonBone
          role="control"
          borderRadius={borderRadius}
          renderShimmer={effectiveRenderShimmer}
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
          }}
        />
      </rn.View>
    );
  }

  MeasuredControlBone.displayName = 'MeasuredControlBone';

  /** For icons, charts and the like, which often have their size in other props than `style`. */
  function MeasuredBlockBone({
    ControlComponent: BlockComponent,
    className,
    style,
    resolvedStyle,
    originalProps,
    renderShimmer,
    isCircle,
  }: MeasuredControlProps) {
    const { theme } = useSkeleton();
    const runtime = useNativeRuntime();
    const [layout, setLayout] = useState<{ width: number; height: number } | null>(null);
    const { onLayout, size } = originalProps;

    const handleLayout = useCallback(
      (event: RNLayoutEvent) => {
        const { width, height } = event.nativeEvent.layout;
        setLayout((prev) =>
          prev?.width === width && prev.height === height ? prev : { width, height },
        );
        if (typeof onLayout === 'function') onLayout(event);
      },
      [onLayout],
    );

    // Icons are text, which is as wide as its parent. Their `size` is what you see.
    const measured = typeof size === 'number' ? { width: size, height: size } : layout;
    const fills = hasOwnSize(resolvedStyle) || !measured || !(measured.width > 0 && measured.height > 0);

    return (
      <rn.View
        className={extractLayoutClassNames(className)}
        style={extractLayoutStyle(rn.StyleSheet.flatten(style))}
        pointerEvents="none"
        accessible={false}
        aria-hidden={true}
        data-skeleton-role="block-wrapper"
      >
        <KeptContent>
          <BlockComponent
            {...originalProps}
            onLayout={handleLayout}
            className={omitLayoutClassNames(className)}
            style={[omitLayoutStyle(rn.StyleSheet.flatten(style)), INNER_HIDDEN_STYLE]}
            accessible={false}
          />
        </KeptContent>
        <SkeletonBone
          role={isCircle ? 'circle' : 'block'}
          borderRadius={isCircle ? 9999 : toNumber(resolvedStyle.borderRadius, theme.borderRadius)}
          renderShimmer={renderShimmer ?? runtime.renderShimmer}
          style={fills ? FILL_STYLE : { position: 'absolute', top: 0, left: 0, ...measured }}
        />
      </rn.View>
    );
  }

  MeasuredBlockBone.displayName = 'MeasuredBlockBone';

  return { MeasuredTextBone, MeasuredControlBone, MeasuredBlockBone };
}

interface ResolvedNodeCommonProps {
  className?: string;
  style?: RNStyleProp;
  overrideResolveClassName?: (className?: string) => RNStyle;
  overrideRenderShimmer?: ShimmerRenderer;
}

export function createTreeTransformer(
  rn: RNPrimitives,
  SkeletonBone: ComponentType<SkeletonBoneProps>,
  measured?: MeasuredComponents,
  registered?: RegisteredComponents,
) {
  const { MeasuredTextBone, MeasuredControlBone } =
    measured ?? createMeasuredComponents(rn, SkeletonBone);

  function resolvePureStyle(
    className: string | undefined,
    overrideResolver?: (className?: string) => RNStyle,
    runtimeResolver?: (className?: string) => RNStyle,
  ): RNStyle {
    const resolver = overrideResolver ?? runtimeResolver;
    return resolver ? resolver(className) : parseUniwindClassHints(className);
  }

  function mergeResolved(classStyle: RNStyle, style: RNStyleProp): RNStyle {
    const flat = rn.StyleSheet.flatten(style);
    return { ...classStyle, ...flat };
  }

  function ResolvedBlockBone({
    role,
    className,
    style,
    overrideResolveClassName,
    overrideRenderShimmer,
  }: ResolvedNodeCommonProps & { role: 'block' | 'circle' }) {
    const runtime = useNativeRuntime();
    const layoutStyle = useMemo(
      () => extractLayoutStyle(rn.StyleSheet.flatten(style)),
      [style],
    );
    const effectiveRenderShimmer = overrideRenderShimmer ?? runtime.renderShimmer;
    const StyleResolver = runtime.StyleResolver;

    const renderBone = (classStyle: RNStyle) => {
      const merged = mergeResolved(classStyle, style);
      const borderRadius =
        role === 'circle' ? 9999 : toNumber(merged.borderRadius, 8);
      return (
        <SkeletonBone
          role={role}
          className={className}
          style={layoutStyle}
          borderRadius={borderRadius}
          renderShimmer={effectiveRenderShimmer}
        />
      );
    };

    if (StyleResolver && !overrideResolveClassName) {
      return <StyleResolver className={className}>{renderBone}</StyleResolver>;
    }

    return renderBone(
      resolvePureStyle(className, overrideResolveClassName, runtime.resolveClassName),
    );
  }

  function ResolvedMediaBone({
    className,
    style,
    overrideResolveClassName,
    overrideRenderShimmer,
  }: ResolvedNodeCommonProps) {
    const runtime = useNativeRuntime();
    const layoutStyle = useMemo(
      () => extractLayoutStyle(rn.StyleSheet.flatten(style)),
      [style],
    );
    const effectiveRenderShimmer = overrideRenderShimmer ?? runtime.renderShimmer;
    const StyleResolver = runtime.StyleResolver;

    const renderBone = (classStyle: RNStyle) => {
      const merged = mergeResolved(classStyle, style);
      const width =
        typeof merged.width === 'number' || typeof merged.width === 'string'
          ? merged.width
          : undefined;
      const height =
        typeof merged.height === 'number' || typeof merged.height === 'string'
          ? merged.height
          : undefined;
      const borderRadius = toNumber(merged.borderRadius, 8);

      return (
        <SkeletonBone
          role="media"
          className={className}
          style={layoutStyle}
          width={width}
          height={height}
          borderRadius={borderRadius}
          renderShimmer={effectiveRenderShimmer}
        />
      );
    };

    if (StyleResolver && !overrideResolveClassName) {
      return <StyleResolver className={className}>{renderBone}</StyleResolver>;
    }

    return renderBone(
      resolvePureStyle(className, overrideResolveClassName, runtime.resolveClassName),
    );
  }

  function ResolvedTextBone({
    className,
    style,
    skeletonLines,
    originalProps,
    overrideResolveClassName,
    overrideRenderShimmer,
  }: ResolvedNodeCommonProps & {
    skeletonLines?: number;
    originalProps: Record<string, unknown>;
  }) {
    const runtime = useNativeRuntime();
    const effectiveRenderShimmer = overrideRenderShimmer ?? runtime.renderShimmer;
    const StyleResolver = runtime.StyleResolver;

    const renderText = (classStyle: RNStyle) => (
      <MeasuredTextBone
        className={className}
        style={style}
        resolvedStyle={mergeResolved(classStyle, style)}
        skeletonLines={skeletonLines}
        originalProps={originalProps}
        renderShimmer={effectiveRenderShimmer}
      />
    );

    if (StyleResolver && !overrideResolveClassName) {
      return <StyleResolver className={className}>{renderText}</StyleResolver>;
    }

    return renderText(
      resolvePureStyle(className, overrideResolveClassName, runtime.resolveClassName),
    );
  }

  function ResolvedControlBone({
    ControlComponent,
    className,
    style,
    originalProps,
    overrideResolveClassName,
    overrideRenderShimmer,
  }: ResolvedNodeCommonProps & {
    ControlComponent: ComponentType<Record<string, unknown>>;
    originalProps: Record<string, unknown>;
  }) {
    const runtime = useNativeRuntime();
    const effectiveRenderShimmer = overrideRenderShimmer ?? runtime.renderShimmer;
    const StyleResolver = runtime.StyleResolver;

    const renderControl = (classStyle: RNStyle) => (
      <MeasuredControlBone
        ControlComponent={ControlComponent}
        className={className}
        style={style}
        resolvedStyle={mergeResolved(classStyle, style)}
        originalProps={originalProps}
        renderShimmer={effectiveRenderShimmer}
      />
    );

    if (StyleResolver && !overrideResolveClassName) {
      return <StyleResolver className={className}>{renderControl}</StyleResolver>;
    }

    return renderControl(
      resolvePureStyle(className, overrideResolveClassName, runtime.resolveClassName),
    );
  }

  function ResolvedViewContainer({
    element,
    className,
    style,
    explicitCard,
    pointerEvents,
    transformedChildren,
    overrideResolveClassName,
  }: ResolvedNodeCommonProps & {
    element: ReactElement<Record<string, unknown>>;
    explicitCard: boolean;
    pointerEvents: 'none' | 'box-none';
    transformedChildren: ReactNode;
  }) {
    const runtime = useNativeRuntime();
    const StyleResolver = runtime.StyleResolver;

    const renderView = (classStyle: RNStyle) => {
      const merged = mergeResolved(classStyle, style);
      const isCard = explicitCard || hasCardChrome(getStyleChrome(merged));
      const { skeletonRole: _r, skeletonLines: _l, ...rest } = element.props;
      const extraProps: Record<string, unknown> = {
        ...rest,
        ...UNLABELLED_PROPS,
        pointerEvents,
        ...(isCard ? { 'data-skeleton-role': 'card' } : null),
      };
      return cloneElement(element, extraProps, transformedChildren);
    };

    if (explicitCard) {
      const { skeletonRole: _r, skeletonLines: _l, ...rest } = element.props;
      const extraProps: Record<string, unknown> = {
        ...rest,
        ...UNLABELLED_PROPS,
        pointerEvents,
        'data-skeleton-role': 'card',
      };
      return cloneElement(element, extraProps, transformedChildren);
    }

    if (StyleResolver && !overrideResolveClassName) {
      return <StyleResolver className={className}>{renderView}</StyleResolver>;
    }

    return renderView(
      resolvePureStyle(className, overrideResolveClassName, runtime.resolveClassName),
    );
  }

  ResolvedBlockBone.displayName = 'ResolvedBlockBone';
  ResolvedMediaBone.displayName = 'ResolvedMediaBone';
  ResolvedTextBone.displayName = 'ResolvedTextBone';
  ResolvedControlBone.displayName = 'ResolvedControlBone';
  ResolvedViewContainer.displayName = 'ResolvedViewContainer';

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

    // Unwrap Fragment children recursively (avoid `Children.map` so React 19 doesn't mark keys `validated: 2`)
    if (element.type === Fragment) {
      return (
        <Fragment key={element.key ?? undefined}>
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
        <KeptContent key={element.key ?? undefined}>
          {cloneElement(element, { skeletonRole: undefined, skeletonLines: undefined })}
        </KeptContent>
      );
    }

    const className = typeof props.className === 'string' ? props.className : undefined;
    const style = props.style as RNStyleProp;
    const skeletonLines =
      typeof props.skeletonLines === 'number' ? props.skeletonLines : undefined;

    if (explicitRole === 'block' || explicitRole === 'circle') {
      return (
        <ResolvedBlockBone
          key={element.key ?? undefined}
          role={explicitRole}
          className={className}
          style={style}
          overrideResolveClassName={ctx.resolveClassName}
          overrideRenderShimmer={ctx.renderShimmer}
        />
      );
    }

    const known = registered?.get(element.type);
    if (known) {
      const { SkelComponent, role } = known;
      const children =
        role === 'card'
          ? transformNativeTree(props.children as ReactNode, ctx)
          : (props.children as ReactNode);
      return (
        <SkelComponent key={element.key ?? undefined} {...props}>
          {children}
        </SkelComponent>
      );
    }

    const kind = classifyType(element.type);

    // 1. Image -> Skeleton media bone
    if (kind === 'image' || explicitRole === 'media') {
      return (
        <ResolvedMediaBone
          key={element.key ?? undefined}
          className={className}
          style={style}
          overrideResolveClassName={ctx.resolveClassName}
          overrideRenderShimmer={ctx.renderShimmer}
        />
      );
    }

    // 2. Text -> MeasuredTextBone
    if (kind === 'text' || explicitRole === 'text') {
      const { skeletonRole: _r, skeletonLines: _l, ...rest } = props;
      return (
        <ResolvedTextBone
          key={element.key ?? undefined}
          className={className}
          style={style}
          skeletonLines={skeletonLines}
          originalProps={rest}
          overrideResolveClassName={ctx.resolveClassName}
          overrideRenderShimmer={ctx.renderShimmer}
        />
      );
    }

    // 3. Control -> MeasuredControlBone
    if (kind === 'control' || explicitRole === 'control') {
      const { skeletonRole: _r, skeletonLines: _l, ...rest } = props;
      return (
        <ResolvedControlBone
          key={element.key ?? undefined}
          ControlComponent={element.type as ComponentType<Record<string, unknown>>}
          className={className}
          style={resolveControlStyle(props.style)}
          originalProps={rest}
          overrideResolveClassName={ctx.resolveClassName}
          overrideRenderShimmer={ctx.renderShimmer}
        />
      );
    }

    // 4. View / ScrollView container
    if (kind === 'view' || explicitRole === 'card') {
      const children = props.children as ReactNode;
      const childCount = Children.count(children);

      if (childCount === 0) {
        return (
          <ResolvedBlockBone
            key={element.key ?? undefined}
            role="block"
            className={className}
            style={style}
            overrideResolveClassName={ctx.resolveClassName}
            overrideRenderShimmer={ctx.renderShimmer}
          />
        );
      }

      const nextChildren = transformNativeTree(children, ctx);
      return (
        <ResolvedViewContainer
          key={element.key ?? undefined}
          element={element}
          className={className}
          style={style}
          explicitCard={explicitRole === 'card'}
          // Kept content has to stay touchable.
          pointerEvents={containsKept(children) ? 'box-none' : 'none'}
          transformedChildren={nextChildren}
          overrideResolveClassName={ctx.resolveClassName}
        />
      );
    }

    // 5. Custom React components (black box at React element level):
    // leave untouched so SkeletonContext & NativeRuntimeContext flow down to `Skel.*`.
    return element;
  }

  return {
    transformNativeTree,
    MeasuredTextBone,
    MeasuredControlBone,
  };
}
