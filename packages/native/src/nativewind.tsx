'use client';

import type { ComponentType, ReactNode } from 'react';
import type { ClassNameResolverRenderProps, NativeStyleAdapter, RNStyle } from './types.js';
import { parseUniwindClassHints } from './uniwind.js';

/** Loose on purpose, so the hook of every NativeWind 5 version is accepted without a cast. */
export type NativeWindCssHook = (
  component: ComponentType<any>,
  props: any,
  mapping: any,
) => ReactNode;

type Styles = RNStyle | Styles[] | false | null | undefined;

interface StyleProbeProps {
  style?: Styles;
  source?: string;
  render: ClassNameResolverRenderProps['children'];
}

const MAPPING = { className: 'style' };

function flatten(style: Styles): RNStyle {
  if (Array.isArray(style)) return Object.assign({}, ...style.map(flatten)) as RNStyle;
  return style || {};
}

/** NativeWind renders this with the classes turned into `style`. It draws nothing itself. */
function StyleProbe({ style, source, render }: StyleProbeProps) {
  const resolved = flatten(style);
  // On the web the browser resolves the classes, so there are no values to read.
  return <>{render('$$css' in resolved ? parseUniwindClassHints(source) : resolved)}</>;
}

StyleProbe.displayName = 'StyleProbe';

/**
 * Creates a style adapter for NativeWind 5, so bones get their size and corners from your theme.
 * NativeWind has no hook that returns the styles of a class, so this renders a small component
 * that receives them.
 *
 * Call this at module scope (NOT inside a component render):
 * ```ts
 * import { useCssElement } from 'nativewind';
 * const nativewind = createNativeWindAdapter(useCssElement);
 * <AutoSkeleton loading={isLoading} styleAdapter={nativewind}>
 * ```
 */
export function createNativeWindAdapter(useCssElement: NativeWindCssHook): NativeStyleAdapter {
  function NativeWindStyleResolver({ className, children }: ClassNameResolverRenderProps) {
    return useCssElement(StyleProbe, { className, source: className, render: children }, MAPPING);
  }

  NativeWindStyleResolver.displayName = 'NativeWindStyleResolver';
  return { StyleResolver: NativeWindStyleResolver };
}
