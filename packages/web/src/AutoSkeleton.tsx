import {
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
  resolveTheme,
  SkeletonProvider,
  type SkeletonAnimation,
  type SkeletonColorScheme,
  type SkeletonConfig,
  type SkeletonRect,
  type SkeletonTheme,
} from '@autoskel/core';
import { scanDomForSkeleton } from './scanner.js';
import { ensureSkeletonStyles } from './styles.js';

export interface AutoSkeletonProps {
  loading: boolean;
  animation?: SkeletonAnimation;
  colorScheme?: SkeletonColorScheme;
  theme?: Partial<SkeletonTheme>;
  defaultLines?: number;
  className?: string;
  style?: CSSProperties;
  ariaLabel?: string;
  /** Callback fired after every DOM scan (useful for tests and layout inspectors) */
  onScan?: (rects: SkeletonRect[]) => void;
  children: ReactNode;
}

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
  const [rects, setRects] = useState<SkeletonRect[]>([]);
  const onScanRef = useRef(onScan);
  onScanRef.current = onScan;

  const resolvedTheme = useMemo(
    () => resolveTheme(colorScheme, themeOverrides),
    [colorScheme, themeOverrides],
  );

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
    setRects(scanned);
    onScanRef.current?.(scanned);
  }, [defaultLines, resolvedTheme.borderRadius]);

  // Inject keyframes & classes once on client
  useEffect(() => {
    if (loading) {
      ensureSkeletonStyles();
    }
  }, [loading]);

  // Set DOM `inert` property safely across React 18/19 type versions
  useEffect(() => {
    const el = contentRef.current;
    if (!el) return;
    if (loading) {
      el.setAttribute('inert', '');
    } else {
      el.removeAttribute('inert');
    }
  }, [loading]);

  // Initial synchronous layout scan + observers for responsive resizing / DOM changes / fonts
  useLayoutEffect(() => {
    if (!loading) {
      setRects([]);
      return;
    }

    ensureSkeletonStyles();
    runScan();

    const contentEl = contentRef.current;
    if (!contentEl || typeof window === 'undefined') return;

    let rafId: number | null = null;
    const scheduleScan = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        runScan();
      });
    };

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(scheduleScan)
        : null;
    resizeObserver?.observe(contentEl);
    const rootEl = rootRef.current;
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

    let disposed = false;
    const fonts = document.fonts;
    if (fonts?.ready) {
      fonts.ready.then(() => {
        if (!disposed) scheduleScan();
      });
    }

    rootEl?.addEventListener('transitionend', scheduleScan);
    contentEl.addEventListener('load', scheduleScan, true);
    window.addEventListener('resize', scheduleScan);

    return () => {
      disposed = true;
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
      resizeObserver?.disconnect();
      mutationObserver?.disconnect();
      rootEl?.removeEventListener('transitionend', scheduleScan);
      contentEl.removeEventListener('load', scheduleScan, true);
      window.removeEventListener('resize', scheduleScan);
    };
  }, [loading, runScan]);

  const themeVars = useMemo(
    () =>
      ({
        '--autoskel-base': resolvedTheme.baseColor,
        '--autoskel-highlight': resolvedTheme.highlightColor,
        '--autoskel-card-bg': resolvedTheme.cardBackgroundColor,
        '--autoskel-card-border': resolvedTheme.cardBorderColor,
        '--autoskel-duration': `${resolvedTheme.animationDurationMs}ms`,
      }) as CSSProperties,
    [resolvedTheme],
  );

  const animClass =
    animation === 'shimmer'
      ? 'autoskel-shimmer'
      : animation === 'pulse'
        ? 'autoskel-pulse'
        : '';

  const rootClassName = ['autoskel-root', className].filter(Boolean).join(' ');

  return (
    <SkeletonProvider value={config}>
      <div
        ref={rootRef}
        className={rootClassName}
        style={{ ...themeVars, ...style }}
        data-autoskel-loading={loading ? 'true' : 'false'}
        aria-busy={loading ? 'true' : undefined}
        role={loading ? 'status' : undefined}
        aria-label={loading ? ariaLabel : undefined}
      >
        <div
          ref={contentRef}
          className={loading ? 'autoskel-content-hidden' : undefined}
          aria-hidden={loading ? 'true' : undefined}
        >
          {children}
        </div>

        {loading && (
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
                  className={['autoskel-bone', animClass].filter(Boolean).join(' ')}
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
        )}
      </div>
    </SkeletonProvider>
  );
}
