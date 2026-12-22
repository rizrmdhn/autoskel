'use client';

import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import {
  areSkeletonRectsEqual,
  resolveTheme,
  SkeletonProvider,
  type SkeletonAnimation,
  type SkeletonColorScheme,
  type SkeletonConfig,
  type SkeletonRect,
  type SkeletonTheme,
} from '@rizrmdhn/autoskel-core';
import { scanDomForSkeleton } from './scanner.js';
import { ensureSkeletonStyles } from './styles.js';

const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;

const HIDDEN_CONTENT_STYLE: CSSProperties = {
  opacity: 0,
  pointerEvents: 'none',
  userSelect: 'none',
  WebkitUserSelect: 'none',
};

const EMPTY_RECTS: SkeletonRect[] = [];

interface SkeletonOverlayProps {
  rects: SkeletonRect[];
  animClass: string;
}

const SkeletonOverlay = memo(function SkeletonOverlay({
  rects,
  animClass,
}: SkeletonOverlayProps) {
  return (
    <div className="autoskel-overlay" aria-hidden="true">
      {rects.map((rect) => {
        if (rect.role === 'card') {
          return (
            <div
              key={rect.id}
              className="autoskel-card"
              data-skeleton-role="card"
              style={{
                left: rect.x,
                top: rect.y,
                width: rect.width,
                height: rect.height,
                borderRadius: rect.borderRadius,
                borderWidth: rect.borderWidth ?? 0,
                zIndex: rect.zIndex,
              }}
            />
          );
        }

        return (
          <div
            key={rect.id}
            className={animClass ? `autoskel-bone ${animClass}` : 'autoskel-bone'}
            data-skeleton-role={rect.role}
            style={{
              left: rect.x,
              top: rect.y,
              width: rect.width,
              height: rect.height,
              borderRadius: rect.borderRadius,
              zIndex: rect.zIndex,
            }}
          />
        );
      })}
    </div>
  );
});

export interface AutoSkeletonProps {
  /** Show the skeleton instead of the content. */
  loading: boolean;
  /** @default 'shimmer' */
  animation?: SkeletonAnimation;
  /** Preset that `theme` builds on. @default 'light' */
  colorScheme?: SkeletonColorScheme;
  /** Overrides on top of the preset. With shadcn/ui, use `SHADCN_THEME`. */
  theme?: Partial<SkeletonTheme>;
  /** Lines to draw for text elements that are empty. @default 1 */
  defaultLines?: number;
  /** Applied to the wrapper element, as is `style`. */
  className?: string;
  style?: CSSProperties;
  /** Announced by screen readers while loading. @default 'Loading content' */
  ariaLabel?: string;
  /** Callback fired after every DOM scan whose result changed (useful for tests and layout inspectors) */
  onScan?: (rects: SkeletonRect[]) => void;
  /** The real layout. It stays mounted but hidden while loading, so it can be measured. */
  children: ReactNode;
}

/**
 * Draws a skeleton that matches the layout of its children while `loading`.
 *
 * ```tsx
 * <AutoSkeleton loading={isLoading}>
 *   <ProfileCard user={user ?? placeholderUser} />
 * </AutoSkeleton>
 * ```
 */
