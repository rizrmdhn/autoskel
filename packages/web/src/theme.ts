import {
  DEFAULT_DARK_THEME,
  DEFAULT_LIGHT_THEME,
  mergeTheme,
  resolveTheme,
  SHADCN_THEME,
  type SkeletonColorScheme,
  type SkeletonTheme,
} from '@rizrmdhn/autoskel-core/utils';

const COLORS = {
  baseColor: '--autoskel-auto-base',
  highlightColor: '--autoskel-auto-highlight',
  cardBackgroundColor: '--autoskel-auto-card-bg',
  cardBorderColor: '--autoskel-auto-card-border',
} as const;
const KEYS = Object.keys(COLORS) as (keyof typeof COLORS)[];

/**
 * Set by the stylesheet and not inline, because only there `@supports` can leave the light color
 * to browsers without `light-dark()`. It follows the CSS `color-scheme`, also before hydration.
 */
export const AUTO_COLORS_CSS = KEYS.map(
  (key) => `${COLORS[key]}: light-dark(${DEFAULT_LIGHT_THEME[key]}, ${DEFAULT_DARK_THEME[key]});`,
).join('\n    ');

const AUTO_THEME: SkeletonTheme = { ...DEFAULT_LIGHT_THEME };
for (const key of KEYS) AUTO_THEME[key] = `var(${COLORS[key]}, ${DEFAULT_LIGHT_THEME[key]})`;

export function resolveWebTheme(
  colorScheme: SkeletonColorScheme | 'auto',
  overrides?: Partial<SkeletonTheme>,
): SkeletonTheme {
  return colorScheme === 'auto'
    ? mergeTheme(AUTO_THEME, overrides)
    : resolveTheme(colorScheme, overrides);
}

/** Which colors of `theme` replace the page's own. */
export function readCustomColors(theme: Partial<SkeletonTheme> = {}) {
  // SHADCN_THEME only names the defaults, so a tinted shadcn card still keeps its color.
  const isCustom = (key: (typeof KEYS)[number]) =>
    theme[key] !== undefined && theme[key] !== SHADCN_THEME[key];
  return {
    keepBoneColor: isCustom('baseColor'),
    themedBackground: isCustom('cardBackgroundColor'),
    themedBorder: isCustom('cardBorderColor'),
  };
}
