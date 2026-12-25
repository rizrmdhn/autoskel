import { describe, expect, it } from 'vitest';
import { areSkeletonRectsEqual, mergeInlineTextRects, synthesizeTextLines } from './geometry.js';

describe('geometry', () => {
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
  });});
