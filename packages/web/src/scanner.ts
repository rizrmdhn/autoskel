import {
  blend,
  hasCardChrome,
  isColoredSurface,
  isTransparentColor,
  looksAlike,
  mergeInlineTextRects,
  parseColor,
  parseSkeletonRole,
  round2,
  synthesizeTextLines,
  type ParsedColor,
  type RawTextRect,
  type SkeletonBoneRole,
  type SkeletonCardSection,
  type SkeletonRect,
  type SkeletonSurface,
} from '@rizrmdhn/autoskel-core/utils';
import { clipByOverflow, cutBox, isOutOfView, type Clip } from './clip.js';
import { findOpenElements, KEEP_SELECTOR } from './cover.js';
import { flatChildNodes, hasFlatText } from './shadow.js';
import {
  isVisuallyHidden,
  parseBorderRadius,
  parseOutline,
  parsePx,
  readChrome,
  readGradient,
  readSurface,
} from './surface.js';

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
  /** Every open shadow root that was read is added to it */
  shadowRoots?: Set<ShadowRoot>;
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
  'TABLE',
  'LABEL',
]);
/** Their lines and backgrounds belong to the table, or to the card around it. */
const TABLE_PART_TAGS = new Set(['THEAD', 'TBODY', 'TFOOT', 'TR', 'TH', 'TD']);
/** Has the text of a field in it. Boxes to tick and sliders are drawn on their own. */
const TEXT_FIELD_SELECTOR =
  'input:not([type="checkbox"], [type="radio"], [type="range"], [type="file"]), textarea, [role="combobox"]';
