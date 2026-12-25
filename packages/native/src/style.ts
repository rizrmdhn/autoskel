import type { RNStyle, RNStyleProp } from './types.js';

export const INNER_HIDDEN_STYLE: RNStyle = Object.freeze({
  opacity: 0,
  margin: 0,
  marginTop: 0,
  marginRight: 0,
  marginBottom: 0,
  marginLeft: 0,
  marginHorizontal: 0,
  marginVertical: 0,
});

const LAYOUT_KEYS = [
  'display',
  'flex',
  'flexGrow',
  'flexShrink',
  'flexBasis',
  'width',
  'height',
  'minWidth',
  'minHeight',
  'maxWidth',
  'maxHeight',
  'aspectRatio',
  'alignSelf',
  'margin',
  'marginTop',
  'marginRight',
  'marginBottom',
  'marginLeft',
  'marginHorizontal',
  'marginVertical',
  'marginStart',
  'marginEnd',
  'marginInline',
  'marginInlineStart',
  'marginInlineEnd',
  'marginBlock',
  'marginBlockStart',
  'marginBlockEnd',
  'position',
  'inset',
  'insetInline',
  'insetInlineStart',
  'insetInlineEnd',
  'insetBlock',
  'insetBlockStart',
  'insetBlockEnd',
  'start',
  'end',
  'top',
  'right',
  'bottom',
  'left',
  'zIndex',
] as const;

export function extractLayoutStyle(flatStyle: RNStyle | undefined): RNStyle {
  const out: RNStyle = {};
  if (!flatStyle) return out;
  for (const key of LAYOUT_KEYS) {
    if (flatStyle[key] !== undefined) {
      out[key] = flatStyle[key];
    }
  }
  return out;
}

/**
 * The rest of the style, for an element measured inside a wrapper that already
 * has the layout style. Keeping both would apply `width: '50%'` twice.
 */
export function omitLayoutStyle(flatStyle: RNStyle | undefined): RNStyle {
  const out: RNStyle = { ...flatStyle };
  for (const key of LAYOUT_KEYS) {
    delete out[key];
  }
  return out;
}

/** `Pressable` also accepts a function of its press state as `style`. */
export function resolveControlStyle(style: unknown): RNStyleProp {
  return (typeof style === 'function' ? style({ pressed: false }) : style) as RNStyleProp;
}

export function toNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}
