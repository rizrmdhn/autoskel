import type {
  ChromeDescriptor,
  RawTextRect,
  SkeletonCardSection,
  SkeletonColorScheme,
  SkeletonRect,
  SkeletonRole,
  SkeletonSurface,
  SkeletonTheme,
} from './types.js';
import { mergeTheme } from './defaults.js';

/** Used when `colorScheme` is `light`, the default. */
export const DEFAULT_LIGHT_THEME: SkeletonTheme = {
  baseColor: '#e2e8f0',
  highlightColor: '#f8fafc',
  cardBackgroundColor: 'rgba(255, 255, 255, 0.92)',
  cardBorderColor: 'rgba(226, 232, 240, 0.9)',
  borderRadius: 8,
  animationDurationMs: 1400,
};

/** Used when `colorScheme` is `dark`. */
export const DEFAULT_DARK_THEME: SkeletonTheme = {
  baseColor: '#334155',
  highlightColor: '#475569',
  cardBackgroundColor: 'rgba(15, 23, 42, 0.85)',
  cardBorderColor: 'rgba(51, 65, 85, 0.9)',
  borderRadius: 8,
  animationDurationMs: 1400,
};

/**
 * Colors from shadcn/ui's CSS variables, so they follow your theme and dark mode.
 * Web only: React Native has no CSS variables.
 */
export const SHADCN_THEME: SkeletonTheme = {
  baseColor: 'var(--muted, #e2e8f0)',
  highlightColor:
    'color-mix(in oklab, var(--muted, #e2e8f0) 86%, var(--foreground, #0f172a))',
  cardBackgroundColor: 'var(--card, #ffffff)',
  cardBorderColor: 'var(--border, #e2e8f0)',
  borderRadius: 8,
  animationDurationMs: 1400,
};

const VALID_ROLES = new Set<SkeletonRole>([
  'card',
  'text',
  'media',
  'control',
  'block',
  'circle',
  'ignore',
  'keep',
]);

const SYNTHETIC_LINE_WIDTHS = [1, 0.94, 0.72, 0.88, 0.65] as const;

/** Merges `overrides` into the preset for `colorScheme`. */
export function resolveTheme(
  colorScheme: SkeletonColorScheme = 'light',
  overrides?: Partial<SkeletonTheme>,
): SkeletonTheme {
  return mergeTheme(colorScheme === 'dark' ? DEFAULT_DARK_THEME : DEFAULT_LIGHT_THEME, overrides);
}

/** True for a CSS color that is missing or fully transparent. */
export function isTransparentColor(color?: string | null): boolean {
  if (!color) return true;
  const normalized = color.trim().toLowerCase();
  if (
    normalized === '' ||
    normalized === 'transparent' ||
    normalized === 'none' ||
    normalized === 'initial' ||
    normalized === 'inherit'
  ) {
    return true;
  }

  // rgba(r, g, b, a) or rgb(r g b / a)
  const rgbMatch = normalized.match(
    /^rgba?\(\s*[\d.]+%?\s*[,\s]\s*[\d.]+%?\s*[,\s]\s*[\d.]+%?(?:\s*[,/]\s*([\d.]+%?|none))?\s*\)$/,
  );
  if (rgbMatch && rgbMatch[1] !== undefined) {
    const alphaRaw = rgbMatch[1];
    if (alphaRaw === 'none') return true;
    const alpha = alphaRaw.endsWith('%')
      ? parseFloat(alphaRaw) / 100
      : parseFloat(alphaRaw);
    return Number.isNaN(alpha) || alpha <= 0.01;
  }

  // hsla(h, s, l, a) or hsl(h s l / a)
  const hslMatch = normalized.match(
    /^hsla?\(\s*[\d.]+(?:deg|rad|turn|grad)?\s*[,\s]\s*[\d.]+%?\s*[,\s]\s*[\d.]+%?(?:\s*[,/]\s*([\d.]+%?|none))?\s*\)$/,
  );
  if (hslMatch && hslMatch[1] !== undefined) {
    const alphaRaw = hslMatch[1];
    if (alphaRaw === 'none') return true;
    const alpha = alphaRaw.endsWith('%')
      ? parseFloat(alphaRaw) / 100
      : parseFloat(alphaRaw);
    return Number.isNaN(alpha) || alpha <= 0.01;
  }

  // CSS Color 4 functions: oklch(...), oklab(...), lch(...), lab(...), color(...)
  const color4Match = normalized.match(
    /^(?:oklch|oklab|lch|lab|color)\([^)]*\/\s*([\d.]+%?|none)\s*\)$/,
  );
  if (color4Match && color4Match[1] !== undefined) {
    const alphaRaw = color4Match[1];
    if (alphaRaw === 'none') return true;
    const alpha = alphaRaw.endsWith('%')
      ? parseFloat(alphaRaw) / 100
      : parseFloat(alphaRaw);
    return Number.isNaN(alpha) || alpha <= 0.01;
  }

  // 4-digit (#RGBA) or 8-digit (#RRGGBBAA) hex
  if (/^#[0-9a-f]{4}$/.test(normalized)) {
    return normalized[4] === '0';
  }
  if (/^#[0-9a-f]{8}$/.test(normalized)) {
    return parseInt(normalized.slice(7, 9), 16) <= 2;
  }

  return false;
}

