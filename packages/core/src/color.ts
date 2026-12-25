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

/** Four decimals are plenty: colors are only compared, with thresholds of 0.02 and more. */
function srgbToOklab(red: number, green: number, blue: number): [number, number, number] {
  const linear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const r = linear(red);
  const g = linear(green);
  const b = linear(blue);
  const l = Math.cbrt(0.4122 * r + 0.5363 * g + 0.0514 * b);
  const m = Math.cbrt(0.2119 * r + 0.6807 * g + 0.1074 * b);
  const s = Math.cbrt(0.0883 * r + 0.2817 * g + 0.63 * b);
  return [
    0.2105 * l + 0.7936 * m - 0.0041 * s,
    1.978 * l - 2.4286 * m + 0.4506 * s,
    0.0259 * l + 0.7828 * m - 0.8087 * s,
  ];
}

/** Captures the alpha after a slash, or after the third comma. */
const FUNCTION_ALPHA = /^[a-z]+\((?:[^)]*\/|(?:[^,)]*,){3})\s*([\d.]+%?|none)\s*\)$/;
/** Captures it from `#rgba` or `#rrggbbaa`. */
const HEX_ALPHA = /^#(?:[\da-f]{3}([\da-f])|[\da-f]{6}([\da-f]{2}))$/;

/** True for a CSS color that is missing or fully transparent. */
export function isTransparentColor(color?: string | null): boolean {
  // The second is what browsers report for an element without a background, so for most of them.
  if (!color || color === 'rgba(0, 0, 0, 0)') return true;
  const normalized = color.trim().toLowerCase();
  if (/^(?:transparent|none|initial|inherit)?$/.test(normalized)) return true;

  const alpha = FUNCTION_ALPHA.exec(normalized)?.[1];
  // `none` is not a number, and means 0.
  if (alpha) return !(parseFloat(alpha) / (alpha.endsWith('%') ? 100 : 1) > 0.01);

  const [, short, long] = HEX_ALPHA.exec(normalized) ?? [];
  return short === '0' || parseInt(long ?? 'ff', 16) <= 2;
}
