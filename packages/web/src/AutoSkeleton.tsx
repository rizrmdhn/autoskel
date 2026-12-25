'use client';

import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
  type CSSProperties,
  type ReactNode,
} from 'react';
import {
  areSkeletonRectsEqual,
  SHADCN_THEME,
  SkeletonProvider,
  useSkeletonTiming,
  watchForEmptySkeleton,
  type SkeletonAnimation,
  type SkeletonColorScheme,
  type SkeletonConfig,
  type SkeletonRect,
  type SkeletonSurface,
  type SkeletonTheme,
} from '@rizrmdhn/autoskel-core';
import {
  changesCover,
  createContentCover,
  createKeptObserver,
  isInsideKept,
  isRelevantMutation,
  type ContentCover,
} from './cover.js';
import { useWithDefaults } from './defaults.js';
import { warnAboutKeptPlaceholders } from './dev.js';
import { scanDomForSkeleton } from './scanner.js';
import { ensureSkeletonStyles } from './styles.js';
import { resolveWebTheme } from './theme.js';

const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;

const HIDDEN_CONTENT_STYLE: CSSProperties = {
  opacity: 0,
  pointerEvents: 'none',
  userSelect: 'none',
  WebkitUserSelect: 'none',
};

/** Lets the scan read the bone color with `var()` and `color-mix()` resolved. Never visible. */
const LOADING_CONTENT_STYLE: CSSProperties = {
  ...HIDDEN_CONTENT_STYLE,
  outlineStyle: 'none',
  outlineColor: 'var(--autoskel-base)',
};

const EMPTY_RECTS: SkeletonRect[] = [];

interface SkeletonOverlayProps {
  waiting: boolean;
  /** Milliseconds, or `null` while not fading out. */
  fadeDuration: number | null;
  rects: SkeletonRect[];
  animClass: string;
  boneComponent?: ComponentType<{ style?: CSSProperties }>;
  /** Draw every card in the theme's color instead of its own. */
  themedBackground: boolean;
  themedBorder: boolean;
}

const SkeletonOverlay = memo(function SkeletonOverlay({
  waiting,
  fadeDuration,
  rects,
  animClass,
  boneComponent: Bone,
  themedBackground,
  themedBorder,
}: SkeletonOverlayProps) {
  const surfaceStyle = (surface: SkeletonSurface, isFrame = false): CSSProperties => ({
    ...((!themedBackground || isFrame) && {
      backgroundColor: surface.backgroundColor,
      backgroundImage: surface.backgroundImage,
    }),
    ...((!themedBorder || isFrame) && { borderColor: surface.borderColor }),
    borderWidth: surface.borderWidths?.map((width) => `${width}px`).join(' ') ?? 0,
  });

  let overlayClass = 'autoskel-overlay';
  if (waiting) overlayClass += ' autoskel-waiting';
  if (fadeDuration !== null) overlayClass += ' autoskel-fading';

  return (
    <div
      className={overlayClass}
      style={fadeDuration === null ? undefined : { animationDuration: `${fadeDuration}ms` }}
      aria-hidden="true"
    >
      {rects.map((rect) => {
        if (rect.role === 'card') {
          const [borderTop, , , borderLeft] = rect.borderWidths ?? [0, 0, 0, 0];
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
                ...surfaceStyle(rect, rect.isFrame),
                zIndex: rect.zIndex,
              }}
            >
              {rect.sections?.map((section, index) => (
                <div
                  key={index}
                  className="autoskel-card-section"
                  style={{
                    // Absolute children start inside the card's border.
                    left: section.x - borderLeft,
                    top: section.y - borderTop,
                    width: section.width,
                    height: section.height,
                    ...surfaceStyle(section),
                  }}
                />
              ))}
            </div>
          );
        }

        const boneStyle: CSSProperties = {
          left: rect.x,
          top: rect.y,
          width: rect.width,
          height: rect.height,
          borderRadius: rect.borderRadius,
          zIndex: rect.zIndex,
          ...(rect.backgroundColor && { backgroundColor: rect.backgroundColor }),
          ...(rect.highlightColor && { '--autoskel-highlight': rect.highlightColor }),
        };

        if (Bone) {
          return (
            <Bone
              key={rect.id}
              data-skeleton-role={rect.role}
              style={{ position: 'absolute', boxSizing: 'border-box', ...boneStyle }}
            />
          );
        }

        return (
          <div
            key={rect.id}
            className={animClass ? `autoskel-bone ${animClass}` : 'autoskel-bone'}
            data-skeleton-role={rect.role}
            style={boneStyle}
          />
        );
      })}
    </div>
  );
});