/** True if a visible background, border or shadow makes an element look like a card. */
export function hasCardChrome(chrome: ChromeDescriptor): boolean {
  const hasVisibleBg = !isTransparentColor(chrome.backgroundColor);
  const hasVisibleBorder =
    typeof chrome.borderWidth === 'number' &&
    chrome.borderWidth > 0 &&
    !isTransparentColor(chrome.borderColor ?? '#000');
  const hasShadow = Boolean(chrome.hasShadow);

  return hasVisibleBg || hasVisibleBorder || hasShadow;
}

/** Reads a `data-skeleton` value. Unknown values give `undefined`. */
export function parseSkeletonRole(value?: string | null): SkeletonRole | undefined {
  if (!value) return undefined;
  const normalized = value.trim().toLowerCase() as SkeletonRole;
  return VALID_ROLES.has(normalized) ? normalized : undefined;
}

/**
 * Merges adjacent inline text client rects belonging to the same block group
 * so `<span>Hello <b>World</b></span>` produces a single smooth line bone
 * without ever merging text across separate grid/flex columns.
 */
export function mergeInlineTextRects(
  rects: RawTextRect[],
  idPrefix = 'text',
): SkeletonRect[] {
  const grouped = new Map<string, RawTextRect[]>();

  for (const rect of rects) {
    if (rect.width < 2 || rect.height < 2) continue;
    const list = grouped.get(rect.groupKey);
    if (list) {
      list.push(rect);
    } else {
      grouped.set(rect.groupKey, [rect]);
    }
  }

  const merged: SkeletonRect[] = [];
  let index = 0;

  for (const groupRects of grouped.values()) {
    // Phase 1: sort strictly by vertical center, tie-breaking by x (strict weak ordering).
    const sortedByY = [...groupRects].sort((a, b) => {
      const cyA = a.y + a.height / 2;
      const cyB = b.y + b.height / 2;
      if (cyA !== cyB) return cyA - cyB;
      return a.x - b.x;
    });

    // Phase 2: partition into horizontal line bands.
    const bands: Array<{ bandCy: number; bandMinH: number; rects: RawTextRect[] }> = [];
    for (const rect of sortedByY) {
      const cy = rect.y + rect.height / 2;
      const currentBand = bands[bands.length - 1];
      if (
        currentBand &&
        Math.abs(cy - currentBand.bandCy) <= Math.min(currentBand.bandMinH, rect.height) * 0.55
      ) {
        const count = currentBand.rects.length;
        currentBand.bandCy = (currentBand.bandCy * count + cy) / (count + 1);
        currentBand.bandMinH = Math.min(currentBand.bandMinH, rect.height);
        currentBand.rects.push(rect);
      } else {
        bands.push({ bandCy: cy, bandMinH: rect.height, rects: [rect] });
      }
    }

    // Phase 3: sort each band strictly by x and merge adjacent inline rects.
    for (const band of bands) {
      const sorted = band.rects.sort((a, b) => a.x - b.x);
      const first = sorted[0];
      if (!first) continue;
      const { backgroundColor, highlightColor } = first;

      let current = {
        x: first.x,
        y: first.y,
        right: first.x + first.width,
        bottom: first.y + first.height,
        borderRadius: first.borderRadius,
        fontSize: first.fontSize,
      };

      for (let i = 1; i < sorted.length; i += 1) {
        const next = sorted[i];
        if (!next) continue;

        const gapX = next.x - current.right;
        const maxGapX = Math.max(Math.max(current.fontSize, next.fontSize) * 1.25, 14);

        if (gapX <= maxGapX) {
          current.x = Math.min(current.x, next.x);
          current.y = Math.min(current.y, next.y);
          current.right = Math.max(current.right, next.x + next.width);
          current.bottom = Math.max(current.bottom, next.y + next.height);
          current.borderRadius = Math.max(current.borderRadius, next.borderRadius);
          current.fontSize = Math.max(current.fontSize, next.fontSize);
        } else {
          merged.push({
            id: `${idPrefix}-${index++}`,
            role: 'text',
            x: round2(current.x),
            y: round2(current.y),
            width: round2(current.right - current.x),
            height: round2(current.bottom - current.y),
            borderRadius: current.borderRadius,
            zIndex: 2,
            ...(backgroundColor && { backgroundColor, highlightColor }),
          });
          current = {
            x: next.x,
            y: next.y,
            right: next.x + next.width,
            bottom: next.y + next.height,
            borderRadius: next.borderRadius,
            fontSize: next.fontSize,
          };
        }
      }

      merged.push({
        id: `${idPrefix}-${index++}`,
        role: 'text',
        x: round2(current.x),
        y: round2(current.y),
        width: round2(current.right - current.x),
        height: round2(current.bottom - current.y),
        borderRadius: current.borderRadius,
        zIndex: 2,
        ...(backgroundColor && { backgroundColor, highlightColor }),
      });
    }
  }

  return merged;
}

