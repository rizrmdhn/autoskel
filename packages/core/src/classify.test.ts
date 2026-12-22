import { createElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import {
  SHADCN_THEME,
  areSkeletonRectsEqual,
  hasCardChrome,
  isTransparentColor,
  mergeInlineTextRects,
  parseSkeletonRole,
  synthesizeTextLines,
} from './classify.js';
import { SkeletonRepeat } from './components.js';
import { SkeletonProvider, DEFAULT_SKELETON_CONFIG } from './context.js';

describe('@rizrmdhn/autoskel-core classify helpers', () => {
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
    expect(isTransparentColor('oklch(0.5 0.1 200 / none)')).toBe(true);
    expect(isTransparentColor('rgb(255 255 255 / none)')).toBe(true);
    expect(isTransparentColor('hsl(200 50% 50% / none)')).toBe(true);
    expect(isTransparentColor('color(srgb 0 0 0 / 0%)')).toBe(true);

    expect(isTransparentColor('#ffffff')).toBe(false);
    expect(isTransparentColor('rgb(255, 255, 255)')).toBe(false);
    expect(isTransparentColor('rgba(15, 23, 42, 0.85)')).toBe(false);
    expect(isTransparentColor('#2563ebff')).toBe(false);
    expect(isTransparentColor('oklch(0.97 0 0)')).toBe(false);
    expect(isTransparentColor('oklch(0.5 0.1 200 / 0.8)')).toBe(false);
    expect(isTransparentColor('oklch(1 0 0 / 10%)')).toBe(false);
    expect(isTransparentColor('oklch(0.141 0.005 285.823 / 0.88)')).toBe(false);
  });

  it('exports SHADCN_THEME mapped to shadcn CSS custom properties with adaptive shimmer highlight', () => {
    expect(SHADCN_THEME.baseColor).toBe('var(--muted, #e2e8f0)');
    expect(SHADCN_THEME.highlightColor).toBe(
      'color-mix(in oklab, var(--muted, #e2e8f0) 86%, var(--foreground, #0f172a))',
    );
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

  it('keeps strict weak ordering and merges mixed font-size / superscript rects on the same line', () => {
    const merged = mergeInlineTextRects([
      { x: 80, y: 21, width: 30, height: 14, borderRadius: 4, groupKey: 'p1', fontSize: 14 },
      { x: 10, y: 18, width: 45, height: 18, borderRadius: 4, groupKey: 'p1', fontSize: 18 },
      // Small superscript shifted upward within the vertical band tolerance (cy=24 vs cy=27)
      { x: 58, y: 19, width: 12, height: 10, borderRadius: 3, groupKey: 'p1', fontSize: 10 },
      // Distinct second line
      { x: 10, y: 46, width: 80, height: 14, borderRadius: 4, groupKey: 'p1', fontSize: 14 },
    ]);

    expect(merged).toHaveLength(2);
    expect(merged[0]).toMatchObject({ x: 10, y: 18, width: 100 });
    expect(merged[1]).toMatchObject({ x: 10, y: 46, width: 80 });
  });

  it('compares skeleton rect arrays accurately with areSkeletonRectsEqual', () => {
    const a = [
      { id: 'c-0', role: 'card' as const, x: 0, y: 0, width: 200, height: 100, borderRadius: 12, zIndex: 1, borderWidth: 1 },
    ];
    const b = [
      { id: 'c-0', role: 'card' as const, x: 0, y: 0, width: 200, height: 100, borderRadius: 12, zIndex: 1, borderWidth: 1 },
    ];
    const c = [
      { id: 'c-0', role: 'card' as const, x: 0, y: 0, width: 201, height: 100, borderRadius: 12, zIndex: 1, borderWidth: 1 },
    ];

    expect(areSkeletonRectsEqual(a, a)).toBe(true);
    expect(areSkeletonRectsEqual(a, b)).toBe(true);
    expect(areSkeletonRectsEqual(a, c)).toBe(false);
    expect(areSkeletonRectsEqual(a, [])).toBe(false);
  });
});

describe('@rizrmdhn/autoskel-core SkeletonRepeat safety & lazy fallback', () => {
  afterEach(() => {
    cleanup();
  });

  it('evaluates lazy fallback only when loading is false and handles Infinity count safely', () => {
    const fallbackFn = vi.fn(() => createElement('span', { 'data-testid': 'real' }, 'Loaded'));

    const { rerender } = render(
      createElement(
        SkeletonProvider,
        { value: { ...DEFAULT_SKELETON_CONFIG, loading: true } },
        createElement(
          SkeletonRepeat,
          { count: Number.POSITIVE_INFINITY, fallback: fallbackFn },
          (i: number) => createElement('span', { 'data-testid': 'tpl' }, String(i)),
        ),
      ),
    );

    expect(fallbackFn).not.toHaveBeenCalled();
    expect(screen.queryAllByTestId('tpl')).toHaveLength(0);

    rerender(
      createElement(
        SkeletonProvider,
        { value: { ...DEFAULT_SKELETON_CONFIG, loading: false } },
        createElement(
          SkeletonRepeat,
          { count: 3, fallback: fallbackFn },
          (i: number) => createElement('span', { 'data-testid': 'tpl' }, String(i)),
        ),
      ),
    );

    expect(fallbackFn).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('real').textContent).toBe('Loaded');
  });
});
