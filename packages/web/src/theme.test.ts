import { expect, it } from 'vitest';
import { DEFAULT_DARK_THEME, DEFAULT_LIGHT_THEME } from '@rizrmdhn/autoskel-core';
import { SKELETON_CSS } from './styles.js';
import { resolveWebTheme } from './theme.js';

it('auto reads both presets from the stylesheet, and is light without light-dark()', () => {
  const theme = resolveWebTheme('auto');
  for (const key of ['baseColor', 'highlightColor', 'cardBackgroundColor', 'cardBorderColor'] as const) {
    const [, name, fallback] = theme[key].match(/^var\((--[\w-]+), (.+)\)$/)!;
    expect(fallback).toBe(DEFAULT_LIGHT_THEME[key]);
    expect(SKELETON_CSS).toContain(
      `${name}: light-dark(${DEFAULT_LIGHT_THEME[key]}, ${DEFAULT_DARK_THEME[key]});`,
    );
  }
});

it('keeps overrides with auto, and the plain presets without it', () => {
  expect(resolveWebTheme('auto', { baseColor: 'red' })).toMatchObject({ baseColor: 'red', borderRadius: 8 });
  expect(resolveWebTheme('dark')).toEqual(DEFAULT_DARK_THEME);
  expect(resolveWebTheme('light')).toEqual(DEFAULT_LIGHT_THEME);
});
