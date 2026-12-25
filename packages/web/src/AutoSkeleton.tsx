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
  SkeletonProvider,
  useLoadedEffect,
  useSkeletonTiming,
  useStableTheme,
  watchSkeleton,
  type SkeletonAnimation,
  type SkeletonColorScheme,
  type SkeletonConfig,
  type SkeletonRect,
  type SkeletonSurface,
  type SkeletonTheme,
} from '@rizrmdhn/autoskel-core';
import { announce } from './announce.js';
import { createContentCover, type ContentCover } from './cover.js';
import { useWithDefaults } from './defaults.js';
import { warnAboutKeptPlaceholders, warnAboutMissingStyles } from './dev.js';
import { findLayout, recordLayout, reserveSpace } from './layout.js';
import { observeContent } from './observe.js';
import { scanDomForSkeleton } from './scanner.js';
import { ensureSkeletonStyles } from './styles.js';
import { createSweeps } from './sweep.js';
import { readCustomColors, resolveWebTheme } from './theme.js';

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
  animation: SkeletonAnimation;
  boneComponent?: ComponentType<{ style?: CSSProperties }>;
  /** Draw every card in the theme's color instead of its own. */
  themedBackground: boolean;
  themedBorder: boolean;
}

const SkeletonOverlay = memo(function SkeletonOverlay({
  waiting,
  fadeDuration,
  rects,
  animation,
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
  const isPulse = animation === 'pulse' && !Bone;
  const cards = rects.filter((rect) => rect.role === 'card');
  const bones = rects.filter((rect) => rect.role !== 'card');
  const sweeps = animation === 'shimmer' && !Bone ? createSweeps(bones) : [];

  return (
    <div
      className={overlayClass}
      style={fadeDuration === null ? undefined : { animationDuration: `${fadeDuration}ms` }}
      aria-hidden="true"
    >
      {cards.map((rect) => {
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
      })}
      <div className={isPulse ? 'autoskel-bones autoskel-pulse' : 'autoskel-bones'}>
        {bones.map((rect) => {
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
              className="autoskel-bone"
              data-skeleton-role={rect.role}
              style={boneStyle}
            />
          );
        })}
        {sweeps.map(({ highlightColor, clipPath }) => (
          <div
            key={highlightColor ?? ''}
            className="autoskel-shimmer"
            style={
              {
                clipPath,
                ...(highlightColor && { '--autoskel-highlight': highlightColor }),
              } as CSSProperties
            }
          />
        ))}
      </div>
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
  /**
   * A name for this content. The skeleton then looks like the real content did the last time, and
   * keeps the same height. Only sizes and colors are stored, in `localStorage`. Sample data is still
   * used when nothing is known yet, for example on the first visit.
   */
  remember?: string;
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
  /**
   * Announced by screen readers when loading ends, for example `Orders loaded`. Nothing is announced
   * without it, or when the whole component is removed instead, such as a Suspense fallback.
   */
  loadedMessage?: string;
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
    remember,
    animation = 'shimmer',
    boneComponent,
    colorScheme = 'light',
    theme,
    defaultLines = 1,
    className,
    style,
    ariaLabel = 'Loading content',
    loadedMessage,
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
  useState(warnAboutMissingStyles);

  // Keep latest onScan callback without mutating refs during render (React Compiler safe).
  useIsomorphicLayoutEffect(() => {
    onScanRef.current = onScan;
  });

  const themeOverrides = useStableTheme(theme);
  const resolvedTheme = useMemo(
    () => resolveWebTheme(colorScheme, themeOverrides),
    [colorScheme, themeOverrides],
  );
  const { keepBoneColor, themedBackground, themedBorder } = readCustomColors(themeOverrides);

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

  const scanContent = useCallback(
    (contentEl: HTMLElement, shadowRoots?: Set<ShadowRoot>) =>
      scanDomForSkeleton(contentEl, {
        defaultLines,
        defaultRadius: resolvedTheme.borderRadius,
        boneColor: themedBackground ? undefined : window.getComputedStyle(contentEl).outlineColor,
        keepBoneColor,
        openElements: coverRef.current?.open,
        shadowRoots,
      }),
    // `baseColor` is read through the computed style above.
    [defaultLines, resolvedTheme.borderRadius, resolvedTheme.baseColor, themedBackground, keepBoneColor],
  );

  const runScan = useCallback((shadowRoots: Set<ShadowRoot>) => {
    const contentEl = contentRef.current;
    if (!contentEl) return;
    // Kept content is somewhere else in the sample than in the real content.
    const canRemember = remember !== undefined && !coverRef.current?.open.size;
    const layout = canRemember ? findLayout(remember, contentEl) : undefined;
    if (remember !== undefined) reserveSpace(contentEl, layout);
    const scanned = layout?.rects ?? scanContent(contentEl, shadowRoots);
    if (areSkeletonRectsEqual(lastRectsRef.current, scanned)) {
      return;
    }
    lastRectsRef.current = scanned;
    setRects(scanned);
    onScanRef.current?.(scanned);
  }, [remember, scanContent]);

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
    const shadowRoots = new Set<ShadowRoot>();
    const scan = () => runScan(shadowRoots);
    scan();
    const stopWatching = watchSkeleton({
      platform: 'react',
      // With `remember`, leaving out the sample data is a choice.
      isEmpty: () =>
        remember === undefined && lastRectsRef.current.length === 0 && cover.open.size === 0,
      element: contentEl,
    });

    const observer = observeContent({
      content: contentEl,
      container: rootRef.current,
      cover,
      coverContent,
      scan,
      shadowRoots,
    });

    return () => {
      stopWatching();
      observer.disconnect();
      cover.clear();
      coverRef.current = null;
      if (remember !== undefined) reserveSpace(contentEl, undefined);
    };
  }, [loading, fading, remember, runScan]);

  useEffect(() => {
    const contentEl = contentRef.current;
    if (loading || remember === undefined || !contentEl) return;
    return recordLayout(remember, contentEl, () => {
      // Resolves the bone color, as `LOADING_CONTENT_STYLE` does while loading.
      contentEl.style.outlineColor = 'var(--autoskel-base)';
      const scanned = scanContent(contentEl);
      contentEl.style.outlineColor = '';
      return scanned;
    });
  }, [loading, remember, scanContent]);

  useEffect(() => {
    if (loading && rootRef.current) {
      warnAboutKeptPlaceholders(children, rootRef.current, AutoSkeleton);
    }
  }, [loading, children]);

  useLoadedEffect(loading, () => {
    if (loadedMessage && rootRef.current) return announce(rootRef.current, loadedMessage);
  });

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
            animation={animation}
            boneComponent={boneComponent}
            themedBackground={themedBackground}
            themedBorder={themedBorder}
          />
        )}
      </div>
    </SkeletonProvider>
  );
}
