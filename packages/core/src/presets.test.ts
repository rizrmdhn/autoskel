import { describe, expect, it } from 'vitest';
import { SHADCN_THEME } from './presets.js';

describe('presets', () => {
  it('exports SHADCN_THEME mapped to shadcn CSS custom properties with adaptive shimmer highlight', () => {
    expect(SHADCN_THEME.baseColor).toBe('var(--muted, #e2e8f0)');
    expect(SHADCN_THEME.highlightColor).toBe(
      'color-mix(in oklab, var(--muted, #e2e8f0) 86%, var(--foreground, #0f172a))',
    );
    expect(SHADCN_THEME.cardBackgroundColor).toBe('var(--card, #ffffff)');
    expect(SHADCN_THEME.cardBorderColor).toBe('var(--border, #e2e8f0)');
  });});
