import type { SkeletonRect } from '@rizrmdhn/autoskel-core/utils';
import { KEEP_SELECTOR } from './cover.js';
import { round2 } from './surface.js';

/** The bones of real content, without any of its text. */
interface RememberedLayout {
  rects: SkeletonRect[];
  height: number;
  /** Top and bottom margins of the content that stick out of it. A fixed height would lose them. */
  margins: [number, number];
  /** Of the content and of the window: either one can switch to another breakpoint. */
  width: number;
  viewport: number;
  /** Cards keep their computed colors, so each color scheme has its own layout. */
  palette: string;
}

const PREFIX = 'autoskel-layout:';
/** Three widths in two color schemes. */
const MAX_LAYOUTS = 6;
/** More would fill `localStorage`, and are hardly all on the screen. */
const MAX_RECTS = 500;
/** A scrollbar that is only there with the real content makes it this much narrower. */
const WIDTH_TOLERANCE = 24;
/** Images and fonts still move the content around just after loading. */
const SETTLE_MS = 500;

/** Newest first. Also keeps them when the browser blocks or has no space in `localStorage`. */
const known = new Map<string, RememberedLayout[]>();

function readLayouts(name: string): RememberedLayout[] {
  let layouts = known.get(name);
  if (!layouts) {
    try {
      const stored: unknown = JSON.parse(localStorage.getItem(PREFIX + name) ?? '[]');
      layouts = Array.isArray(stored) ? stored.filter(isLayout) : [];
    } catch {
      layouts = [];
    }
    known.set(name, layouts);
  }
  return layouts;
}

function isLayout(value: Partial<RememberedLayout> | null): value is RememberedLayout {
  return (
    typeof value?.height === 'number' &&
    Array.isArray(value.margins) &&
    Array.isArray(value.rects) &&
    value.rects.every((rect) => typeof rect?.x === 'number' && typeof rect.width === 'number')
  );
}

function readPalette(content: Element): string {
  const { color, colorScheme } = window.getComputedStyle(content);
  const themes = [document.documentElement, document.body].map(
    (el) => `${el.classList.contains('dark')} ${el.getAttribute('data-theme')}`,
  );
  const isDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  return [color, colorScheme, ...themes, isDark].join('|');
}

type Space = Pick<RememberedLayout, 'width' | 'viewport' | 'palette'>;

function isSameSpace(a: RememberedLayout, b: Space, by = 0): boolean {
  return (
    a.palette === b.palette &&
    Math.abs(a.width - b.width) <= by &&
    Math.abs(a.viewport - b.viewport) <= by
  );
}

function readSpace(content: Element) {
  const { width, height } = content.getBoundingClientRect();
  return { width, height, viewport: window.innerWidth, palette: readPalette(content) };
}

/** What the content looked like the last time, in about the same space. */
export function findLayout(name: string, content: Element): RememberedLayout | undefined {
  const layouts = readLayouts(name);
  if (layouts.length === 0) return undefined;
  const space = readSpace(content);
  return (
    layouts.find((layout) => isSameSpace(layout, space)) ??
    layouts.find((layout) => isSameSpace(layout, space, WIDTH_TOLERANCE))
  );
}

/** Gives the content the space it will take, whatever is in it now. Without a layout, its own. */
export function reserveSpace({ style }: HTMLElement, layout: RememberedLayout | undefined): void {
  const height = layout ? `${layout.height}px` : '';
  const margin = layout ? `${layout.margins[0]}px 0px ${layout.margins[1]}px` : '';
  if (style.height === height && style.margin === margin) return;
  style.height = height;
  style.margin = margin;
  // Not `hidden`, which would add the margins of the sample data to these.
  style.overflow = layout ? 'clip' : '';
}

/** `flow-root` keeps the margins inside, so they are what it adds. */
function readMargins(content: HTMLElement): [number, number] {
  const first = content.firstElementChild;
  if (!first) return [0, 0];
  const read = () => {
    const { top, height } = content.getBoundingClientRect();
    return { height, offset: first.getBoundingClientRect().top - top };
  };
  const before = read();
  content.style.display = 'flow-root';
  const after = read();
  content.style.display = '';
  const top = round2(after.offset - before.offset);
  return [top, round2(after.height - before.height - top)];
}

/**
 * Measures the real content once it has settled, and again when it has another size. It waits until
 * the browser has nothing else to do.
 */
export function recordLayout(
  name: string,
  content: HTMLElement,
  scan: () => SkeletonRect[],
): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let idle: number | undefined;
  let lastWidth = -1;
  let lastHeight = -1;

  const record = () => {
    // Shows sample data, or cannot be drawn from a list of bones.
    if (content.querySelector(KEEP_SELECTOR)) return;
    // A skeleton inside or around it is still loading, so some of this is sample data.
    if (
      content.querySelector('.autoskel-overlay') ||
      content.closest('[data-autoskel-loading="true"]')
    ) {
      return schedule();
    }
    const space = readSpace(content);
    if (space.width === lastWidth && space.height === lastHeight) return;
    lastWidth = space.width;
    lastHeight = space.height;

    const rects = scan();
    if (rects.length === 0 || rects.length > MAX_RECTS) return;
    const others = readLayouts(name).filter((layout) => !isSameSpace(layout, space));
    const layouts = [{ ...space, margins: readMargins(content), rects }, ...others].slice(0, MAX_LAYOUTS);
    known.set(name, layouts);
    try {
      localStorage.setItem(PREFIX + name, JSON.stringify(layouts));
    } catch {
      // Full or blocked. It is still known until the page is closed.
    }
  };
  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(() => {
      // Safari has no `requestIdleCallback`.
      if (typeof requestIdleCallback === 'function') idle = requestIdleCallback(record);
      else record();
    }, SETTLE_MS);
  }

  schedule();
  const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(schedule);
  observer?.observe(content);
  return () => {
    clearTimeout(timer);
    if (idle !== undefined) cancelIdleCallback(idle);
    observer?.disconnect();
  };
}
