import {
  areSkeletonRectsEqual,
  watchSkeleton,
  type SkeletonAnimation,
  type SkeletonColorScheme,
  type SkeletonRect,
  type SkeletonSurface,
  type SkeletonTheme,
} from '@rizrmdhn/autoskel-core/utils';
import { createContentCover } from './cover.js';
import { observeContent } from './observe.js';
import { scanDomForSkeleton } from './scanner.js';
import { ensureSkeletonStyles } from './styles.js';
import { createSweeps } from './sweep.js';
import { readCustomColors, resolveWebTheme } from './theme.js';

export { DEFAULT_DARK_THEME, DEFAULT_LIGHT_THEME, SHADCN_THEME } from '@rizrmdhn/autoskel-core/utils';
export type {
  SkeletonAnimation,
  SkeletonColorScheme,
  SkeletonRect,
  SkeletonTheme,
} from '@rizrmdhn/autoskel-core/utils';

export interface CreateSkeletonOptions {
  /** Milliseconds to wait before drawing bones, so fast loads show none. @default 0 */
  delay?: number;
  /** Milliseconds a skeleton stays once drawn, so it does not flash. @default 0 */
  minDuration?: number;
  /** Milliseconds the skeleton takes to fade out over the content. @default 0 */
  fadeDuration?: number;
  /** @default 'shimmer' */
  animation?: SkeletonAnimation;
  /**
   * Preset that `theme` builds on. `auto` follows the CSS `color-scheme` of the page.
   * @default 'light'
   */
  colorScheme?: SkeletonColorScheme | 'auto';
  /** Overrides on top of the preset. With shadcn/ui, use `SHADCN_THEME`. */
  theme?: Partial<SkeletonTheme>;
  /** Lines to draw for text elements that are empty. @default 1 */
  defaultLines?: number;
  /** Announced by screen readers while loading. @default 'Loading content' */
  ariaLabel?: string;
  /** Called after every scan whose result changed, and with an empty list on `stop()`. */
  onScan?: (rects: SkeletonRect[]) => void;
}

export interface Skeleton {
  /** Hide the content and draw the skeleton over it. Does nothing if already started. */
  start(): void;
  /**
   * Remove the skeleton and show the content, once `minDuration` has passed. Does nothing if
   * already stopped.
   */
  stop(): void;
}

/** Hides the content until `start()` or `stop()`, with a CSS rule from the page. */
const CLOAK_ATTR = 'data-autoskel-cloak';
const OVERLAY_CLASS = 'autoskel-overlay';
const WAITING_CLASS = 'autoskel-waiting';
const FADING_CLASS = 'autoskel-fading';

/** Ends the fade on an element at once. */
const fades = new WeakMap<HTMLElement, () => void>();

/** The skeleton running on each element, so a second one takes over instead of stacking. */
const running = new WeakMap<HTMLElement, { remove(): void }>();

/**
 * Draws a skeleton that matches the layout of an element's content, without React.
 *
 * The element needs sample content of a realistic length to measure. Replacing it
 * while loading is fine, the skeleton follows.
 *
 * ```ts
 * const skeleton = createSkeleton(document.querySelector('#profile'));
 * skeleton.start();
 * render(await fetchProfile());
 * skeleton.stop();
 * ```
 */
export function createSkeleton(
  element: HTMLElement | null,
  options: CreateSkeletonOptions = {},
): Skeleton {
  if (!element) {
    throw new TypeError('createSkeleton: the element was not found.');
  }
  const host = element;
  const { delay = 0, minDuration = 0, fadeDuration = 0 } = options;
  let mounted: MountedSkeleton | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  /** When the bones appeared, or `null` while `delay` holds them back. */
  let shownAt: number | null = null;

  const show = () => {
    shownAt = performance.now();
    mounted?.show();
  };
  const remove = (fadeMs = 0) => {
    clearTimeout(timer);
    if (!mounted) return;
    const { teardown } = mounted;
    mounted = null;
    running.delete(host);
    teardown(fadeMs);
  };

  const skeleton: Skeleton = {
    start() {
      host.removeAttribute(CLOAK_ATTR);
      if (mounted) {
        // Called again while `minDuration` delays the removal: keep the skeleton.
        if (shownAt !== null) clearTimeout(timer);
        return;
      }
      running.get(host)?.remove();
      fades.get(host)?.();
      running.set(host, { remove });
      shownAt = null;
      mounted = mountSkeleton(host, options, delay > 0);
      if (delay > 0) timer = setTimeout(show, delay);
      else show();
    },
    stop() {
      host.removeAttribute(CLOAK_ATTR);
      if (!mounted) return;
      const remaining = shownAt === null ? 0 : shownAt + minDuration - performance.now();
      // Without bones on screen there is nothing to fade.
      const fadeMs = shownAt === null ? 0 : fadeDuration;
      if (remaining <= 0) return remove(fadeMs);
      clearTimeout(timer);
      timer = setTimeout(remove, remaining, fadeMs);
    },
  };
  return skeleton;
}

