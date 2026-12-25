/** Lightness, green-red axis, blue-yellow axis (OKLab) and alpha. */
export type ParsedColor = readonly [l: number, a: number, b: number, alpha: number];

/** Reads hex, and the formats browsers use for computed colors. Unknown formats give `null`. */
export function parseColor(color: string | null | undefined): ParsedColor | null {
  const hex = /^\s*#([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})\s*$/i.exec(color ?? '')?.[1];
  if (hex) {
    const digits = hex.length < 6 ? hex.replace(/./g, '$&$&') : hex;
    const channel = (at: number) => parseInt(digits.slice(at, at + 2), 16) / 255;
    return [...srgbToOklab(channel(0), channel(2), channel(4)), digits.length > 6 ? channel(6) : 1];
  }

  const match = color?.trim().toLowerCase().match(/^(rgba?|oklab|oklch|lab|lch|color)\((.*)\)$/);
  if (!match) return null;

  let parts = (match[2] ?? '').split(/[\s,/]+/).filter(Boolean);
  if (match[1] === 'color') {
    if (parts[0] !== 'srgb') return null;
    parts = parts.slice(1);
  }
  const [x = NaN, y = NaN, z = NaN, alpha = 1] = parts.map((part) =>
    part === 'none' ? 0 : parseFloat(part),
  );
  if (![x, y, z, alpha].every(Number.isFinite)) return null;

  switch (match[1]) {
    case 'oklab':
      return [x, y, z, alpha];
    case 'oklch':
      return [x, ...polar(y, z), alpha];
    // Exact for grays, close enough to compare the rest.
    case 'lab':
      return [(x + 16) / 116, y / 300, z / 300, alpha];
    case 'lch':
      return [(x + 16) / 116, ...polar(y / 300, z), alpha];
    case 'color':
      return [...srgbToOklab(x, y, z), alpha];
    default:
      return [...srgbToOklab(x / 255, y / 255, z / 255), alpha];
  }
}

/** The color seen when `top` is painted over `bottom`. */
export function blend(top: ParsedColor, bottom: ParsedColor | null): ParsedColor {
  if (!bottom) return top;
  const mix = (i: 0 | 1 | 2) => top[i] * top[3] + bottom[i] * (1 - top[3]);
  return [mix(0), mix(1), mix(2), 1];
}

/** True when a bone could not be told apart from the surface behind it. */
export function looksAlike(a: ParsedColor, b: ParsedColor): boolean {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 0.02;
}

/** True for a surface with a hue or lightness that gray bones would stand out from too harshly. */
export function isColoredSurface(surface: ParsedColor, bone: ParsedColor): boolean {
  return (
    Math.hypot(surface[1] - bone[1], surface[2] - bone[2]) > 0.06 ||
    Math.abs(surface[0] - bone[0]) > 0.3
  );
}

function polar(chroma: number, hue: number): [number, number] {
  const angle = (hue * Math.PI) / 180;
  return [chroma * Math.cos(angle), chroma * Math.sin(angle)];
}

function srgbToOklab(red: number, green: number, blue: number): [number, number, number] {
  const linear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const r = linear(red);
  const g = linear(green);
  const b = linear(blue);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}
