'use client';

import {
  Children,
  useCallback,
  useMemo,
  useState,
  type ComponentType,
  type ReactNode,
} from 'react';
import { synthesizeTextLines, useSkeleton } from '@rizrmdhn/autoskel-core';
import type { SkeletonBoneProps } from './bone.js';
import { KeptContent } from './kept.js';
import { NativeRuntimeProvider, useNativeRuntime } from './runtimeContext.js';
import { extractLayoutStyle, INNER_HIDDEN_STYLE, omitLayoutStyle, toNumber } from './style.js';
import type {
  RNLayoutEvent,
  RNPrimitives,
  RNStyle,
  RNStyleProp,
  ShimmerRenderer,
} from './types.js';
import { extractLayoutClassNames, omitLayoutClassNames } from './uniwind.js';

export interface MeasuredComponents {
  MeasuredTextBone: ComponentType<MeasuredTextProps>;
  MeasuredControlBone: ComponentType<MeasuredControlProps>;
  MeasuredBlockBone: ComponentType<MeasuredControlProps>;
}

export interface MeasuredTextProps {
  /** From another package. Its font size can come from a theme, so `style` does not have it. */
  TextComponent?: ComponentType<Record<string, unknown>>;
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

const HIDDEN_STYLE: RNStyle = { opacity: 0 };

const FILL_STYLE: RNStyle = { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 };

/** Keeps the keyboard closed while loading. */
const HIDDEN_INPUT_PROPS = { editable: false, autoFocus: false };

const WRAPPER_PROPS = { pointerEvents: 'none', accessible: false, 'aria-hidden': true };

/** Whether the style decides the size, instead of the component itself. */
function hasOwnSize(style: RNStyle): boolean {
  return (
    ['width', 'height', 'flex', 'flexGrow', 'aspectRatio'].some((key) => style[key] !== undefined) ||
    style.position === 'absolute'
  );
}

function hasTextContent(children: ReactNode): boolean {
  let found = false;
  Children.forEach(children, (child) => {
    if (typeof child === 'string' && child.trim().length > 0) found = true;
    if (typeof child === 'number') found = true;
  });
  return found;
}

type Layout = RNLayoutEvent['nativeEvent']['layout'];

/** What `onLayout` reported, without updates for changes below half a pixel. */
function useMeasuredLayout(onLayout: unknown) {
  const [layout, setLayout] = useState<Layout | null>(null);

  const handleLayout = useCallback(
    (event: RNLayoutEvent) => {
      const next = event?.nativeEvent?.layout;
      if (next) {
        setLayout((prev) =>
          prev &&
          Math.abs(prev.width - next.width) < 0.5 &&
          Math.abs(prev.height - next.height) < 0.5
            ? prev
            : { ...next },
        );
      }
      if (typeof onLayout === 'function') onLayout(event);
    },
    [onLayout],
  );

  return [layout, handleLayout] as const;
}

/**
 * Where to draw the bone of a component. Some report the layout of an element inside of them, such
 * as `IconButton` of React Native Paper, which has a margin. The space around it then shows only in
 * the wrapper. In one direction the wrapper can also be wider because its parent stretches it.
 */
function getBoneLayout(layout: Layout | null, wrapper: Layout | null, size: unknown): Layout | null {
  if (typeof size === 'number') {
    // Icons are text, which is as wide as its parent. Their `size` is what you see. A button around
    // an icon has the same prop, but is larger.
    const isButton = layout && Math.abs(layout.width - layout.height) < 1 && layout.width > size;
    if (!isButton) return { x: 0, y: 0, width: size, height: size };
  }
  if (!layout || !wrapper || layout.x !== 0 || layout.y !== 0) return layout;
  const space = Math.min(wrapper.width - layout.width, wrapper.height - layout.height) / 2;
  return space > 0 ? { ...layout, x: space, y: space } : layout;
}

/** Bones for components that stay mounted but invisible, so their real size can be measured. */
export function createMeasuredComponents(
  rn: RNPrimitives,
  SkeletonBone: ComponentType<SkeletonBoneProps>,
): MeasuredComponents {
  /** Layout goes to the wrapper and the rest to the hidden element, so nothing applies twice. */
  function useSplitStyle(className: string | undefined, style: RNStyleProp) {
    return useMemo(() => {
      const flat = rn.StyleSheet.flatten(style);
      return {
        wrapper: { className: extractLayoutClassNames(className), style: extractLayoutStyle(flat) },
        hidden: {
          className: omitLayoutClassNames(className),
          style: [omitLayoutStyle(flat), INNER_HIDDEN_STYLE],
          accessible: false,
        },
      };
    }, [className, style]);
  }

  function MeasuredTextBone({
    TextComponent,
    className,
    style,
    resolvedStyle,
    skeletonLines,
    originalProps,
    renderShimmer,
  }: MeasuredTextProps) {
    const { defaultLines } = useSkeleton();
    const runtime = useNativeRuntime();
    const [layout, handleLayout] = useMeasuredLayout(originalProps.onLayout);
    const { wrapper, hidden } = useSplitStyle(className, style);
    const [lineCount, setLineCount] = useState(0);
    const { onTextLayout } = originalProps;

    const measuredLineHeight = layout && lineCount > 0 ? layout.height / lineCount : 0;
    const fontSize = toNumber(resolvedStyle.fontSize, measuredLineHeight / 1.4 || 14);
    const lineHeight =
      measuredLineHeight || toNumber(resolvedStyle.lineHeight, Math.round(fontSize * 1.4));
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

    const countLines = {
      onTextLayout: (event: { nativeEvent: { lines: unknown[] } }) => {
        const count = event.nativeEvent.lines.length;
        setLineCount(numberOfLines > 0 ? Math.min(count, numberOfLines) : count);
        if (typeof onTextLayout === 'function') onTextLayout(event);
      },
    };

    const measuringRuntime = useMemo(() => ({ ...runtime, isMeasuring: true }), [runtime]);

    return (
      <rn.View
        {...wrapper}
        {...WRAPPER_PROPS}
        onLayout={handleLayout}
        data-skeleton-role="text-wrapper"
      >
        {/* Keep original Text mounted invisibly so Yoga + Uniwind compute exact wrapping */}
        <NativeRuntimeProvider value={measuringRuntime}>
          {TextComponent ? (
            <TextComponent {...originalProps} {...hidden} {...countLines} />
          ) : (
            <rn.Text {...originalProps} {...hidden} />
          )}
        </NativeRuntimeProvider>
        <rn.View style={FILL_STYLE} pointerEvents="none">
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
    const { theme } = useSkeleton();
    const { wrapper, hidden } = useSplitStyle(className, style);

    return (
      <rn.View {...wrapper} {...WRAPPER_PROPS} data-skeleton-role="control-wrapper">
        {/* Suspend SkeletonContext inside the hidden measuring control so nested Skel.Text doesn't spawn duplicate bones */}
        <KeptContent>
          <ControlComponent
            {...originalProps}
            {...hidden}
            disabled={true}
            {...(ControlComponent === rn.TextInput && HIDDEN_INPUT_PROPS)}
          />
        </KeptContent>
        <SkeletonBone
          role="control"
          borderRadius={toNumber(resolvedStyle.borderRadius, theme.borderRadius)}
          renderShimmer={renderShimmer}
          style={FILL_STYLE}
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
    const { onLayout, size } = originalProps;
    const [layout, handleLayout] = useMeasuredLayout(onLayout);
    const [wrapperLayout, handleWrapperLayout] = useMeasuredLayout(undefined);
    const { wrapper, hidden } = useSplitStyle(className, style);

    const measured = getBoneLayout(layout, wrapperLayout, size);
    const fills = hasOwnSize(resolvedStyle) || !measured || !(measured.width > 0 && measured.height > 0);

    return (
      <rn.View
        {...wrapper}
        {...WRAPPER_PROPS}
        onLayout={handleWrapperLayout}
        data-skeleton-role="block-wrapper"
      >
        <KeptContent>
          {/* It may have a margin of its own, which is not in `style`. */}
          <BlockComponent
            {...originalProps}
            {...hidden}
            style={[hidden.style[0], HIDDEN_STYLE]}
            onLayout={handleLayout}
          />
        </KeptContent>
        <SkeletonBone
          role={isCircle ? 'circle' : 'block'}
          borderRadius={isCircle ? 9999 : toNumber(resolvedStyle.borderRadius, theme.borderRadius)}
          renderShimmer={renderShimmer}
          style={
            fills
              ? FILL_STYLE
              : {
                  position: 'absolute',
                  top: measured.y,
                  left: measured.x,
                  width: measured.width,
                  height: measured.height,
                }
          }
        />
      </rn.View>
    );
  }

  MeasuredBlockBone.displayName = 'MeasuredBlockBone';

  return { MeasuredTextBone, MeasuredControlBone, MeasuredBlockBone };
}