/**
 * Shallowly compares two `SkeletonRect` arrays by geometry and identity fields
 * so repeated DOM scans avoid redundant state updates and `onScan` notifications.
 */
export function areSkeletonRectsEqual(
  a: readonly SkeletonRect[],
  b: readonly SkeletonRect[],
): boolean {
  if (a === b) return true;
  if (a.length !== b.length) return false;

  for (let i = 0; i < a.length; i += 1) {
    const left = a[i];
    const right = b[i];
    if (!left || !right) return false;
    if (
      left.id !== right.id ||
      left.role !== right.role ||
      left.x !== right.x ||
      left.y !== right.y ||
      left.width !== right.width ||
      left.height !== right.height ||
      left.borderRadius !== right.borderRadius ||
      left.zIndex !== right.zIndex ||
      left.borderWidth !== right.borderWidth ||
      left.highlightColor !== right.highlightColor ||
      left.isFrame !== right.isFrame ||
      !areSurfacesEqual(left, right) ||
      !areSectionsEqual(left.sections, right.sections)
    ) {
      return false;
    }
  }

  return true;
}

function areSectionsEqual(
  a: readonly SkeletonCardSection[] = [],
  b: readonly SkeletonCardSection[] = [],
): boolean {
  return (
    a.length === b.length &&
    a.every((left, i) => {
      const right = b[i];
      return (
        right !== undefined &&
        left.x === right.x &&
        left.y === right.y &&
        left.width === right.width &&
        left.height === right.height &&
        areSurfacesEqual(left, right)
      );
    })
  );
}

function areSurfacesEqual(a: SkeletonSurface, b: SkeletonSurface): boolean {
  return (
    a.backgroundColor === b.backgroundColor &&
    a.backgroundImage === b.backgroundImage &&
    a.borderColor === b.borderColor &&
    a.borderWidths?.join() === b.borderWidths?.join()
  );
}

/**
 * Generates realistic multi-line skeleton bars inside a bounding box
 * (used when data is still empty during loading or `data-skeleton-lines` is set).
 */
export function synthesizeTextLines(
  box: { x: number; y: number; width: number; height: number },
  lines: number,
  fontSize = 14,
  idPrefix = 'synth-text',
): SkeletonRect[] {
  const safeLines = Math.max(1, Math.min(Math.floor(lines), 12));
  const safeFontSize = Math.max(10, fontSize);
  const lineHeight =
    box.height > 0 && box.height >= safeLines * 8
      ? box.height / safeLines
      : Math.round(safeFontSize * 1.45);
  const barHeight = Math.max(8, Math.min(lineHeight * 0.68, safeFontSize * 0.92));
  const verticalOffset = (lineHeight - barHeight) / 2;
  const maxWidth = box.width > 12 ? box.width : 180;
  const borderRadius = Math.max(4, Math.round(barHeight / 2.5));

  const rects: SkeletonRect[] = [];
  for (let i = 0; i < safeLines; i += 1) {
    const ratio =
      safeLines === 1
        ? 0.78
        : i === safeLines - 1
          ? SYNTHETIC_LINE_WIDTHS[Math.min(2 + (i % 3), SYNTHETIC_LINE_WIDTHS.length - 1)] ?? 0.68
          : SYNTHETIC_LINE_WIDTHS[i % 2] ?? 0.96;

    rects.push({
      id: `${idPrefix}-${i}`,
      role: 'text',
      x: round2(box.x),
      y: round2(box.y + i * lineHeight + verticalOffset),
      width: round2(maxWidth * ratio),
      height: round2(barHeight),
      borderRadius,
      zIndex: 2,
    });
  }

  return rects;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}
