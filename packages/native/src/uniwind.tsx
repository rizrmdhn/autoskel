'use client';

import { useMemo } from 'react';
import type {
  ClassNameResolverRenderProps,
  NativeStyleAdapter,
  RNStyle,
  UniwindResolveHook,
} from './types.js';

const MAX_CACHE_SIZE = 500;
const EMPTY_STYLE: RNStyle = Object.freeze({});
const classHintCache = new Map<string, RNStyle>();

interface SplitClassNames {
  layout?: string;
  rest?: string;
}

const EMPTY_SPLIT: SplitClassNames = {};
const splitClassCache = new Map<string, SplitClassNames>();

const RADIUS_MAP: Record<string, number> = {
  'rounded-none': 0,
  'rounded-sm': 2,
  rounded: 4,
  'rounded-md': 6,
  'rounded-lg': 8,
  'rounded-xl': 12,
  'rounded-2xl': 16,
  'rounded-3xl': 24,
  'rounded-full': 9999,
};

const FONT_SIZE_MAP: Record<string, { fontSize: number; lineHeight: number }> = {
  'text-xs': { fontSize: 12, lineHeight: 16 },
  'text-sm': { fontSize: 14, lineHeight: 20 },
  'text-base': { fontSize: 16, lineHeight: 24 },
  'text-lg': { fontSize: 18, lineHeight: 28 },
  'text-xl': { fontSize: 20, lineHeight: 28 },
  'text-2xl': { fontSize: 24, lineHeight: 32 },
  'text-3xl': { fontSize: 30, lineHeight: 36 },
  'text-4xl': { fontSize: 36, lineHeight: 40 },
};

const LEADING_MAP: Record<string, number> = {
  'leading-none': 1,
  'leading-tight': 1.25,
  'leading-snug': 1.375,
  'leading-normal': 1.5,
  'leading-relaxed': 1.625,
  'leading-loose': 2,
};

const NAMED_BG_COLORS: Record<string, string> = {
  'bg-transparent': 'transparent',
  'bg-white': '#ffffff',
  'bg-black': '#000000',
};

const LAYOUT_EXACT_TOKENS = new Set([
  'hidden',
  'flex',
  'inline-flex',
  'flex-1',
  'flex-auto',
  'flex-initial',
  'flex-none',
  'grow',
  'grow-0',
  'flex-grow',
  'flex-grow-0',
  'shrink',
  'shrink-0',
  'flex-shrink',
  'flex-shrink-0',
  'static',
  'fixed',
  'absolute',
  'relative',
  'sticky',
]);

const LAYOUT_PREFIXES = [
  'self-',
  'basis-',
  'grow-',
  'shrink-',
  'order-',
  'm-',
  '-m-',
  'mx-',
  '-mx-',
  'my-',
  '-my-',
  'mt-',
  '-mt-',
  'mr-',
  '-mr-',
  'mb-',
  '-mb-',
  'ml-',
  '-ml-',
  'ms-',
  '-ms-',
  'me-',
  '-me-',
  'w-',
  'h-',
  'size-',
  'min-w-',
  'max-w-',
  'min-h-',
  'max-h-',
  'aspect-',
  'inset-',
  '-inset-',
  'top-',
  '-top-',
  'right-',
  '-right-',
  'bottom-',
  '-bottom-',
  'left-',
  '-left-',
  'start-',
  '-start-',
  'end-',
  '-end-',
  'z-',
  '-z-',
  'col-',
  'row-',
];

function isLayoutToken(rawToken: string): boolean {
  const token = rawToken.includes(':') ? rawToken.split(':').pop() ?? rawToken : rawToken;
  if (!token) return false;
  if (LAYOUT_EXACT_TOKENS.has(token)) return true;
  for (const prefix of LAYOUT_PREFIXES) {
    if (token.startsWith(prefix)) return true;
  }
  return false;
}

function setBoundedCache<V>(cache: Map<string, V>, key: string, value: V): void {
  if (cache.size >= MAX_CACHE_SIZE) {
    const firstKey = cache.keys().next().value;
    if (firstKey !== undefined) {
      cache.delete(firstKey);
    }
  }
  cache.set(key, value);
}

/**
 * Extracts only outer layout/positioning utility classes (`flex-1`, `md:flex-1`,
 * `mt-4`, `w-*`, `h-*`, `self-*`, `absolute`, `z-*`, etc.) so measured skeleton
 * wrappers never duplicate visual classes like `bg-*`, `px-*`, `border*`, or `text-*`.
 */
export function extractLayoutClassNames(className?: string): string | undefined {
  return splitClassNames(className).layout;
}

/** The remaining classes, for the element measured inside that wrapper. */
export function omitLayoutClassNames(className?: string): string | undefined {
  return splitClassNames(className).rest;
}

function splitClassNames(className?: string): SplitClassNames {
  if (!className) return EMPTY_SPLIT;
  const cached = splitClassCache.get(className);
  if (cached) return cached;

  const layout: string[] = [];
  const rest: string[] = [];
  for (const token of className.trim().split(/\s+/)) {
    (isLayoutToken(token) ? layout : rest).push(token);
  }

  const result = {
    layout: layout.join(' ') || undefined,
    rest: rest.join(' ') || undefined,
  };
  setBoundedCache(splitClassCache, className, result);
  return result;
}

/**
 * Zero-dependency fallback parser that extracts visual hints (`rounded-*`, `bg-*`,
 * `border*`, `shadow*`, `w-*`, `h-*`, `text-*`, `leading-*`, `aspect-*`) from
 * Uniwind/Tailwind class strings when Uniwind's runtime `useResolveClassNames` hook
 * is not supplied.
 *
 * Results are cached (bounded LRU-like Map) and frozen so callers never mutate cache entries.
 */
