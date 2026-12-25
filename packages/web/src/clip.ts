import { round2 } from '@rizrmdhn/autoskel-core/utils';

/** The visible part of a scroll container, relative to the scanned element. */
export interface Clip {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** What is left of `outer` inside an element with this style, which may cut off its content. */
export function clipByOverflow(outer: Clip | null, style: CSSStyleDeclaration, box: Box): Clip | null {
  const { overflowX, display } = style;
  if (!overflowX || overflowX === 'visible') return outer;
  // These have no box of their own to cut anything off.
  if (display === 'inline' || display === 'contents') return outer;

  // Only `clip` can leave the other axis visible.
  const isOnlyX = overflowX === 'clip' && style.overflowY === 'visible';
  const own: Clip = {
    left: box.x,
    top: isOnlyX ? -Infinity : box.y,
    right: box.x + box.width,
    bottom: isOnlyX ? Infinity : box.y + box.height,
  };
  if (!outer) return own;
  return {
    left: Math.max(own.left, outer.left),
    top: Math.max(own.top, outer.top),
    right: Math.min(own.right, outer.right),
    bottom: Math.min(own.bottom, outer.bottom),
  };
}

/** The visible part of `box`, or `null` when less than `minSize` pixels are left of it. */
export function cutBox<T extends Box>(box: T, clip: Clip | null, minSize: number): T | null {
  if (!clip) return box;
  const x = Math.max(box.x, clip.left);
  const y = Math.max(box.y, clip.top);
  const width = Math.min(box.x + box.width, clip.right) - x;
  const height = Math.min(box.y + box.height, clip.bottom) - y;
  if (width < minSize || height < minSize) return null;
  if (width === box.width && height === box.height) return box;
  return { ...box, x, y, width: round2(width), height: round2(height) };
}

/**
 * Nothing of the element can be seen. A carousel moves its track out of view while the slides that
 * overflow it stay visible, so elements with overflowing content do not count.
 */
export function isOutOfView(el: Element, box: Box, clip: Clip): boolean {
  return (
    (box.x >= clip.right ||
      box.y >= clip.bottom ||
      box.x + box.width <= clip.left ||
      box.y + box.height <= clip.top) &&
    el.scrollWidth <= el.clientWidth &&
    el.scrollHeight <= el.clientHeight
  );
}
