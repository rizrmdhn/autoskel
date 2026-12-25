import { describe, expect, it } from 'vitest';
import { hasCardChrome, parseSkeletonRole } from './classify.js';

describe('classify', () => {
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
  });});
