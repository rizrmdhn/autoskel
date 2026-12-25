import type { SkeletonRect, SkeletonSurface } from '@rizrmdhn/autoskel-core/utils';
import { createSweeps } from './sweep.js';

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
export function drawRects(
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