interface MountedSkeleton {
  /** Draws the bones, if they were held back. */
  show(): void;
  /** Shows the content. The skeleton fades out over it for `fadeMs`. */
  teardown(fadeMs: number): void;
}

function mountSkeleton(
  host: HTMLElement,
  options: CreateSkeletonOptions,
  waiting: boolean,
): MountedSkeleton {
  const { animation = 'shimmer', colorScheme = 'light', theme, defaultLines = 1, onScan } = options;

  const resolvedTheme = resolveWebTheme(colorScheme, theme);
  const { keepBoneColor, themedBackground, themedBorder } = readCustomColors(theme);

  ensureSkeletonStyles();

  const overlay = document.createElement('div');
  overlay.className = OVERLAY_CLASS;
  overlay.classList.toggle(WAITING_CLASS, waiting);
  overlay.setAttribute('aria-hidden', 'true');
  overlay.setAttribute('data-skeleton', 'ignore');
  const boneLayer = document.createElement('div');
  boneLayer.className = animation === 'pulse' ? 'autoskel-bones autoskel-pulse' : 'autoskel-bones';
  overlay.append(boneLayer);
  const vars = {
    '--autoskel-base': resolvedTheme.baseColor,
    '--autoskel-highlight': resolvedTheme.highlightColor,
    '--autoskel-card-bg': resolvedTheme.cardBackgroundColor,
    '--autoskel-card-border': resolvedTheme.cardBorderColor,
    '--autoskel-duration': `${resolvedTheme.animationDurationMs}ms`,
    // Never visible: lets the scan read the bone color with `var()` resolved.
    'outline-color': 'var(--autoskel-base)',
  };
  for (const [name, value] of Object.entries(vars)) overlay.style.setProperty(name, value);

  const restoreAttributes = setAttributes(host, {
    'aria-busy': 'true',
    role: 'status',
    'aria-label': options.ariaLabel ?? 'Loading content',
  });
  const { position } = window.getComputedStyle(host);
  const isStatic = !position || position === 'static';
  const hostClasses = isStatic ? ['autoskel-host', 'autoskel-host-static'] : ['autoskel-host'];
  host.classList.add(...hostClasses);

  /** Runs again when the page replaces the content while loading. */
  function coverContent(): void {
    for (const child of Array.from(host.children)) {
      // A copy of the overlay, left by `innerHTML +=`.
      if (child !== overlay && child.classList.contains(OVERLAY_CLASS)) child.remove();
    }
    if (host.lastElementChild !== overlay) host.append(overlay);
    cover.sync();
  }
  const cover = createContentCover(host, { overlay, coverRoot: true });
  coverContent();

  let rects: SkeletonRect[] = [];
  const shadowRoots = new Set<ShadowRoot>();
  const scan = () => {
    // Rects start at the border edge of the host, absolute children inside its border.
    const { borderLeftWidth, borderTopWidth } = window.getComputedStyle(host);
    const left = host.scrollLeft - (parseFloat(borderLeftWidth) || 0);
    const top = host.scrollTop - (parseFloat(borderTopWidth) || 0);
    overlay.style.inset = `${top}px ${-host.scrollLeft}px ${-host.scrollTop}px ${left}px`;

    const scanned = scanDomForSkeleton(host, {
      defaultLines,
      defaultRadius: resolvedTheme.borderRadius,
      boneColor: themedBackground ? undefined : window.getComputedStyle(overlay).outlineColor,
      keepBoneColor,
      openElements: cover.open,
      shadowRoots,
    });
    if (areSkeletonRectsEqual(rects, scanned)) return;
    rects = scanned;
    drawRects(overlay, boneLayer, scanned, {
      isShimmer: animation === 'shimmer',
      themedBackground,
      themedBorder,
    });
    onScan?.(scanned);
  };
  scan();
  const stopWatching = watchSkeleton({
    platform: 'vanilla',
    isEmpty: () => rects.length === 0 && cover.open.size === 0,
    element: host,
  });

  const observer = observeContent({
    content: host,
    cover,
    coverContent,
    scan,
    shadowRoots,
    isOwnChange: ({ target, addedNodes, removedNodes }) =>
      overlay.contains(target) ||
      (addedNodes.length + removedNodes.length > 0 &&
        [...addedNodes, ...removedNodes].every((node) => node === overlay)),
    onMutation() {
      // Vue and others replace the whole `class` when one of their own classes changes.
      if (!hostClasses.every((name) => host.classList.contains(name))) {
        host.classList.add(...hostClasses);
      }
      return overlay.parentNode !== host;
    },
  });

  const teardown = (fadeMs: number) => {
    stopWatching();
    observer.disconnect();

    cover.clear();
    host.classList.remove('autoskel-host');
    restoreAttributes();
    const removeOverlay = () => {
      for (const child of Array.from(host.children)) {
        if (child.classList.contains(OVERLAY_CLASS)) child.remove();
      }
      host.classList.remove('autoskel-host-static');
      if (!host.classList.length) host.removeAttribute('class');
    };
    if (fadeMs > 0 && rects.length > 0) {
      if (isStatic) host.classList.add('autoskel-host-static');
      overlay.style.animationDuration = `${fadeMs}ms`;
      overlay.classList.add(FADING_CLASS);
      const endFade = () => {
        clearTimeout(fadeTimer);
        fades.delete(host);
        removeOverlay();
      };
      const fadeTimer = setTimeout(endFade, fadeMs);
      fades.set(host, endFade);
    } else {
      removeOverlay();
    }
    if (rects.length > 0) onScan?.([]);
  };
  return { show: () => overlay.classList.remove(WAITING_CLASS), teardown };
}

