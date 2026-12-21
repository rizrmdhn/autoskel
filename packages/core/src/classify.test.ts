import { describe, expect, it } from 'vitest';
import {
  SHADCN_THEME,
  hasCardChrome,
  isTransparentColor,
  mergeInlineTextRects,
  parseSkeletonRole,
  synthesizeTextLines,
} from './classify.js';

describe('@autoskel/core classify helpers', () => {
  it('detects transparent colors across CSS syntaxes', () => {
    expect(isTransparentColor(undefined)).toBe(true);
    expect(isTransparentColor('')).toBe(true);
    expect(isTransparentColor('transparent')).toBe(true);
    expect(isTransparentColor('rgba(0, 0, 0, 0)')).toBe(true);
    expect(isTransparentColor('rgb(255 255 255 / 0)')).toBe(true);
    expect(isTransparentColor('hsla(200, 50%, 50%, 0)')).toBe(true);
    expect(isTransparentColor('#00000000')).toBe(true);
    expect(isTransparentColor('#fff0')).toBe(true);
    expect(isTransparentColor('oklch(0 0 0 / 0)')).toBe(true);
    expect(isTransparentColor('oklch(0.5 0.1 200 / 0%)')).toBe(true);
    expect(isTransparentColor('color(srgb 0 0 0 / 0%)')).toBe(true);

    expect(isTransparentColor('#ffffff')).toBe(false);
    expect(isTransparentColor('rgb(255, 255, 255)')).toBe(false);
    expect(isTransparentColor('rgba(15, 23, 42, 0.85)')).toBe(false);
    expect(isTransparentColor('#2563ebff')).toBe(false);
    expect(isTransparentColor('oklch(0.97 0 0)')).toBe(false);
    expect(isTransparentColor('oklch(0.5 0.1 200 / 0.8)')).toBe(false);
  });

  it('exports SHADCN_THEME mapped to shadcn CSS custom properties', () => {
    expect(SHADCN_THEME.baseColor).toBe('var(--muted, #e2e8f0)');
    expect(SHADCN_THEME.highlightColor).toBe('var(--accent, #f8fafc)');
    expect(SHADCN_THEME.cardBackgroundColor).toBe('var(--card, #ffffff)');
    expect(SHADCN_THEME.cardBorderColor).toBe('var(--border, #e2e8f0)');
  });

  it('detects card chrome from background, border, or shadow', () => {
    expect(hasCardChrome({ backgroundColor: 'transparent', borderWidth: 0 })).toBe(false);
    expect(
      hasCardChrome({ backgroundColor: 'rgba(0,0,0,0)', borderWidth: 1, borderColor: 'transparent' }),
    ).toBe(false);
    expect(hasCardChrome({ backgroundColor: '#ffffff' })).toBe(true);
    expect(hasCardChrome({ borderWidth: 1, borderColor: '#e2e8f0' })).toBe(true);
    expect(hasCardChrome({ hasShadow: true })).toBe(true);
  });

  it('parses valid explicit skeleton roles', () => {
    expect(parseSkeletonRole('card')).toBe('card');
    expect(parseSkeletonRole('IGNORE')).toBe('ignore');
    expect(parseSkeletonRole(' circle ')).toBe('circle');
    expect(parseSkeletonRole('unknown')).toBeUndefined();
    expect(parseSkeletonRole(null)).toBeUndefined();
  });

  it('merges adjacent inline rects in the same group without merging across columns', () => {
    const result = mergeInlineTextRects([
      { x: 10, y: 20, width: 40, height: 14, borderRadius: 4, groupKey: 'col-1', fontSize: 14 },
      { x: 56, y: 20, width: 50, height: 14, borderRadius: 4, groupKey: 'col-1', fontSize: 14 },
      // Separate grid column on the same vertical line MUST NOT merge
      { x: 64, y: 20, width: 80, height: 14, borderRadius: 4, groupKey: 'col-2', fontSize: 14 },
      // Second line inside col-1 MUST remain distinct
      { x: 10, y: 44, width: 90, height: 14, borderRadius: 4, groupKey: 'col-1', fontSize: 14 },
    ]);

    expect(result).toHaveLength(3);
    expect(result[0]).toMatchObject({ role: 'text', x: 10, y: 20, width: 96, height: 14 });
    expect(result[1]).toMatchObject({ role: 'text', x: 10, y: 44, width: 90, height: 14 });
    expect(result[2]).toMatchObject({ role: 'text', x: 64, y: 20, width: 80, height: 14 });
  });

  it('synthesizes realistic multi-line widths', () => {
    const lines = synthesizeTextLines({ x: 0, y: 0, width: 200, height: 60 }, 3, 14);
    expect(lines).toHaveLength(3);
    expect(lines[0]?.width).toBe(200);
    expect(lines[1]?.width).toBe(188);
    expect(lines[2]?.width).toBeLessThan(200);
    expect(lines[2]!.y).toBeGreaterThan(lines[1]!.y);
  });
});
