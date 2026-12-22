import {
  hasCardChrome,
  mergeInlineTextRects,
  parseSkeletonRole,
  synthesizeTextLines,
  type RawTextRect,
  type SkeletonRect,
} from '@rizrmdhn/autoskel-core';

export interface ScanOptions {
  /** Fallback line count when an explicit text element is empty */
  defaultLines?: number;
  /** Minimum bone width/height in pixels */
  minSize?: number;
  /** Default corner radius used when computed radius is 0 on text bones */
  defaultRadius?: number;
}

const ELEMENT_NODE = 1;
const TEXT_NODE = 3;

const MEDIA_TAGS = new Set(['IMG', 'SVG', 'VIDEO', 'CANVAS', 'PICTURE', 'IFRAME']);
const CONTROL_TAGS = new Set(['BUTTON', 'INPUT', 'TEXTAREA', 'SELECT']);
const SHADCN_CONTROL_SLOTS = new Set([
  'button',
  'badge',
  'input',
  'textarea',
  'select-trigger',
  'checkbox',
  'switch',
  'slider',
  'progress',
  'tabs-trigger',
]);
const CONTAINER_TAGS = new Set([
  'DIV',
  'ARTICLE',
  'SECTION',
  'ASIDE',
  'LI',
  'HEADER',
  'FOOTER',
  'NAV',
  'MAIN',
  'FORM',
  'FIELDSET',
  'CARD',
]);
const INLINE_DISPLAYS = new Set(['inline', 'inline-block', 'inline-flex', 'inline-grid']);

/**
 * Scans a rendered DOM container using native browser layout (`getBoundingClientRect`,
 * `getComputedStyle`, and `Range.getClientRects`) so Tailwind CSS, Vanilla CSS,
 * CSS Modules, inline styles, and responsive breakpoints are supported with zero parsing.
 */