export interface AutoSkeletonProps {
  /** Show the skeleton instead of the content. */
  loading: boolean;
  /** Milliseconds to wait before drawing bones, so fast loads show none. @default 0 */
  delay?: number;
  /** Milliseconds a skeleton stays once drawn, so it does not flash. @default 0 */
  minDuration?: number;
  /** Milliseconds the skeleton takes to fade out over the content. @default 0 */
  fadeDuration?: number;
  /** @default 'shimmer' */
  animation?: SkeletonAnimation;
  /**
   * Draws each bone instead of the built-in one, e.g. shadcn/ui's `Skeleton`. It must pass
   * `style` to its element, and brings its own color and animation: `animation` is ignored.
   */
  boneComponent?: ComponentType<{ style?: CSSProperties }>;
  /**
   * Preset that `theme` builds on. `auto` follows the CSS `color-scheme` of the page.
   * @default 'light'
   */
  colorScheme?: SkeletonColorScheme | 'auto';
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
export function AutoSkeleton(props: AutoSkeletonProps) {
  const {
    loading: requestedLoading,
    delay = 0,
    minDuration = 0,
    fadeDuration = 0,
    animation = 'shimmer',
    boneComponent,
    colorScheme = 'light',
    theme: themeOverrides,
    defaultLines = 1,
    className,
    style,
    ariaLabel = 'Loading content',
    onScan,
    children,
  } = useWithDefaults(props);
  const timing = useSkeletonTiming(requestedLoading, delay, minDuration, fadeDuration);
  const { active: loading, waiting, fading } = timing;
  const rootRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const coverRef = useRef<ContentCover | null>(null);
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

  // SHADCN_THEME only names the defaults, so a tinted shadcn card still keeps its color.
  const themedBackground =
    cardBackgroundColor !== undefined && cardBackgroundColor !== SHADCN_THEME.cardBackgroundColor;
  const themedBorder =
    cardBorderColor !== undefined && cardBorderColor !== SHADCN_THEME.cardBorderColor;

  const themedBones = baseColor !== undefined && baseColor !== SHADCN_THEME.baseColor;

  const resolvedTheme = useMemo(() => {
    const overrides: Partial<SkeletonTheme> = {};
    if (baseColor !== undefined) overrides.baseColor = baseColor;
    if (highlightColor !== undefined) overrides.highlightColor = highlightColor;
    if (cardBackgroundColor !== undefined) overrides.cardBackgroundColor = cardBackgroundColor;
    if (cardBorderColor !== undefined) overrides.cardBorderColor = cardBorderColor;
    if (borderRadius !== undefined) overrides.borderRadius = borderRadius;
    if (animationDurationMs !== undefined) overrides.animationDurationMs = animationDurationMs;
    return resolveWebTheme(colorScheme, overrides);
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
      boneColor: themedBackground ? undefined : window.getComputedStyle(contentEl).outlineColor,
      keepBoneColor: themedBones,
      openElements: coverRef.current?.open,
    });
    if (areSkeletonRectsEqual(lastRectsRef.current, scanned)) {
      return;
    }
    lastRectsRef.current = scanned;
    setRects(scanned);
    onScanRef.current?.(scanned);
    // `baseColor` is read through the computed style above.
  }, [defaultLines, resolvedTheme.borderRadius, resolvedTheme.baseColor, themedBackground, themedBones]);

  // Synchronous layout scan, `inert` attribute management, style injection, and observers.
  useIsomorphicLayoutEffect(() => {
    const contentEl = contentRef.current;
    if (!loading) {
      contentEl?.removeAttribute('inert');
      if (lastRectsRef.current.length > 0) {
        lastRectsRef.current = EMPTY_RECTS;
        onScanRef.current?.(EMPTY_RECTS);
      }
      if (!fading) setRects((prev) => (prev.length === 0 ? prev : EMPTY_RECTS));
      return;
    }

    if (!contentEl || typeof window === 'undefined') return;

    ensureSkeletonStyles();
    // Bones of an unfinished fade. The scan below replaces them in the same render.
    if (lastRectsRef.current.length === 0) {
      setRects((prev) => (prev.length === 0 ? prev : EMPTY_RECTS));
    }
    const cover = createContentCover(contentEl);
    coverRef.current = cover;
    // Either mark ends the CSS-only skeleton of server-rendered markup, before the first scan.
    const coverContent = () => {
      cover.sync();
      if (cover.open.size > 0) {
        contentEl.removeAttribute('inert');
        contentEl.removeAttribute('aria-hidden');
      } else {
        contentEl.setAttribute('inert', '');
        contentEl.setAttribute('aria-hidden', 'true');
      }
    };
    coverContent();
    runScan();
    const stopWatching = watchForEmptySkeleton({
      platform: 'react',
      isEmpty: () => lastRectsRef.current.length === 0 && cover.open.size === 0,
      element: contentEl,
    });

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
              if (!prev) {
                // First report of kept content, which was just measured.
                lastObservedSizes.set(target, { w: nextW, h: nextH });
              } else if (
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

    const observeKept = createKeptObserver(contentEl, resizeObserver);
    observeKept();

    const mutationObserver =
      typeof MutationObserver !== 'undefined'
        ? new MutationObserver((records) => {
            let relevant = records;
            if (cover.open.size > 0) {
              relevant = records.filter((record) => isRelevantMutation(record, contentEl));
              if (relevant.length === 0) return;
            }
            if (relevant.some(changesCover)) {
              coverContent();
              observeKept();
            }
            scheduleScan();
          })
        : null;
    mutationObserver?.observe(contentEl, {
      childList: true,
      subtree: true,
      characterData: true,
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
    if (document.body) {
      mutationObserver?.observe(document.body, {
        attributes: true,
        attributeFilter: ['class', 'data-theme'],
      });
    }
    // Cards keep their computed colors, so read them again when the system theme changes.
    const darkQuery = window.matchMedia?.('(prefers-color-scheme: dark)');
    darkQuery?.addEventListener?.('change', scheduleScan);

    let disposed = false;
    const fonts = document.fonts;
    if (fonts?.ready && fonts.status !== 'loaded') {
      fonts.ready.then(() => {
        if (!disposed) scheduleScan();
      });
    }

    const onContentEvent = (event: Event) => {
      if (cover.open.size > 0 && isInsideKept(event.target as Node, contentEl, false)) return;
      scheduleScan();
    };
    contentEl.addEventListener('transitionend', onContentEvent);
    contentEl.addEventListener('load', onContentEvent, true);
    window.addEventListener('resize', scheduleScan);

    return () => {
      disposed = true;
      stopWatching();
      cover.clear();
      coverRef.current = null;
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
      resizeObserver?.disconnect();
      mutationObserver?.disconnect();
      darkQuery?.removeEventListener?.('change', scheduleScan);
      contentEl.removeEventListener('transitionend', onContentEvent);
      contentEl.removeEventListener('load', onContentEvent, true);
      window.removeEventListener('resize', scheduleScan);
    };
  }, [loading, fading, runScan]);

  useEffect(() => {
    if (loading && rootRef.current) {
      warnAboutKeptPlaceholders(children, rootRef.current, AutoSkeleton);
    }
  }, [loading, children]);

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
          className={
            loading
              ? animation === 'none'
                ? 'autoskel-content-hidden'
                : 'autoskel-content-hidden autoskel-content-animated'
              : undefined
          }
          style={loading ? LOADING_CONTENT_STYLE : undefined}
          aria-hidden={loading ? 'true' : undefined}
        >
          {children}
        </div>

        {(loading || fading) && (
          <SkeletonOverlay
            waiting={waiting}
            fadeDuration={fading ? fadeDuration : null}
            rects={rects}
            animClass={animClass}
            boneComponent={boneComponent}
            themedBackground={themedBackground}
            themedBorder={themedBorder}
          />
        )}
      </div>
    </SkeletonProvider>
  );
}
