import type { SkeletonRect } from '@rizrmdhn/autoskel-core/utils';

/** One moving highlight, cut out in the shape of all bones that share its color. */
export interface Sweep {
  /** Leave out for the color of the theme. */
  highlightColor?: string;
  clipPath: string;
}

/**
 * One highlight for all bones. One for each of them would take time for every bone in every frame of
 * the page. Bones on colored cards have a highlight of their own color, so each color gets one.
 */
export function createSweeps(rects: readonly SkeletonRect[]): Sweep[] {
  const paths = new Map<string | undefined, string>();
  for (const rect of rects) {
    if (rect.role === 'card') continue;
    paths.set(rect.highlightColor, (paths.get(rect.highlightColor) ?? '') + outline(rect));
  }
  return Array.from(paths, ([highlightColor, path]) => ({
    highlightColor,
    clipPath: `path("${path}")`,
  }));
}

/** A rounded rectangle as an SVG path. */
function outline({ x, y, width, height, borderRadius }: SkeletonRect): string {
  const radius = Math.min(parseFloat(String(borderRadius)) || 0, width / 2, height / 2);
  const r = round3(radius);
  const h = round3(width - 2 * radius);
  const v = round3(height - 2 * radius);
  const corner = (dx: number, dy: number) => `a${r} ${r} 0 0 1 ${dx} ${dy}`;
  return `M${round3(x + radius)} ${y}h${h}${corner(r, r)}v${v}${corner(-r, r)}h${-h}${corner(-r, -r)}v${-v}${corner(r, -r)}z`;
}

function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
}