export function scanDomForSkeleton(
  container: HTMLElement,
  options: ScanOptions = {},
): SkeletonRect[] {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return [];
  }

  const minSize = options.minSize ?? 4;
  const defaultRadius = options.defaultRadius ?? 6;
  const containerRect = container.getBoundingClientRect();

  const cards: SkeletonRect[] = [];
  const bones: SkeletonRect[] = [];
  const rawTextRects: RawTextRect[] = [];

  const sharedRange =
    typeof document.createRange === 'function' ? document.createRange() : null;

  let nextGroupId = 0;
  let nextCardId = 0;
  let nextBoneId = 0;

  function toRelativeRect(rect: DOMRect) {
    return {
      x: round2(rect.left - containerRect.left),
      y: round2(rect.top - containerRect.top),
      width: round2(rect.width),
      height: round2(rect.height),
    };
  }

  function parsePx(value: string | null | undefined, fallback = 0): number {
    if (!value) return fallback;
    const parsed = parseFloat(value);
    return Number.isFinite(parsed) ? parsed : fallback;
  }

  function parseBorderRadius(
    style: CSSStyleDeclaration,
    width: number,
    height: number,
    fallback: number | string = defaultRadius,
  ): number | string {
    const raw = style.borderTopLeftRadius || style.borderRadius;
    if (!raw) return fallback;
    if (raw.includes('%')) {
      const pct = parseFloat(raw);
      if (Number.isFinite(pct) && pct >= 50) return '9999px';
      if (Number.isFinite(pct) && pct > 0) {
        return round2((Math.min(width, height) * pct) / 100);
      }
    }
    const px = parsePx(raw, -1);
    if (px >= Math.min(width, height) / 2 && Math.min(width, height) > 0 && px >= 999) {
      return '9999px';
    }
    return px >= 0 ? round2(px) : fallback;
  }

  function parseMaxBorderWidth(style: CSSStyleDeclaration): number {
    const top = parsePx(style.borderTopWidth, 0);
    const right = parsePx(style.borderRightWidth, 0);
    const bottom = parsePx(style.borderBottomWidth, 0);
    const left = parsePx(style.borderLeftWidth, 0);
    return Math.max(top, right, bottom, left);
  }

  function getChrome(style: CSSStyleDeclaration) {
    const borderWidth = parseMaxBorderWidth(style);
    const hasShadow = Boolean(style.boxShadow && style.boxShadow !== 'none');
    return {
      backgroundColor: style.backgroundColor,
      borderWidth,
      borderColor: style.borderTopColor || style.borderColor,
      hasShadow,
    };
  }

  function isHidden(style: CSSStyleDeclaration): boolean {
    return style.display === 'none' || style.visibility === 'hidden';
  }

  function hasBlockChild(el: Element): boolean {
    for (let child = el.firstElementChild; child !== null; child = child.nextElementSibling) {
      const childStyle = window.getComputedStyle(child);
      if (!INLINE_DISPLAYS.has(childStyle.display)) {
        return true;
      }
    }
    return false;
  }

  function pushTextNode(
    node: Text,
    parent: Element,
    style: CSSStyleDeclaration,
    groupKey: string,
  ): void {
    const text = node.textContent?.trim();
    if (!text) return;

    const fontSize = parsePx(style.fontSize, 14);
    const textRadius = Math.max(4, Math.round(Math.min(fontSize * 0.35, 6)));

    let clientRects: DOMRect[] = [];
    if (sharedRange) {
      try {
        sharedRange.selectNodeContents(node);
        const list = sharedRange.getClientRects();
        if (list && list.length > 0) {
          clientRects = Array.from(list);
        }
      } catch {
        clientRects = [];
      }
    }

    if (clientRects.length === 0) {
      const fallbackRect = parent.getBoundingClientRect();
      if (fallbackRect.width >= minSize && fallbackRect.height >= minSize) {
        clientRects = [fallbackRect];
      }
    }

    for (const rect of clientRects) {
      if (rect.width < minSize || rect.height < minSize) continue;
      const rel = toRelativeRect(rect);
      const targetHeight = Math.min(rel.height, Math.max(fontSize * 0.82, 8));
      const offsetY = (rel.height - targetHeight) / 2;

      rawTextRects.push({
        x: rel.x,
        y: rel.y + offsetY,
        width: rel.width,
        height: targetHeight,
        borderRadius: textRadius,
        groupKey,
        fontSize,
      });
    }
  }

  function collectTextNodes(
    el: Element,
    style: CSSStyleDeclaration,
    groupKey: string,
  ): void {
    for (let child = el.firstChild; child !== null; child = child.nextSibling) {
      if (child.nodeType === TEXT_NODE) {
        pushTextNode(child as Text, el, style, groupKey);
      } else if (child.nodeType === ELEMENT_NODE) {
        const childEl = child as Element;
        const childRole = parseSkeletonRole(childEl.getAttribute('data-skeleton'));
        if (childRole === 'ignore') continue;
        const childStyle = window.getComputedStyle(childEl);
        if (isHidden(childStyle)) continue;
        const childGroupId = !INLINE_DISPLAYS.has(childStyle.display)
          ? `g-${nextGroupId++}`
          : groupKey;
        collectTextNodes(childEl, childStyle, childGroupId);
      }
    }
  }

  function walkElement(el: Element, isRoot: boolean, inheritedGroupId: string): void {
    const style = window.getComputedStyle(el);
    if (isHidden(style)) return;

    const explicitRole = parseSkeletonRole(el.getAttribute('data-skeleton'));
    if (explicitRole === 'ignore') return;

    const tagName = el.tagName.toUpperCase();
    const ariaRole = el.getAttribute('role')?.toLowerCase();
    const slot = el.getAttribute('data-slot')?.toLowerCase();

    // Skip separators before triggering layout reads (`getBoundingClientRect`).
    if (!explicitRole && (slot === 'separator' || ariaRole === 'separator')) {
      return;
    }

    const groupId =
      !isRoot && !INLINE_DISPLAYS.has(style.display)
        ? `g-${nextGroupId++}`
        : inheritedGroupId;

    const linesAttr = el.getAttribute('data-skeleton-lines');
    const requestedLines = linesAttr ? parseInt(linesAttr, 10) : NaN;
    const hasExplicitLines = Number.isFinite(requestedLines) && requestedLines > 0;

    const rect = el.getBoundingClientRect();
    const rel = toRelativeRect(rect);
    const hasArea = rel.width >= minSize && rel.height >= minSize;

    let cachedChrome: ReturnType<typeof getChrome> | null = null;
    const readChrome = () => {
      if (cachedChrome === null) {
        cachedChrome = getChrome(style);
      }
      return cachedChrome;
    };

    // 1. Explicit overrides
    if (explicitRole === 'circle' || explicitRole === 'block') {
      if (!hasArea) return;
      bones.push({
        id: `bone-${nextBoneId++}`,
        role: explicitRole,
        x: rel.x,
        y: rel.y,
        width: rel.width,
        height: rel.height,
        borderRadius:
          explicitRole === 'circle'
            ? '9999px'
            : parseBorderRadius(style, rel.width, rel.height, defaultRadius),
        zIndex: 2,
      });
      return;
    }

    if (explicitRole === 'text') {
      const fontSize = parsePx(style.fontSize, 14);
      if (hasExplicitLines) {
        bones.push(
          ...synthesizeTextLines(
            rel,
            requestedLines,
            fontSize,
            `bone-synth-${nextBoneId++}`,
          ),
        );
        return;
      }
      const trimmed = el.textContent?.trim() ?? '';
      if (!trimmed) {
        bones.push(
          ...synthesizeTextLines(
            rel,
            options.defaultLines ?? 1,
            fontSize,
            `bone-synth-${nextBoneId++}`,
          ),
        );
        return;
      }
      collectTextNodes(el, style, groupId);
      return;
    }

    // 2. Empty element with explicit `data-skeleton-lines`
    if (hasExplicitLines && !(el.textContent?.trim()) && el.children.length === 0) {
      const fontSize = parsePx(style.fontSize, 14);
      bones.push(
        ...synthesizeTextLines(
          rel,
          requestedLines,
          fontSize,
          `bone-synth-${nextBoneId++}`,
        ),
      );
      return;
    }

    // 2b. First-class shadcn/ui `data-slot` heuristics (unless overridden by `data-skeleton`)
    if (!explicitRole) {
      if (slot === 'avatar') {
        if (!hasArea) return;
        bones.push({
          id: `bone-${nextBoneId++}`,
          role: 'media',
          x: rel.x,
          y: rel.y,
          width: rel.width,
          height: rel.height,
          borderRadius: parseBorderRadius(style, rel.width, rel.height, '9999px'),
          zIndex: 2,
        });
        return;
      }

      if (slot === 'skeleton') {
        if (!hasArea) return;
        bones.push({
          id: `bone-${nextBoneId++}`,
          role: 'block',
          x: rel.x,
          y: rel.y,
          width: rel.width,
          height: rel.height,
          borderRadius: parseBorderRadius(style, rel.width, rel.height, defaultRadius),
          zIndex: 2,
        });
        return;
      }

      if (slot && SHADCN_CONTROL_SLOTS.has(slot)) {
        if (!hasArea) return;
        bones.push({
          id: `bone-${nextBoneId++}`,
          role: 'control',
          x: rel.x,
          y: rel.y,
          width: rel.width,
          height: rel.height,
          borderRadius: parseBorderRadius(style, rel.width, rel.height, defaultRadius),
          zIndex: 2,
        });
        return;
      }
    }

    // 3. Explicit card OR shadcn `data-slot="card"` OR auto-detected card container
    const isCardCandidate =
      !isRoot &&
      hasArea &&
      el.children.length > 0 &&
      (explicitRole === 'card' ||
        (!explicitRole && slot === 'card') ||
        (CONTAINER_TAGS.has(tagName) && hasCardChrome(readChrome())));

    if (isCardCandidate) {
      const chrome = readChrome();
      cards.push({
        id: `card-${nextCardId++}`,
        role: 'card',
        x: rel.x,
        y: rel.y,
        width: rel.width,
        height: rel.height,
        borderRadius: parseBorderRadius(style, rel.width, rel.height, 0),
        zIndex: 1,
        borderWidth: chrome.borderWidth > 0 ? chrome.borderWidth : undefined,
      });
    }

    // 4. Media leaves
    if (
      explicitRole === 'media' ||
      MEDIA_TAGS.has(tagName) ||
      ariaRole === 'img'
    ) {
      if (!hasArea) return;
      bones.push({
        id: `bone-${nextBoneId++}`,
        role: 'media',
        x: rel.x,
        y: rel.y,
        width: rel.width,
        height: rel.height,
        borderRadius: parseBorderRadius(style, rel.width, rel.height, 4),
        zIndex: 2,
      });
      return;
    }

    // 5. Interactive controls (button, input, textarea, select, button-like links, pills/badges)
    const hasSurfaceChrome = hasCardChrome(readChrome());
    const isButtonLikeLink = tagName === 'A' && hasSurfaceChrome && !hasBlockChild(el);
    const isBadgeOrPill =
      !isRoot &&
      el.children.length === 0 &&
      hasSurfaceChrome &&
      (INLINE_DISPLAYS.has(style.display) ||
        tagName === 'SPAN' ||
        tagName === 'LABEL' ||
        (tagName === 'DIV' && Boolean(el.textContent?.trim())));

    if (
      explicitRole === 'control' ||
      CONTROL_TAGS.has(tagName) ||
      isButtonLikeLink ||
      isBadgeOrPill
    ) {
      if (!hasArea) return;
      bones.push({
        id: `bone-${nextBoneId++}`,
        role: 'control',
        x: rel.x,
        y: rel.y,
        width: rel.width,
        height: rel.height,
        borderRadius: parseBorderRadius(style, rel.width, rel.height, defaultRadius),
        zIndex: 2,
      });
      return;
    }

    // 6. Empty decorative leaf with visible dimensions and surface chrome
    if (
      !isRoot &&
      hasArea &&
      el.children.length === 0 &&
      !(el.textContent?.trim()) &&
      hasSurfaceChrome
    ) {
      bones.push({
        id: `bone-${nextBoneId++}`,
        role: 'block',
        x: rel.x,
        y: rel.y,
        width: rel.width,
        height: rel.height,
        borderRadius: parseBorderRadius(style, rel.width, rel.height, defaultRadius),
        zIndex: 2,
      });
      return;
    }

    // 7. Recurse into child nodes
    for (let child = el.firstChild; child !== null; child = child.nextSibling) {
      if (child.nodeType === TEXT_NODE) {
        pushTextNode(child as Text, el, style, groupId);
      } else if (child.nodeType === ELEMENT_NODE) {
        walkElement(child as Element, false, groupId);
      }
    }
  }

  walkElement(container, true, 'g-root');

  const mergedTextBones = mergeInlineTextRects(rawTextRects, 'text');
  return [...cards, ...bones, ...mergedTextBones];
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}