export function parseUniwindClassHints(className?: string): RNStyle {
  if (!className) return EMPTY_STYLE;
  const cached = classHintCache.get(className);
  if (cached) return cached;

  const result: RNStyle = {};
  const tokens = className.trim().split(/\s+/);

  for (const rawToken of tokens) {
    const token = rawToken.includes(':') ? rawToken.split(':').pop() ?? rawToken : rawToken;

    if (RADIUS_MAP[token] !== undefined) {
      result.borderRadius = RADIUS_MAP[token];
      continue;
    }

    const arbitraryRadius = token.match(/^rounded-\[(\d+(?:\.\d+)?)px\]$/);
    if (arbitraryRadius && arbitraryRadius[1]) {
      result.borderRadius = parseFloat(arbitraryRadius[1]);
      continue;
    }

    const fontSizeEntry = FONT_SIZE_MAP[token];
    if (fontSizeEntry) {
      result.fontSize = fontSizeEntry.fontSize;
      if (result.lineHeight === undefined) {
        result.lineHeight = fontSizeEntry.lineHeight;
      }
      continue;
    }

    if (LEADING_MAP[token] !== undefined) {
      const fs = typeof result.fontSize === 'number' ? result.fontSize : 14;
      result.lineHeight = Math.round(fs * LEADING_MAP[token]);
      continue;
    }

    const leadingPx = token.match(/^leading-(\d+)$/);
    if (leadingPx && leadingPx[1]) {
      result.lineHeight = parseInt(leadingPx[1], 10) * 4;
      continue;
    }

    const widthScale = token.match(/^w-(\d+(?:\.\d+)?)$/);
    if (widthScale && widthScale[1]) {
      result.width = parseFloat(widthScale[1]) * 4;
      continue;
    }
    if (token === 'w-full') {
      result.width = '100%';
      continue;
    }
    const widthArbitrary = token.match(/^w-\[(\d+(?:\.\d+)?)px\]$/);
    if (widthArbitrary && widthArbitrary[1]) {
      result.width = parseFloat(widthArbitrary[1]);
      continue;
    }

    const heightScale = token.match(/^h-(\d+(?:\.\d+)?)$/);
    if (heightScale && heightScale[1]) {
      result.height = parseFloat(heightScale[1]) * 4;
      continue;
    }
    const heightArbitrary = token.match(/^h-\[(\d+(?:\.\d+)?)px\]$/);
    if (heightArbitrary && heightArbitrary[1]) {
      result.height = parseFloat(heightArbitrary[1]);
      continue;
    }

    if (token === 'aspect-square') {
      result.aspectRatio = 1;
      continue;
    }
    if (token === 'aspect-video') {
      result.aspectRatio = 16 / 9;
      continue;
    }

    if (NAMED_BG_COLORS[token]) {
      result.backgroundColor = NAMED_BG_COLORS[token];
      continue;
    }
    if (
      token.startsWith('bg-') &&
      !token.startsWith('bg-gradient') &&
      !token.startsWith('bg-opacity')
    ) {
      result.backgroundColor = '#f8fafc';
      continue;
    }

    if (token === 'border') {
      result.borderWidth = 1;
      continue;
    }
    const borderWidthMatch = token.match(/^border-(\d+)$/);
    if (borderWidthMatch && borderWidthMatch[1]) {
      result.borderWidth = parseInt(borderWidthMatch[1], 10);
      continue;
    }
    if (token.startsWith('border-') && token !== 'border-transparent') {
      result.borderColor = '#e2e8f0';
      continue;
    }

    if (token.startsWith('shadow') && token !== 'shadow-none') {
      result.elevation = 2;
      result.shadowOpacity = 0.08;
      continue;
    }
  }

  const frozen = Object.freeze(result);
  setBoundedCache(classHintCache, className, frozen);
  return frozen;
}

function FallbackStyleResolver({ className, children }: ClassNameResolverRenderProps) {
  const hints = useMemo(() => parseUniwindClassHints(className), [className]);
  return <>{children(hints)}</>;
}

FallbackStyleResolver.displayName = 'FallbackStyleResolver';

/**
 * Creates a hook-safe Uniwind style adapter wrapping Uniwind's official
 * `useResolveClassNames` hook inside a dedicated React component so Rules of Hooks
 * and React Compiler invariants are always respected.
 *
 * Call this at module scope (NOT inside a component render):
 * ```ts
 * import { useResolveClassNames } from 'uniwind';
 * const uniwind = createUniwindAdapter(useResolveClassNames);
 * <AutoSkeleton loading={isLoading} styleAdapter={uniwind}>
 * ```
 */
export function createUniwindAdapter(
  useResolveClassNames?: UniwindResolveHook,
): NativeStyleAdapter {
  if (!useResolveClassNames) {
    return { StyleResolver: FallbackStyleResolver };
  }

  const useResolvedClassNames: UniwindResolveHook = useResolveClassNames;

  function UniwindStyleResolver({ className, children }: ClassNameResolverRenderProps) {
    const resolved = useResolvedClassNames(className ?? '');
    const merged = useMemo(() => {
      const hints = parseUniwindClassHints(className);
      if (resolved && typeof resolved === 'object') {
        return { ...hints, ...resolved };
      }
      return hints;
    }, [className, resolved]);

    return <>{children(merged)}</>;
  }

  UniwindStyleResolver.displayName = 'UniwindStyleResolver';
  return { StyleResolver: UniwindStyleResolver };
}
