import { act, type ReactNode } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import {
  AutoSkeletonDefaults,
  createNativeAutoSkeleton,
  type NativeAutoSkeletonProps,
} from './index.js';
import { mockRN, type Props } from '../test/mock-rn.js';

const loop = { start: vi.fn(), stop: vi.fn() };
const box = (className: string) => ({ children, style, ref }: Props) => {
  const { left, top, width, height, overflow, backgroundColor } = (style ?? {}) as Record<string, never>;
  return (
    <div
      ref={ref as never}
      className={className}
      style={{ overflowX: className === 'bone' ? 'visible' : (overflow ?? 'visible') }}
      data-color={backgroundColor}
      data-at={className === 'bone' && left !== undefined ? [left, top, width, height].join() : undefined}
    >
      {children as ReactNode}
    </div>
  );
};
const View = box('view');
const components = {
  View,
  Text: View,
  Image: () => <b>content</b>,
  Animated: {
    View: box('bone'),
  },
};
const rn = mockRN(components, loop);
const { AutoSkeleton, Skel } = createNativeAutoSkeleton(rn);

/** Every bone is 40x40 at (50, 70), the scroll view ends at x = 80, and the rest is at (10, 20). */
function mockLayout() {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    if (!this.isConnected) return new DOMRect();
    if (this.matches('.bone, .custom')) return new DOMRect(50, 70, 40, 40);
    if (this.style.overflowX === 'hidden') return new DOMRect(0, 0, 80, 500);
    return new DOMRect(10, 20, 1, 1);
  });
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

const ui = (loading: boolean, props: Partial<NativeAutoSkeletonProps> = {}, content = <Skel.Image />) => (
  <AutoSkeleton loading={loading} fadeDuration={200} {...props}>{content}</AutoSkeleton>
);
const copies = () => [...document.querySelectorAll<HTMLElement>('[data-at]')].map((el) => el.dataset.at);
const advance = (ms: number) => act(() => vi.advanceTimersByTime(ms));

it('fades copies of the bones over the content', () => {
  mockLayout();
  const { rerender, container } = render(ui(true));
  expect(copies()).toEqual([]);
  rerender(ui(false));
  expect(container.textContent).toBe('content');
  expect(copies()).toEqual(['40,50,40,40']);
  advance(199);
  expect(copies()).toHaveLength(1);
  advance(1);
  expect(copies()).toEqual([]);
});

it('keeps the bone color of a colored card', () => {
  mockLayout();
  const card = <Skel.View style={{ backgroundColor: '#2563eb' }}><Skel.Image /></Skel.View>;
  const { rerender } = render(ui(true, {}, card));
  const colorOf = (selector: string) => document.querySelector(selector)?.getAttribute('data-color');
  const color = colorOf('.bone');
  expect(color).toContain('rgba');
  rerender(ui(false, {}, card));
  expect(colorOf('[data-at]')).toBe(color);
});

it('still fades after switching to shimmer while loading', () => {
  mockLayout();
  const { AutoSkeleton, Skel } = createNativeAutoSkeleton(mockRN({ ...components, Platform: { OS: 'web' } }, loop));
  const ui = (loading: boolean, animation: 'pulse' | 'shimmer') => (
    <AutoSkeleton loading={loading} fadeDuration={200} animation={animation}><Skel.Image /></AutoSkeleton>
  );
  const { rerender } = render(ui(true, 'pulse'));
  rerender(ui(true, 'shimmer'));
  rerender(ui(false, 'shimmer'));
  // The copy, and the highlight inside it.
  expect(copies()).toEqual(['40,50,40,40', '0,0,40,']);
});

it('draws bones again when loading restarts during the fade', () => {
  mockLayout();
  const { rerender, container } = render(ui(true));
  rerender(ui(false));
  rerender(ui(true));
  expect(copies()).toEqual([]);
  expect(container.textContent).toBe('');
  expect(document.querySelectorAll('.bone')).toHaveLength(1);
});

it('leaves out what is scrolled out of view', () => {
  mockLayout();
  const content = <rn.View style={{ overflow: 'hidden' }}><Skel.Image /></rn.View>;
  const { rerender } = render(ui(true, {}, content));
  rerender(ui(false, {}, content));
  expect(copies()).toEqual(['40,50,30,40']);
});

it('works with renderShimmer', () => {
  mockLayout();
  const renderShimmer: NativeAutoSkeletonProps['renderShimmer'] = ({ width, height, style }) => {
    const { left, top } = (style ?? {}) as Record<string, unknown>;
    return <i className="custom" data-at={left === undefined ? undefined : [left, top, width, height].join()} />;
  };
  const { rerender } = render(ui(true, { renderShimmer }));
  rerender(ui(false, { renderShimmer }));
  expect(copies()).toEqual(['40,50,40,40']);
});

it('can be a default, and is off without it', () => {
  mockLayout();
  const withDefault = (loading: boolean) => (
    <AutoSkeletonDefaults fadeDuration={200}>
      <AutoSkeleton loading={loading}><Skel.Image /></AutoSkeleton>
    </AutoSkeletonDefaults>
  );
  const { rerender } = render(withDefault(true));
  rerender(withDefault(false));
  expect(copies()).toHaveLength(1);

  cleanup();
  const { rerender: rerenderOff } = render(ui(true, { fadeDuration: 0 }));
  rerenderOff(ui(false, { fadeDuration: 0 }));
  expect(copies()).toEqual([]);
});

it('shows the content at once where refs cannot be measured', () => {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect());
  const { rerender, container } = render(ui(true));
  rerender(ui(false));
  expect(container.textContent).toBe('content');
  expect(copies()).toEqual([]);
});

it('does not fade with Reduce Motion', async () => {
  mockLayout();
  const reduced = createNativeAutoSkeleton({
    ...rn,
    AccessibilityInfo: {
      isReduceMotionEnabled: () => Promise.resolve(true),
      addEventListener: () => ({ remove() {} }),
    },
  });
  const reducedUi = (loading: boolean) => (
    <reduced.AutoSkeleton loading={loading} fadeDuration={200}><reduced.Skel.Image /></reduced.AutoSkeleton>
  );
  const { rerender } = render(reducedUi(true));
  await act(async () => {});
  rerender(reducedUi(false));
  expect(copies()).toEqual([]);
});
