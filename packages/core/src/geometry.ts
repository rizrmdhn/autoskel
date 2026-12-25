import type { RawTextRect, SkeletonCardSection, SkeletonRect } from './types.js';

const SYNTHETIC_LINE_WIDTHS = [1, 0.94, 0.72, 0.88, 0.65] as const;

function toBounds({ x, y, width, height, borderRadius, fontSize }: RawTextRect) {
  return { x, y, right: x + width, bottom: y + height, borderRadius, fontSize };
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

      let current = toBounds(first);
      const lines = [current];

      for (const next of sorted.slice(1)) {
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
          current = toBounds(next);
          lines.push(current);
        }
      }

      for (const line of lines) {
        merged.push({
          id: `${idPrefix}-${index++}`,
          role: 'text',
          x: round2(line.x),
          y: round2(line.y),
          width: round2(line.right - line.x),
          height: round2(line.bottom - line.y),
          borderRadius: line.borderRadius,
          zIndex: 2,
          ...(backgroundColor && { backgroundColor, highlightColor }),
        });
      }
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
  return a === b || areAllEqual(a, b, RECT_KEYS);
}

const SURFACE_KEYS = [
  'x',
  'y',
  'width',
  'height',
  'backgroundColor',
  'backgroundImage',
  'borderColor',
] as const;
const RECT_KEYS = [
  ...SURFACE_KEYS,
  'id',
  'role',
  'borderRadius',
  'zIndex',
  'borderWidth',
  'highlightColor',
  'isFrame',
] as const;

/** For bones, and for the sections of a card. */
function areAllEqual<T extends SkeletonCardSection & { sections?: SkeletonCardSection[] }>(
  a: readonly T[] = [],
  b: readonly T[] = [],
  keys: readonly (keyof T)[],
): boolean {
  return (
    a.length === b.length &&
    a.every((left, i) => {
      const right = b[i]!;
      return (
        keys.every((key) => left[key] === right[key]) &&
        left.borderWidths?.join() === right.borderWidths?.join() &&
        (left.sections === right.sections ||
          areAllEqual(left.sections, right.sections, SURFACE_KEYS))
      );
    })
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

export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}