export function AutoSkeleton({
  loading,
  animation = 'shimmer',
  colorScheme = 'light',
  theme: themeOverrides,
  defaultLines = 1,
  className,
  style,
  ariaLabel = 'Loading content',
  onScan,
  children,
}: AutoSkeletonProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const lastRectsRef = useRef<SkeletonRect[]>(EMPTY_RECTS);
  const onScanRef = useRef(onScan);
  const [rects, setRects] = useState<SkeletonRect[]>(EMPTY_RECTS);

  // Keep latest onScan callback without mutating refs during render (React Compiler safe).
  useIsomorphicLayoutEffect(() => {
    onScanRef.current = onScan;
  });

  const baseColor = themeOverrides?.baseColor;
  const highlightColor = themeOverrides?.highlightColor;
  const cardBackgroundColor = themeOverrides?.cardBackgroundColor;
  const cardBorderColor = themeOverrides?.cardBorderColor;
  const borderRadius = themeOverrides?.borderRadius;
  const animationDurationMs = themeOverrides?.animationDurationMs;

  const resolvedTheme = useMemo(() => {
    const overrides: Partial<SkeletonTheme> = {};
    if (baseColor !== undefined) overrides.baseColor = baseColor;
    if (highlightColor !== undefined) overrides.highlightColor = highlightColor;
    if (cardBackgroundColor !== undefined) overrides.cardBackgroundColor = cardBackgroundColor;
    if (cardBorderColor !== undefined) overrides.cardBorderColor = cardBorderColor;
    if (borderRadius !== undefined) overrides.borderRadius = borderRadius;
    if (animationDurationMs !== undefined) overrides.animationDurationMs = animationDurationMs;
    return resolveTheme(colorScheme, overrides);
  }, [
    colorScheme,
    baseColor,
    highlightColor,
    cardBackgroundColor,
    cardBorderColor,
    borderRadius,
    animationDurationMs,
  ]);

  const config = useMemo<SkeletonConfig>(
    () => ({
      loading,
      animation,
      theme: resolvedTheme,
      minLineHeight: 12,
      defaultLines,
    }),
    [loading, animation, resolvedTheme, defaultLines],
  );

  const runScan = useCallback(() => {
    const contentEl = contentRef.current;
    if (!contentEl) return;
    const scanned = scanDomForSkeleton(contentEl, {
      defaultLines,
      defaultRadius: resolvedTheme.borderRadius,
    });
    if (areSkeletonRectsEqual(lastRectsRef.current, scanned)) {
      return;
    }
    lastRectsRef.current = scanned;
    setRects(scanned);
    onScanRef.current?.(scanned);
  }, [defaultLines, resolvedTheme.borderRadius]);

  // Synchronous layout scan, `inert` attribute management, style injection, and observers.
  useIsomorphicLayoutEffect(() => {
    const contentEl = contentRef.current;
    if (contentEl) {
      if (loading) {
        contentEl.setAttribute('inert', '');
      } else {
        contentEl.removeAttribute('inert');
      }
    }

    if (!loading) {
      if (lastRectsRef.current.length > 0) {
        lastRectsRef.current = EMPTY_RECTS;
        setRects((prev) => (prev.length === 0 ? prev : EMPTY_RECTS));
        onScanRef.current?.(EMPTY_RECTS);
      }
      return;
    }

    ensureSkeletonStyles();
    runScan();

    if (!contentEl || typeof window === 'undefined') return;

    let rafId: number | null = null;
    const scheduleScan = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        runScan();
      });
    };

    const rootEl = rootRef.current;
    const lastObservedSizes = new WeakMap<Element, { w: number; h: number }>();
    const contentRect = contentEl.getBoundingClientRect();
    lastObservedSizes.set(contentEl, { w: contentRect.width, h: contentRect.height });
    if (rootEl) {
      const rootRect = rootEl.getBoundingClientRect();
      lastObservedSizes.set(rootEl, { w: rootRect.width, h: rootRect.height });
    }

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver((entries) => {
            if (entries.length === 0) {
              scheduleScan();
              return;
            }
            let changed = false;
            for (const entry of entries) {
              const target = entry.target;
              const nextW = entry.contentRect.width;
              const nextH = entry.contentRect.height;
              const prev = lastObservedSizes.get(target);
              if (
                !prev ||
                Math.abs(prev.w - nextW) >= 0.5 ||
                Math.abs(prev.h - nextH) >= 0.5
              ) {
                lastObservedSizes.set(target, { w: nextW, h: nextH });
                changed = true;
              }
            }
            if (changed) {
              scheduleScan();
            }
          })
        : null;
    resizeObserver?.observe(contentEl);
    if (rootEl) {
      resizeObserver?.observe(rootEl);
    }

    const mutationObserver =
      typeof MutationObserver !== 'undefined'
        ? new MutationObserver(scheduleScan)
        : null;
    mutationObserver?.observe(contentEl, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['class', 'style', 'data-skeleton', 'data-skeleton-lines'],
    });
    // Watch root theme attribute changes (e.g. `.light` / `.dark` / `.warm` or `data-theme`)
    // so mid-loading `--radius` and chrome changes trigger a diffed rescan.
    if (document.documentElement && document.documentElement !== contentEl) {
      mutationObserver?.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['class', 'data-theme', 'style'],
      });
    }

    let disposed = false;
    const fonts = document.fonts;
    if (fonts?.ready && fonts.status !== 'loaded') {
      fonts.ready.then(() => {
        if (!disposed) scheduleScan();
      });
    }

    contentEl.addEventListener('transitionend', scheduleScan);
    contentEl.addEventListener('load', scheduleScan, true);
    window.addEventListener('resize', scheduleScan);

    return () => {
      disposed = true;
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
      resizeObserver?.disconnect();
      mutationObserver?.disconnect();
      contentEl.removeEventListener('transitionend', scheduleScan);
      contentEl.removeEventListener('load', scheduleScan, true);
      window.removeEventListener('resize', scheduleScan);
    };
  }, [loading, runScan]);

  const themeVars = useMemo(
    () =>
      ({
        position: 'relative',
        '--autoskel-base': resolvedTheme.baseColor,
        '--autoskel-highlight': resolvedTheme.highlightColor,
        '--autoskel-card-bg': resolvedTheme.cardBackgroundColor,
        '--autoskel-card-border': resolvedTheme.cardBorderColor,
        '--autoskel-duration': `${resolvedTheme.animationDurationMs}ms`,
      }) as CSSProperties,
    [resolvedTheme],
  );

  const mergedRootStyle = useMemo(
    () => (style ? { ...themeVars, ...style } : themeVars),
    [themeVars, style],
  );

  const animClass =
    animation === 'shimmer'
      ? 'autoskel-shimmer'
      : animation === 'pulse'
        ? 'autoskel-pulse'
        : '';

  const rootClassName = className ? `autoskel-root ${className}` : 'autoskel-root';

  return (
    <SkeletonProvider value={config}>
      <div
        ref={rootRef}
        className={rootClassName}
        style={mergedRootStyle}
        data-autoskel-loading={loading ? 'true' : 'false'}
        aria-busy={loading ? 'true' : undefined}
        role={loading ? 'status' : undefined}
        aria-label={loading ? ariaLabel : undefined}
      >
        <div
          ref={contentRef}
          className={loading ? 'autoskel-content-hidden' : undefined}
          style={loading ? HIDDEN_CONTENT_STYLE : undefined}
          aria-hidden={loading ? 'true' : undefined}
        >
          {children}
        </div>

        {loading && <SkeletonOverlay rects={rects} animClass={animClass} />}
      </div>
    </SkeletonProvider>
  );
}