const HEADING_TAG = /^H[1-6]$/;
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

  const cards: Array<{ card: SkeletonRect; clip: Clip | null }> = [];
  const bones: SkeletonRect[] = [];
  const rawTextRects: RawTextRect[] = [];

  const sharedRange =
    typeof document.createRange === 'function' ? document.createRange() : null;

  const openElements = options.openElements ?? findOpenElements(container);
  const boneColor = parseColor(options.boneColor);
  let surfaceColor: ParsedColor | null = null;
  let boneTint: { backgroundColor: string; highlightColor: string } | undefined;
  /** What cuts off the current element. */
  let clip: Clip | null = null;
  /** The same for `position: absolute`, which only its containing block and what is around it cut off. */
  let absoluteClip: Clip | null = null;

  /** Only then slots are looked up, so pages without web components do not pay for it. */
  let inShadow = false;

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

  function isHidden(el: Element, style: CSSStyleDeclaration): boolean {
    if (style.display === 'none' || style.visibility === 'hidden') return true;
    // Native form control mirrored behind a custom one (Radix, Base UI, React Aria).
    if (CONTROL_TAGS.has(el.tagName) && el.getAttribute('aria-hidden') === 'true') return true;
    // A see-through box to tick or file input, over the element that shows its state.
    if (el.tagName === 'INPUT' && style.opacity === '0' && el.parentElement!.childElementCount > 1) {
      return true;
    }
    return isVisuallyHidden(style);
  }

  /**
   * Continues in the shadow tree of a web component. One with kept content in it stays visible
   * itself, so there only the content it was given is drawn.
   */
  function enterShadow(el: Element): void {
    const { shadowRoot } = el;
    if (!shadowRoot || el === container || openElements.has(el)) return;
    inShadow = true;
    options.shadowRoots?.add(shadowRoot);
  }

  /** Calls `visit` for each child. Without `flatNodes` it takes the short way, without a list. */
  function forEachChild(
    el: Element,
    flatNodes: readonly Node[] | null,
    visit: (child: Node) => void,
  ): void {
    if (flatNodes) return flatNodes.forEach(visit);
    for (let child = el.firstChild; child !== null; child = child.nextSibling) visit(child);
  }

  function hasBlockChild(el: Element, flatNodes: readonly Node[] | null): boolean {
    const isBlock = (child: Element) =>
      !INLINE_DISPLAYS.has(window.getComputedStyle(child).display);
    if (flatNodes) return flatNodes.some((node) => isElement(node) && isBlock(node));
    for (let child = el.firstElementChild; child !== null; child = child.nextElementSibling) {
      if (isBlock(child)) return true;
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

      const visible = cutBox(
        { x: rel.x, y: rel.y + offsetY, width: rel.width, height: targetHeight },
        clip,
        minSize,
      );
      if (!visible) continue;
      rawTextRects.push({
        ...visible,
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
    const outerClip = clip;
    const outerInShadow = inShadow;
    clip = clipByOverflow(clip, style, toRelativeRect(el.getBoundingClientRect()));
    enterShadow(el);
    forEachChild(el, inShadow ? flatChildNodes(el) : null, (child) => {
      if (child.nodeType === TEXT_NODE) {
        pushTextNode(child as Text, el, style, groupKey);
      } else if (isElement(child)) {
        const childRole = parseSkeletonRole(child.getAttribute('data-skeleton'));
        if (childRole === 'ignore' || childRole === 'keep') return;
        const childStyle = window.getComputedStyle(child);
        if (isHidden(child, childStyle)) return;
        const childGroupId = !INLINE_DISPLAYS.has(childStyle.display)
          ? `g-${nextGroupId++}`
          : groupKey;
        collectTextNodes(child, childStyle, childGroupId);
      }
    });
    clip = outerClip;
    inShadow = outerInShadow;
  }

  function addBones(...items: SkeletonRect[]): void {
    for (const fullItem of items) {
      const item = cutBox(fullItem, clip, minSize);
      if (item) bones.push(boneTint ? { ...item, ...boneTint } : item);
    }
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
    const [, right, , left] = card.borderWidths ?? [0, 0, 0, 0];
    return (
      rel.x <= card.x + left + 1 &&
      rel.x + rel.width >= card.x + card.width - right - 1 &&
      rel.y >= card.y - 1 &&
      rel.y < card.y + card.height &&
      !(
        parsePx(style.borderTopLeftRadius) > 0 &&
        parsePx(style.borderTopRightRadius) > 0 &&
        parsePx(style.borderBottomRightRadius) > 0 &&
        parsePx(style.borderBottomLeftRadius) > 0
      )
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

  /** The colors, clip and shadow tree of an element only apply inside it. */
  function walkElement(...args: Parameters<typeof visitElement>): void {
    const outerSurfaceColor = surfaceColor;
    const outerBoneTint = boneTint;
    const outerClip = clip;
    const outerAbsoluteClip = absoluteClip;
    const outerInShadow = inShadow;
    visitElement(...args);
    surfaceColor = outerSurfaceColor;
    boneTint = outerBoneTint;
    clip = outerClip;
    absoluteClip = outerAbsoluteClip;
    inShadow = outerInShadow;
  }

  function visitElement(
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

    const { position } = style;
    if (clip) {
      if (position === 'fixed') clip = null;
      else if (position === 'absolute') clip = absoluteClip;
      // Rows further down a scrolling list. Their content is not even looked at.
      if (clip && hasArea && isOutOfView(el, rel, clip)) return;
    }

    enterShadow(el);
    const flatNodes = inShadow ? flatChildNodes(el) : null;
    const hasChildElements = flatNodes ? flatNodes.some(isElement) : el.children.length > 0;
    const hasText = () =>
      flatNodes ? hasFlatText(flatNodes) : Boolean(el.textContent?.trim());

    /** Draws the whole element as one bone. */
    const addBone = (role: SkeletonBoneRole, fallbackRadius: number | string = defaultRadius) => {
      if (!hasArea) return;
      addBones({
        id: `bone-${nextBoneId++}`,
        role,
        ...rel,
        borderRadius: role === 'circle' ? '9999px' : parseBorderRadius(style, rel, fallbackRadius),
        zIndex: 2,
      });
    };
    const addTextLines = (count: number) => {
      const id = `bone-synth-${nextBoneId++}`;
      const lines = synthesizeTextLines(rel, count, parsePx(style.fontSize, 14), id);
      if (style.direction === 'rtl') {
        for (const line of lines) line.x = round2(rel.x + rel.width - line.width);
      }
      addBones(...lines);
    };

    let cachedChrome: boolean | undefined;
    const hasChrome = () =>
      (cachedChrome ??=
        !isTransparentColor(style.backgroundColor) || hasCardChrome(readChrome(style)));

    // 1. Explicit overrides
    if (explicitRole === 'circle' || explicitRole === 'block') {
      return addBone(explicitRole);
    }

    if (explicitRole === 'text') {
      if (hasExplicitLines) return addTextLines(requestedLines);
      if (!hasText()) return addTextLines(options.defaultLines ?? 1);
      return collectTextNodes(el, style, groupId);
    }

    // 2. Empty element with explicit `data-skeleton-lines`
    if (hasExplicitLines && !hasText() && !hasChildElements) {
      return addTextLines(requestedLines);
    }

    // Text, although it is a button: an underlined tab, the title of an accordion, or a name in a
    // table to sort by or to open. What is in it gets the bones.
    const isPlainButton =
      tagName === 'BUTTON' &&
      !explicitRole &&
      (ariaRole === 'tab' ||
        HEADING_TAG.test(el.parentElement?.tagName ?? '') ||
        el.closest('th, td, [role="columnheader"]') !== null) &&
      !hasBox(readSurface(style));

    // 2b. First-class shadcn/ui `data-slot` heuristics (unless overridden by `data-skeleton`)
    if (!explicitRole && !isOpen) {
      if (slot === 'avatar') return addBone('media', '9999px');
      if (slot === 'skeleton') return addBone('block');

      // A progress with a label or value wraps them around its track, which is the actual bar.
      const isProgressWrapper =
        slot === 'progress' && el.querySelector('[data-slot="progress-track"]') !== null;
      if (slot && SHADCN_CONTROL_SLOTS.has(slot) && !isProgressWrapper && !isPlainButton) {
        return addBone('control');
      }
    }

    // 2c. Shapes that UI kits put together from several elements (MUI, Ant Design and others)
    if (!explicitRole && !isRoot && !isOpen && hasArea) {
      const { width, height } = rel;
      const isSquare = Math.abs(width - height) <= 1;
      if (ariaRole === 'progressbar') {
        if (isSquare) return addBone('circle');
        if (hasChrome()) return addBone('control');
      }
      if (hasChildElements && height <= 128) {
        const canBeField = height <= 64 && (tagName === 'DIV' || tagName === 'SPAN');
        if (isSquare || canBeField) {
          const cornerRadius = parsePx(style.borderTopLeftRadius);
          // An avatar or number of a step, with an icon or text in it.
          const isRound =
            isSquare && cornerRadius >= (style.borderTopLeftRadius.includes('%') ? 50 : width / 2);
          if (isRound && hasChrome()) return addBone('circle');
          if (canBeField && cornerRadius > 0 && isTextField(el, width, hasChrome)) {
            return addBone('control');
          }
        }
        // A tag with an icon, or a radio button that looks like a button.
        if (
          height <= 40 &&
          (tagName === 'SPAN' || tagName === 'LABEL') &&
          style.display !== 'inline' &&
          hasChrome()
        ) {
          return addBone('control');
        }
      }
    }

    // 3. Explicit card OR shadcn `data-slot="card"` OR auto-detected card container
    const isCardSection =
      (slot !== undefined && SHADCN_CARD_SECTION_SLOTS.has(slot)) ||
      (!explicitRole && parentCard !== undefined && TABLE_PART_TAGS.has(tagName)) ||
      (!explicitRole &&
        slot !== 'card' &&
        parentCard !== undefined &&
        hasArea &&
        !NON_SECTION_TAGS.has(tagName) &&
        (hasChildElements || hasText()) &&
        isEdgeToEdge(style, rel, parentCard));
    const isCardCandidate =
      !isRoot &&
      hasArea &&
      hasChildElements &&
      (explicitRole === 'card' ||
        (!explicitRole && slot === 'card') ||
        (!isCardSection &&
          (CONTAINER_TAGS.has(tagName) || Boolean(el.shadowRoot)) &&
          (hasChrome() || readGradient(style) !== undefined)));

    let card = parentCard;
    if (isCardSection && !isCardCandidate && parentCard && hasArea) {
      const surface = readSurface(style);
      if (surface.borderWidths && style.borderCollapse === 'collapse') dropSharedBorders(el, surface);
      if (Object.keys(surface).length > 0) {
        if (!isOpen) {
          addSection((parentCard.sections ??= []), {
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
      const outline = surface.borderWidths ? null : parseOutline(style.boxShadow);
      if (outline) {
        surface.borderWidths = [outline.width, outline.width, outline.width, outline.width];
        surface.borderColor = outline.color;
      }
      // An outlined card without a background shows what is behind it. Only a card
      // with no look of its own falls back to the theme.
      if (!surface.backgroundColor && (surface.backgroundImage || hasChrome())) {
        surface.backgroundColor = 'transparent';
      }
      card = {
        id: `card-${nextCardId++}`,
        role: 'card',
        ...rel,
        borderRadius: parseBorderRadius(style, rel, 0),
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
      cards.push({ card, clip });
      if (surface.backgroundColor !== 'transparent' || surface.backgroundImage) {
        enterSurface(surface, style.color);
      }
    }

    // Only the lines and backgrounds of its rows are drawn, and nothing if they have none.
    if (tagName === 'TABLE' && !card && hasArea) {
      card = {
        id: `card-${nextCardId++}`,
        role: 'card',
        ...rel,
        borderRadius: 0,
        zIndex: 1,
        isFrame: true,
        backgroundColor: 'transparent',
      };
      cards.push({ card, clip });
    }

    // 4. Media leaves
    if (
      !isOpen &&
      (explicitRole === 'media' || MEDIA_TAGS.has(tagName) || (ariaRole === 'img' && !isIcon(el)))
    ) {
      return addBone('media', 4);
    }

    // 5. Interactive controls (button, input, textarea, select, button-like links, pills/badges)
    const hasSurfaceChrome = () => !isCardSection && hasChrome();
    const isButtonLikeLink = tagName === 'A' && hasSurfaceChrome() && !hasBlockChild(el, flatNodes);
    const isBadgeOrPill =
      !isRoot &&
      !isPlainButton &&
      !hasChildElements &&
      (tagName === 'SPAN' ||
        tagName === 'LABEL' ||
        INLINE_DISPLAYS.has(style.display) ||
        (tagName === 'DIV' && hasText())) &&
      hasSurfaceChrome();

    if (
      !isOpen &&
      (explicitRole === 'control' ||
        (CONTROL_TAGS.has(tagName) && !isPlainButton) ||
        isButtonLikeLink ||
        isBadgeOrPill)
    ) {
      return addBone('control');
    }

    // 6. Empty decorative leaf with visible dimensions and surface chrome
    if (
      !isRoot &&
      hasArea &&
      !hasChildElements &&
      !hasText() &&
      hasSurfaceChrome()
    ) {
      return addBone('block');
    }

    // 7. Recurse into child nodes
    clip = clipByOverflow(clip, style, rel);
    if (position && position !== 'static') absoluteClip = clip;
    let childGroupId = groupId;
    const drawnCount = bones.length + rawTextRects.length;
    forEachChild(el, flatNodes, (child) => {
      if (child.nodeType === TEXT_NODE) {
        pushTextNode(child as Text, el, style, childGroupId);
      } else if (isElement(child)) {
        walkElement(child, false, childGroupId, card);
        // Text before and after kept content must not merge into one bone over it.
        if (isOpen && (openElements.has(child) || child.matches(KEEP_SELECTOR))) {
          childGroupId = `g-${nextGroupId++}`;
        }
      }
    });
    // Such as an icon that comes from CSS.
    if (isPlainButton && bones.length + rawTextRects.length === drawnCount) addBone('control');
  }

  // The container is not drawn, but its own background is still behind the bones.
  const containerStyle = window.getComputedStyle(container);
  enterSurface(readSurface(containerStyle), containerStyle.color);
  walkElement(container, true, 'g-root');

  const mergedTextBones = mergeInlineTextRects(rawTextRects, 'text');
  const drawnCards = cards.flatMap(({ card, clip: cardClip }) => {
    if (card.isFrame && !card.sections) return [];
    return cutCard(card, cardClip, minSize) ?? [];
  });
  return [...drawnCards, ...bones, ...mergedTextBones];
}

function isElement(node: Node): node is Element {
  return node.nodeType === ELEMENT_NODE;
}

/** A line below only, as on an open tab, is not a box. */
function hasBox({ backgroundColor, borderWidths }: SkeletonSurface): boolean {
  return backgroundColor !== undefined || Boolean(borderWidths?.[0]);
}

/** Cells next to each other have the same line between them, which would be drawn by both. */
function dropSharedBorders(el: Element, surface: SkeletonSurface): void {
  const row = el.parentElement;
  if (!surface.borderWidths || row?.tagName !== 'TR') return;
  const [top, right, bottom, left] = surface.borderWidths;
  const isBelowRow = row.previousElementSibling ?? row.parentElement?.previousElementSibling;
  surface.borderWidths = [isBelowRow ? 0 : top, right, bottom, el.previousElementSibling ? 0 : left];
}

const SECTION_LOOK = [
  'y',
  'height',
  'backgroundColor',
  'backgroundImage',
  'borderColor',
  'borderWidths',
] as const;

/** Cells of a row that look the same become one section, so a long table stays cheap to draw. */
function addSection(sections: SkeletonCardSection[], section: SkeletonCardSection): void {
  const last = sections.at(-1);
  const [, right, , left] = section.borderWidths ?? [0, 0, 0, 0];
  if (
    last &&
    !right &&
    !left &&
    Math.abs(last.x + last.width - section.x) < 1 &&
    SECTION_LOOK.every((key) => String(last[key]) === String(section[key]))
  ) {
    last.width = round2(section.x + section.width - last.x);
  } else {
    sections.push(section);
  }
}

/** An icon in a wrapper that can be much wider than it, so the icon gets the bone. */
function isIcon(el: Element): boolean {
  return el.childElementCount === 1 && el.firstElementChild!.tagName.toLowerCase() === 'svg';
}

/**
 * A field whose border is around the input and its icons, instead of on the input. MUI draws that
 * border with an extra element at the end.
 */
function isTextField(el: Element, width: number, hasChrome: () => boolean): boolean {
  const last = el.lastElementChild;
  const hasExtraBorder = last?.tagName === 'FIELDSET' && last.getAttribute('aria-hidden') === 'true';
  if (!hasExtraBorder && !hasChrome()) return false;
  const input = el.querySelector(TEXT_FIELD_SELECTOR);
  // Otherwise it is a toolbar, or a row of a card with a whole field in it.
  return (
    input !== null &&
    input.getBoundingClientRect().width >= width * 0.4 &&
    !hasCardChrome(readChrome(window.getComputedStyle(input)))
  );
}

/** A card at the edge of a scroll container, without a border where it is cut off. */
function cutCard(card: SkeletonRect, clip: Clip | null, minSize: number): SkeletonRect | null {
  const cut = cutBox(card, clip, minSize);
  if (!cut || cut === card) return cut;

  if (card.borderWidths) {
    const [top, right, bottom, left] = card.borderWidths;
    cut.borderWidths = [
      cut.y > card.y ? 0 : top,
      cut.x + cut.width < card.x + card.width ? 0 : right,
      cut.y + cut.height < card.y + card.height ? 0 : bottom,
      cut.x > card.x ? 0 : left,
    ];
  }
  cut.sections = card.sections?.map((section) => ({
    ...section,
    x: round2(section.x - (cut.x - card.x)),
    y: round2(section.y - (cut.y - card.y)),
  }));
  return cut;
}
