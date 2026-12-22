import {
  hasCardChrome,
  isTransparentColor,
  mergeInlineTextRects,
  parseSkeletonRole,
  synthesizeTextLines,
  type RawTextRect,
  type SkeletonRect,
  type SkeletonSurface,
} from '@rizrmdhn/autoskel-core/utils';
import { findOpenElements, KEEP_SELECTOR } from './cover.js';
import { blend, isColoredSurface, looksAlike, parseColor, type ParsedColor } from './color.js';

export interface ScanOptions {
  /** Fallback line count when an explicit text element is empty */
  defaultLines?: number;
  /** Minimum bone width/height in pixels */
  minSize?: number;
  /** Default corner radius used when computed radius is 0 on text bones */
  defaultRadius?: number;
  /** Computed bone color. Bones are then adjusted to stay visible on the surface behind them */
  boneColor?: string;
  /** Keep `boneColor` on colored cards, instead of tinting bones with the card's text color */
  keepBoneColor?: boolean;
  /** Ancestors of kept content, if already known. They stay visible, so only their children are drawn */
  openElements?: ReadonlySet<Element>;
}

const ELEMENT_NODE = 1;
const TEXT_NODE = 3;

const MEDIA_TAGS = new Set(['IMG', 'SVG', 'VIDEO', 'CANVAS', 'PICTURE', 'IFRAME']);
const CONTROL_TAGS = new Set(['BUTTON', 'INPUT', 'TEXTAREA', 'SELECT']);
const SHADCN_CONTROL_SLOTS = new Set([
  'button',
  'badge',
  'input',
  'input-group',
  'textarea',
  'select-trigger',
  'checkbox',
  'radio-group-item',
  'switch',
  'slider',
  'progress',
  'progress-track',
  'tabs-trigger',
]);
// Sections of a shadcn card. A tinted footer or header is part of its card, not a card itself.
const SHADCN_CARD_SECTION_SLOTS = new Set([
  'card-header',
  'card-content',
  'card-footer',
  'card-action',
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
// Elements that draw as a single bone, or sit inside a line of text.
const NON_SECTION_TAGS = new Set([...MEDIA_TAGS, ...CONTROL_TAGS, 'A', 'SPAN', 'LABEL']);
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

  const openElements = options.openElements ?? findOpenElements(container);
  const boneColor = parseColor(options.boneColor);
  let surfaceColor: ParsedColor | null = null;
  let boneTint: { backgroundColor: string; highlightColor: string } | undefined;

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

  function isHidden(el: Element, style: CSSStyleDeclaration): boolean {
    if (style.display === 'none' || style.visibility === 'hidden') return true;
    // Native form control mirrored behind a custom one (Radix, Base UI, React Aria).
    if (CONTROL_TAGS.has(el.tagName) && el.getAttribute('aria-hidden') === 'true') return true;
    return isVisuallyHidden(style);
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
        ...boneTint,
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
        if (childRole === 'ignore' || childRole === 'keep') continue;
        const childStyle = window.getComputedStyle(childEl);
        if (isHidden(childEl, childStyle)) continue;
        const childGroupId = !INLINE_DISPLAYS.has(childStyle.display)
          ? `g-${nextGroupId++}`
          : groupKey;
        collectTextNodes(childEl, childStyle, childGroupId);
      }
    }
  }

  function addBones(...items: SkeletonRect[]): void {
    for (const item of items) {
      bones.push(boneTint ? { ...item, ...boneTint } : item);
    }
  }

  function readSurface(style: CSSStyleDeclaration): SkeletonSurface {
    const surface: SkeletonSurface = {};
    if (!isTransparentColor(style.backgroundColor)) {
      surface.backgroundColor = style.backgroundColor;
    }
    const gradient = readGradient(style);
    if (gradient) surface.backgroundImage = gradient;

    const colors = [
      style.borderTopColor,
      style.borderRightColor,
      style.borderBottomColor,
      style.borderLeftColor,
    ];
    const sides = [
      style.borderTopWidth,
      style.borderRightWidth,
      style.borderBottomWidth,
      style.borderLeftWidth,
    ].map((width, i) => (colors[i] && isTransparentColor(colors[i]) ? 0 : parsePx(width)));

    if (sides.some((width) => width > 0)) {
      surface.borderWidths = sides as [number, number, number, number];
      if (colors.every(Boolean)) {
        surface.borderColor = new Set(colors).size === 1 ? colors[0] : colors.join(' ');
      }
    }
    return surface;
  }

  /**
   * A header, footer or row of a card reaches both of its sides. An inset or fully
   * rounded panel is a card of its own.
   */
  function isEdgeToEdge(
    style: CSSStyleDeclaration,
    rel: ReturnType<typeof toRelativeRect>,
    card: SkeletonRect,
  ): boolean {
    const isRounded = [
      style.borderTopLeftRadius,
      style.borderTopRightRadius,
      style.borderBottomRightRadius,
      style.borderBottomLeftRadius,
    ].every((radius) => parsePx(radius) > 0);
    const [, right, , left] = card.borderWidths ?? [0, 0, 0, 0];
    return (
      !isRounded &&
      rel.x <= card.x + left + 1 &&
      rel.x + rel.width >= card.x + card.width - right - 1 &&
      rel.y >= card.y - 1 &&
      rel.y < card.y + card.height
    );
  }

  /** Tracks the color behind upcoming bones, so they never blend into it. */
  function enterSurface(surface: SkeletonSurface, textColor: string): void {
    const own = parseColor(surface.backgroundColor);
    if (!own && !surface.backgroundImage) return;
    // A gradient has no single color, so treat it as a colored surface.
    surfaceColor = own && !surface.backgroundImage ? blend(own, surfaceColor) : null;
    boneTint = undefined;
    if (!boneColor) return;

    if (surfaceColor && looksAlike(surfaceColor, boneColor)) {
      boneTint = {
        backgroundColor: `color-mix(in oklab, var(--autoskel-base) 95%, ${textColor})`,
        highlightColor: `color-mix(in oklab, var(--autoskel-base) 84%, ${textColor})`,
      };
    } else if (
      !options.keepBoneColor &&
      (!surfaceColor || isColoredSurface(surfaceColor, boneColor))
    ) {
      boneTint = {
        backgroundColor: `color-mix(in oklab, ${textColor} 25%, transparent)`,
        highlightColor: `color-mix(in oklab, ${textColor} 45%, transparent)`,
      };
    }
  }

  function walkElement(
    el: Element,
    isRoot: boolean,
    inheritedGroupId: string,
    parentCard?: SkeletonRect,
  ): void {
    const style = window.getComputedStyle(el);
    if (isHidden(el, style)) return;

    const ownRole = parseSkeletonRole(el.getAttribute('data-skeleton'));
    if (ownRole === 'ignore' || ownRole === 'keep') return;
    // Has kept content inside, so it cannot become a bone itself.
    const isOpen = openElements.has(el);
    const explicitRole = isOpen && ownRole !== 'card' ? undefined : ownRole;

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
      addBones({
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
        addBones(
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
        addBones(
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
      addBones(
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
    if (!explicitRole && !isOpen) {
      if (slot === 'avatar') {
        if (!hasArea) return;
        addBones({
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
        addBones({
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

      // A progress with a label or value wraps them around its track, which is the actual bar.
      const isProgressWrapper =
        slot === 'progress' && el.querySelector('[data-slot="progress-track"]') !== null;

      if (slot && SHADCN_CONTROL_SLOTS.has(slot) && !isProgressWrapper) {
        if (!hasArea) return;
        addBones({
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
    const isCardSection =
      (slot !== undefined && SHADCN_CARD_SECTION_SLOTS.has(slot)) ||
      (!explicitRole &&
        slot !== 'card' &&
        parentCard !== undefined &&
        hasArea &&
        !NON_SECTION_TAGS.has(tagName) &&
        (el.children.length > 0 || Boolean(el.textContent?.trim())) &&
        isEdgeToEdge(style, rel, parentCard));
    const isCardCandidate =
      !isRoot &&
      hasArea &&
      el.children.length > 0 &&
      (explicitRole === 'card' ||
        (!explicitRole && slot === 'card') ||
        (!isCardSection &&
          CONTAINER_TAGS.has(tagName) &&
          (hasCardChrome(readChrome()) || readGradient(style) !== undefined)));

    let card = parentCard;
    const outerSurfaceColor = surfaceColor;
    const outerBoneTint = boneTint;
    if (isCardSection && !isCardCandidate && parentCard && hasArea) {
      const surface = readSurface(style);
      if (Object.keys(surface).length > 0) {
        if (!isOpen) {
          (parentCard.sections ??= []).push({
            x: round2(rel.x - parentCard.x),
            y: round2(rel.y - parentCard.y),
            width: rel.width,
            height: rel.height,
            ...surface,
          });
        }
        enterSurface(surface, style.color);
      }
    }

    if (isCardCandidate) {
      const surface = readSurface(style);
      const ring = surface.borderWidths ? null : parseRing(style.boxShadow);
      if (ring) {
        surface.borderWidths = [ring.width, ring.width, ring.width, ring.width];
        surface.borderColor = ring.color;
      }
      // An outlined card without a background shows what is behind it. Only a card
      // with no look of its own falls back to the theme.
      if (!surface.backgroundColor && (surface.backgroundImage || hasCardChrome(readChrome()))) {
        surface.backgroundColor = 'transparent';
      }
      card = {
        id: `card-${nextCardId++}`,
        role: 'card',
        x: rel.x,
        y: rel.y,
        width: rel.width,
        height: rel.height,
        borderRadius: parseBorderRadius(style, rel.width, rel.height, 0),
        zIndex: 1,
        borderWidth: surface.borderWidths ? Math.max(...surface.borderWidths) : undefined,
        ...surface,
        ...(isOpen && {
          isFrame: true,
          backgroundColor: 'transparent',
          backgroundImage: undefined,
          borderColor: 'transparent',
        }),
      };
      cards.push(card);
      if (surface.backgroundColor !== 'transparent' || surface.backgroundImage) {
        enterSurface(surface, style.color);
      }
    }

    // 4. Media leaves
    if (
      !isOpen &&
      (explicitRole === 'media' || MEDIA_TAGS.has(tagName) || ariaRole === 'img')
    ) {
      if (!hasArea) return;
      addBones({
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
    const hasSurfaceChrome = !isCardSection && hasCardChrome(readChrome());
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
      !isOpen &&
      (explicitRole === 'control' ||
        CONTROL_TAGS.has(tagName) ||
        isButtonLikeLink ||
        isBadgeOrPill)
    ) {
      if (!hasArea) return;
      addBones({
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
      addBones({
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
    let childGroupId = groupId;
    for (let child = el.firstChild; child !== null; child = child.nextSibling) {
      if (child.nodeType === TEXT_NODE) {
        pushTextNode(child as Text, el, style, childGroupId);
      } else if (child.nodeType === ELEMENT_NODE) {
        walkElement(child as Element, false, childGroupId, card);
        // Text before and after kept content must not merge into one bone over it.
        if (isOpen && (openElements.has(child as Element) || (child as Element).matches(KEEP_SELECTOR))) {
          childGroupId = `g-${nextGroupId++}`;
        }
      }
    }
    surfaceColor = outerSurfaceColor;
    boneTint = outerBoneTint;
  }

  // The container is not drawn, but its own background is still behind the bones.
  const containerStyle = window.getComputedStyle(container);
  enterSurface(readSurface(containerStyle), containerStyle.color);
  walkElement(container, true, 'g-root');

  const mergedTextBones = mergeInlineTextRects(rawTextRects, 'text');
  const drawnCards = cards.filter((card) => !card.isFrame || card.sections);
  return [...drawnCards, ...bones, ...mergedTextBones];
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Screen-reader-only content (`sr-only`, React Aria and Base UI hidden inputs). It is
 * clipped away, but its children still report their natural size.
 */
function isVisuallyHidden(style: CSSStyleDeclaration): boolean {
  if (/^inset\((?:50|100)%/.test(style.clipPath || '')) return true;
  return (
    (style.position === 'absolute' || style.position === 'fixed') &&
    /^rect\((?:[01](?:px)?[,\s]*){4}\)$/.test(style.clip || '')
  );
}

/** The element's gradient background. Photos are left out, and so are gradient text fills. */
function readGradient(style: CSSStyleDeclaration): string | undefined {
  const image = style.backgroundImage;
  if (!image || !image.includes('gradient(') || image.includes('url(')) return undefined;
  return style.backgroundClip?.includes('text') ? undefined : image;
}

/**
 * The outline drawn by a ring, i.e. a box-shadow layer with a spread but no offset
 * or blur (Tailwind `ring-1`). Returns null when there is no visible ring.
 */
function parseRing(boxShadow: string | null | undefined): { width: number; color: string } | null {
  if (!boxShadow || boxShadow === 'none') return null;
  // Split layers on commas that are not inside a color function.
  for (const layer of boxShadow.split(/,(?![^(]*\))/)) {
    const match = layer.match(/^(.*?)\s*\b0px 0px 0px ([\d.]+)px/);
    const color = match?.[1]?.trim();
    const width = parseFloat(match?.[2] ?? '');
    if (color && width > 0 && !isTransparentColor(color)) return { width: round2(width), color };
  }
  return null;
}
