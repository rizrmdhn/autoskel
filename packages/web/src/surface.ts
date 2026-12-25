import { isTransparentColor, type SkeletonSurface } from '@rizrmdhn/autoskel-core/utils';

/** Readers for the computed style of one element. They never touch the layout. */

export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function parsePx(value: string | null | undefined, fallback = 0): number {
  if (!value) return fallback;
  const parsed = parseFloat(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function parseBorderRadius(
  style: CSSStyleDeclaration,
  { width, height }: { width: number; height: number },
  fallback: number | string,
): number | string {
  const raw = style.borderTopLeftRadius || style.borderRadius;
  if (!raw) return fallback;
  const shortSide = Math.min(width, height);
  if (raw.includes('%')) {
    const pct = parseFloat(raw);
    if (Number.isFinite(pct) && pct >= 50) return '9999px';
    if (Number.isFinite(pct) && pct > 0) return round2((shortSide * pct) / 100);
  }
  const px = parsePx(raw, -1);
  if (shortSide > 0 && px >= shortSide / 2 && px >= 999) return '9999px';
  return px >= 0 ? round2(px) : fallback;
}

/** What `hasCardChrome` needs to know. */
export function readChrome(style: CSSStyleDeclaration) {
  return {
    backgroundColor: style.backgroundColor,
    borderWidth: Math.max(...readBorderWidths(style)),
    borderColor: style.borderTopColor || style.borderColor,
    hasShadow: Boolean(style.boxShadow && style.boxShadow !== 'none'),
  };
}

/** The background and borders you can see. */
export function readSurface(style: CSSStyleDeclaration): SkeletonSurface {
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
  const sides = readBorderWidths(style).map((width, i) =>
    colors[i] && isTransparentColor(colors[i]) ? 0 : width,
  );

  if (sides.some((width) => width > 0)) {
    surface.borderWidths = sides as [number, number, number, number];
    if (colors.every(Boolean)) {
      surface.borderColor = new Set(colors).size === 1 ? colors[0] : colors.join(' ');
    }
  }
  return surface;
}

function readBorderWidths(style: CSSStyleDeclaration): number[] {
  return [
    style.borderTopWidth,
    style.borderRightWidth,
    style.borderBottomWidth,
    style.borderLeftWidth,
  ].map((width) => parsePx(width));
}

/** The element's gradient background. Photos are left out, and so are gradient text fills. */
export function readGradient(style: CSSStyleDeclaration): string | undefined {
  const image = style.backgroundImage;
  if (!image || !image.includes('gradient(') || image.includes('url(')) return undefined;
  return style.backgroundClip?.includes('text') ? undefined : image;
}

/**
 * The outline drawn by a ring, i.e. a box-shadow layer with a spread but no offset
 * or blur (Tailwind `ring-1`). Returns null when there is no visible ring.
 */
export function parseRing(
  boxShadow: string | null | undefined,
): { width: number; color: string } | null {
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

/**
 * Screen-reader-only content (`sr-only`, React Aria and Base UI hidden inputs). It is
 * clipped away, but its children still report their natural size.
 */
export function isVisuallyHidden(style: CSSStyleDeclaration): boolean {
  if (/^inset\((?:50|100)%/.test(style.clipPath || '')) return true;
  return (
    (style.position === 'absolute' || style.position === 'fixed') &&
    /^rect\((?:[01](?:px)?[,\s]*){4}\)$/.test(style.clip || '')
  );
}