/** Sets attributes and returns a function that puts the previous values back. */
function setAttributes(el: Element, attributes: Record<string, string>): () => void {
  const previous = Object.keys(attributes).map((name) => [name, el.getAttribute(name)] as const);
  for (const [name, value] of Object.entries(attributes)) el.setAttribute(name, value);
  return () => {
    for (const [name, value] of previous) {
      if (value === null) el.removeAttribute(name);
      else el.setAttribute(name, value);
    }
  };
}

interface DrawOptions {
  isShimmer: boolean;
  /** Draw every card in the theme's color instead of its own. */
  themedBackground: boolean;
  themedBorder: boolean;
}

type InlineStyle = Record<string, string | number | undefined>;

/** The inline style each element was drawn with. */
const drawnStyles = new WeakMap<Element, string>();

/** Updates elements in place, so a rescan does not restart the shimmer. */
function drawRects(
  overlay: HTMLElement,
  boneLayer: HTMLElement,
  rects: SkeletonRect[],
  options: DrawOptions,
): void {
  const { isShimmer, themedBackground, themedBorder } = options;

  const surfaceStyle = (surface: SkeletonSurface, isFrame = false): InlineStyle => ({
    ...((!themedBackground || isFrame) && {
      'background-color': surface.backgroundColor,
      'background-image': surface.backgroundImage,
    }),
    ...((!themedBorder || isFrame) && { 'border-color': surface.borderColor }),
    'border-width': surface.borderWidths?.map((width) => `${width}px`).join(' ') ?? '0',
  });

  // The first child of the overlay is `boneLayer`, and the cards follow.
  let cardCount = 1;
  // The highlights come before the bones, so they stay the same elements when bones are added.
  let boneCount = 0;
  for (const { highlightColor, clipPath } of isShimmer ? createSweeps(rects) : []) {
    drawChild(boneLayer, boneCount++, 'autoskel-shimmer', {
      'clip-path': clipPath,
      '--autoskel-highlight': highlightColor,
    });
  }
  for (const rect of rects) {
    const isCard = rect.role === 'card';
    const parent = isCard ? overlay : boneLayer;
    const index = isCard ? cardCount++ : boneCount++;
    const el = drawChild(parent, index, isCard ? 'autoskel-card' : 'autoskel-bone', {
      ...boxStyle(rect, rect.x, rect.y),
      'border-radius':
        typeof rect.borderRadius === 'number' ? `${rect.borderRadius}px` : rect.borderRadius,
      'z-index': rect.zIndex,
      ...(isCard
        ? surfaceStyle(rect, rect.isFrame)
        : { 'background-color': rect.backgroundColor }),
    });
    if (el.getAttribute('data-skeleton-role') !== rect.role) {
      el.setAttribute('data-skeleton-role', rect.role);
    }

    const sections = (isCard && rect.sections) || [];
    if (sections.length > 0) {
      const [borderTop, , , borderLeft] = rect.borderWidths ?? [0, 0, 0, 0];
      sections.forEach((section, sectionIndex) => {
        drawChild(el, sectionIndex, 'autoskel-card-section', {
          // Absolute children start inside the card's border.
          ...boxStyle(section, section.x - borderLeft, section.y - borderTop),
          ...surfaceStyle(section),
        });
      });
    }
    trimChildren(el, sections.length);
  }
  trimChildren(overlay, cardCount);
  trimChildren(boneLayer, boneCount);
}

/** Leaves an element that would look the same alone, and writes to the others only once. */
function drawChild(
  parent: HTMLElement,
  index: number,
  className: string,
  style: InlineStyle,
): HTMLElement {
  const existing = parent.children[index] as HTMLElement | undefined;
  const el = existing ?? parent.appendChild(document.createElement('div'));
  if (el.className !== className) el.className = className;

  let css = '';
  for (const [name, value] of Object.entries(style)) {
    if (value !== undefined) css += `${name}:${value};`;
  }
  if (drawnStyles.get(el) !== css) {
    el.style.cssText = css;
    drawnStyles.set(el, css);
  }
  return el;
}

function trimChildren(parent: HTMLElement, length: number): void {
  while (parent.children.length > length) parent.lastElementChild?.remove();
}

function boxStyle(size: { width: number; height: number }, left: number, top: number): InlineStyle {
  return {
    left: `${left}px`,
    top: `${top}px`,
    width: `${size.width}px`,
    height: `${size.height}px`,
  };
}
