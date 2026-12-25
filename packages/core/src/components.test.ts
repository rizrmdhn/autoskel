import { createElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { SkeletonRepeat } from './components.js';
import { SkeletonProvider, DEFAULT_SKELETON_CONFIG } from './context.js';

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
