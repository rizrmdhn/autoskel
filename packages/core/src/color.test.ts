import { describe, expect, it } from 'vitest';
import { blend, isColoredSurface, looksAlike, parseColor } from './color.js';

describe('color', () => {
  it('reads the same gray from every computed format', () => {
    for (const color of [
      '#f5f5f5',
      '#F5F5F580',
      'rgb(245, 245, 245)',
      'color(srgb 0.9608 0.9608 0.9608)',
      'oklab(0.97 0 0)',
      'oklch(0.97 0 none)',
      'lab(96.52 0 0)',
      'lch(96.52 0 0)',
    ]) {
      expect(parseColor(color)?.[0], color).toBeCloseTo(0.97, 2);
    }
    expect(parseColor('rgba(0, 0, 0, 0.5)')?.[3]).toBe(0.5);
    expect(parseColor('#0008')?.[3]).toBeCloseTo(0.53, 2);
    expect(parseColor('var(--muted)')).toBeNull();
    expect(parseColor('#12345')).toBeNull();
    expect(parseColor(undefined)).toBeNull();
  });

  it('tells colored surfaces from neutral ones', () => {
    const colored = (surface: string, bone: string) =>
      isColoredSurface(parseColor(surface)!, parseColor(bone)!);
    const light = 'rgb(226, 232, 240)';
    const dark = 'rgb(51, 65, 85)';
    expect(colored('rgb(255, 255, 255)', light)).toBe(false);
    expect(colored('rgb(15, 23, 42)', dark)).toBe(false);
    expect(colored('rgb(37, 99, 235)', light)).toBe(true);
    expect(colored('rgb(15, 118, 110)', dark)).toBe(true);
    expect(colored('rgb(15, 23, 42)', light)).toBe(true);
  });

  it('compares the color that is actually seen', () => {
    const white = parseColor('rgb(255, 255, 255)')!;
    const muted = parseColor('oklch(0.97 0 0)')!;
    expect(looksAlike(white, muted)).toBe(false);
    expect(looksAlike(blend(parseColor('oklab(0.97 0 0 / 0.5)')!, white), muted)).toBe(true);
  });
});
