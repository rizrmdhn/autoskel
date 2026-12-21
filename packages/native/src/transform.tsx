import {
  Children,
  cloneElement,
  Fragment,
  isValidElement,
  useState,
  type ComponentType,
  type ReactElement,
  type ReactNode,
} from 'react';
import {
  hasCardChrome,
  parseSkeletonRole,
  SkeletonProvider,
  synthesizeTextLines,
  useSkeleton,
} from '@autoskel/core';
import type { SkeletonBoneProps } from './bone.js';
import {
  extractLayoutStyle,
  getComponentLabel,
  toNumber,
  type RNLayoutEvent,
  type RNPrimitives,
  type RNStyle,
  type RNStyleProp,
  type ShimmerRenderer,
} from './types.js';
import { parseUniwindClassHints } from './uniwind.js';

export interface NativeTransformContext {
  resolveClassName?: (className?: string) => RNStyle;
  renderShimmer?: ShimmerRenderer;
}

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
}

export function createMeasuredComponents(
  rn: RNPrimitives,
  SkeletonBone: ComponentType<SkeletonBoneProps>,
) {
  function MeasuredTextBone({
    className,
    style,
    resolvedStyle,
    skeletonLines,
    originalProps,
    renderShimmer,
  }: MeasuredTextProps) {
    const { defaultLines } = useSkeleton();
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

    const lines = synthesizeTextLines(
      { x: 0, y: 0, width: boxWidth, height: boxHeight },
      computedLines,
      fontSize,
      'rn-text',
    );

    const handleLayout = (event: RNLayoutEvent) => {
      const next = event?.nativeEvent?.layout;
      if (next && (next.width !== layout?.width || next.height !== layout?.height)) {
        setLayout({ width: next.width, height: next.height });
      }
      if (typeof originalProps.onLayout === 'function') {
        (originalProps.onLayout as (e: RNLayoutEvent) => void)(event);
      }
    };

    const flatOriginal = rn.StyleSheet.flatten(style);
    const containerLayout = extractLayoutStyle(flatOriginal);

    return (
      <rn.View
        className={className}
        style={{ ...containerLayout, position: 'relative' }}
        onLayout={handleLayout}
        pointerEvents="none"
        accessible={false}
        importantForAccessibility="no"
        data-skeleton-role="text-wrapper"
      >
        {/* Keep original Text mounted invisibly so Yoga + Uniwind compute exact wrapping */}
        <rn.Text
          {...originalProps}
          className={className}
          style={[style, { opacity: 0 }]}
          accessible={false}
        />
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
              renderShimmer={renderShimmer}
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
    const config = useSkeleton();
    const { theme } = config;
    const borderRadius = toNumber(resolvedStyle.borderRadius, theme.borderRadius);
    const flatOriginal = rn.StyleSheet.flatten(style);
    const layoutStyle = extractLayoutStyle(flatOriginal);

    return (
      <rn.View
        className={className}
        style={{ ...layoutStyle, position: 'relative' }}
        pointerEvents="none"
        accessible={false}
        importantForAccessibility="no"
        data-skeleton-role="control-wrapper"
      >
        {/* Suspend SkeletonContext inside the hidden measuring control so nested Skel.Text doesn't spawn duplicate bones */}
        <SkeletonProvider value={{ ...config, loading: false }}>
          <ControlComponent
            {...originalProps}
            className={className}
            style={[style, { opacity: 0 }]}
            disabled={true}
            accessible={false}
          />
        </SkeletonProvider>
        <SkeletonBone
          role="control"
          borderRadius={borderRadius}
          renderShimmer={renderShimmer}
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

  return { MeasuredTextBone, MeasuredControlBone };
}

export function createTreeTransformer(
  rn: RNPrimitives,
  SkeletonBone: ComponentType<SkeletonBoneProps>,
) {
  const { MeasuredTextBone, MeasuredControlBone } = createMeasuredComponents(
    rn,
    SkeletonBone,
  );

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

  function resolveStyle(
    className: string | undefined,
    style: RNStyleProp,
    ctx: NativeTransformContext,
  ): RNStyle {
    const classResolved = ctx.resolveClassName
      ? ctx.resolveClassName(className)
      : parseUniwindClassHints(className);
    const flat = rn.StyleSheet.flatten(style);
    return { ...classResolved, ...flat };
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

    // Unwrap Fragment children recursively
    if (element.type === Fragment) {
      return (
        <Fragment key={element.key}>
          {Children.map(element.props.children as ReactNode, (child) =>
            transformNativeTree(child, ctx),
          )}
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

    const className = typeof props.className === 'string' ? props.className : undefined;
    const style = props.style as RNStyleProp;
    const resolvedStyle = resolveStyle(className, style, ctx);
    const skeletonLines =
      typeof props.skeletonLines === 'number' ? props.skeletonLines : undefined;

    if (explicitRole === 'block' || explicitRole === 'circle') {
      const flat = rn.StyleSheet.flatten(style);
      const layoutStyle = extractLayoutStyle(flat);
      const borderRadius =
        explicitRole === 'circle'
          ? 9999
          : toNumber(resolvedStyle.borderRadius, 8);
      return (
        <SkeletonBone
          key={element.key}
          role={explicitRole}
          className={className}
          style={layoutStyle}
          borderRadius={borderRadius}
          renderShimmer={ctx.renderShimmer}
        />
      );
    }

    const kind = classifyType(element.type);

    // 1. Image -> Skeleton media bone (preserves Uniwind className and manual StyleSheet dimensions)
    if (kind === 'image' || explicitRole === 'media') {
      const flat = rn.StyleSheet.flatten(style);
      const layoutStyle = extractLayoutStyle(flat);
      const width =
        typeof resolvedStyle.width === 'number' || typeof resolvedStyle.width === 'string'
          ? resolvedStyle.width
          : undefined;
      const height =
        typeof resolvedStyle.height === 'number' || typeof resolvedStyle.height === 'string'
          ? resolvedStyle.height
          : undefined;
      const borderRadius = toNumber(resolvedStyle.borderRadius, 8);

      return (
        <SkeletonBone
          key={element.key}
          role="media"
          className={className}
          style={layoutStyle}
          width={width}
          height={height}
          borderRadius={borderRadius}
          renderShimmer={ctx.renderShimmer}
        />
      );
    }

    // 2. Text -> MeasuredTextBone (keeps Yoga/Uniwind typography wrapping exact)
    if (kind === 'text' || explicitRole === 'text') {
      const { skeletonRole: _r, skeletonLines: _l, ...rest } = props;
      return (
        <MeasuredTextBone
          key={element.key}
          className={className}
          style={style}
          resolvedStyle={resolvedStyle}
          skeletonLines={skeletonLines}
          originalProps={rest}
          renderShimmer={ctx.renderShimmer}
        />
      );
    }

    // 3. Control (Pressable / TouchableOpacity / TextInput / Button) -> MeasuredControlBone
    if (kind === 'control' || explicitRole === 'control') {
      const { skeletonRole: _r, skeletonLines: _l, ...rest } = props;
      return (
        <MeasuredControlBone
          key={element.key}
          ControlComponent={element.type as ComponentType<Record<string, unknown>>}
          className={className}
          style={style}
          resolvedStyle={resolvedStyle}
          originalProps={rest}
          renderShimmer={ctx.renderShimmer}
        />
      );
    }

    // 4. View / ScrollView container: preserve className & style for responsive layout!
    if (kind === 'view' || explicitRole === 'card') {
      const children = props.children as ReactNode;
      const childCount = Children.count(children);
      const isCard = explicitRole === 'card' || hasCardChrome(getStyleChrome(resolvedStyle));

      if (childCount === 0) {
        const flat = rn.StyleSheet.flatten(style);
        const layoutStyle = extractLayoutStyle(flat);
        const borderRadius = toNumber(resolvedStyle.borderRadius, 8);
        return (
          <SkeletonBone
            key={element.key}
            role="block"
            className={className}
            style={layoutStyle}
            borderRadius={borderRadius}
            renderShimmer={ctx.renderShimmer}
          />
        );
      }

      const nextChildren = Children.map(children, (child) =>
        transformNativeTree(child, ctx),
      );
      const { skeletonRole: _r, skeletonLines: _l, ...rest } = props;
      const extraProps: Record<string, unknown> = {
        ...rest,
        pointerEvents: 'none',
        ...(isCard ? { 'data-skeleton-role': 'card' } : null),
      };

      return cloneElement(element, extraProps, nextChildren);
    }

    // 5. Custom React components (black box at React element level):
    // leave untouched so SkeletonContext flows down to `Skel.*` primitives / `useSkeleton()`.
    return element;
  }

  return {
    transformNativeTree,
    MeasuredTextBone,
    MeasuredControlBone,
  };
}
