import type { ReactNode } from 'react';
import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AutoSkeleton, type AutoSkeletonProps } from './index.js';

let name = '';
let id = 0;
let width = 300;
beforeEach(() => {
  // Layouts stay in memory, so every test uses its own name.
  name = `layout-${id++}`;
  width = 300;
  localStorage.clear();
  vi.useFakeTimers();
  // As high as `data-height`, or as what is inside.
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLElement,
  ) {
    const inner = this.querySelector<HTMLElement>('[data-height]');
    return new DOMRect(0, 0, width, Number(this.dataset.height ?? inner?.dataset.height ?? 0));
  });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  document.documentElement.className = '';
});

const ui = (loading: boolean, children?: ReactNode, props: Partial<AutoSkeletonProps> = {}) => (
  <AutoSkeleton loading={loading} remember={name} {...props}>
    {children}
  </AutoSkeleton>
);
const real = <button data-height="80">Real secret</button>;
const sample = <button data-height="20">Sample</button>;
const heights = () =>
  [...document.querySelectorAll<HTMLElement>('.autoskel-bone')].map((bone) => bone.style.height);
const content = () => document.querySelector<HTMLElement>('.autoskel-root > div')!;
const settle = () => vi.advanceTimersByTime(2000);
/** Shows `children` for a while, and removes them again. */
function visit(children: ReactNode = real, props?: Partial<AutoSkeletonProps>) {
  render(ui(false, children, props));
  settle();
  cleanup();
}

it('draws the real content of the last time, also without sample data', () => {
  visit();
  const { rerender } = render(ui(true));
  expect(heights()).toEqual(['80px']);
  expect(content().style.height).toBe('80px');
  rerender(ui(true, sample));
  expect(heights()).toEqual(['80px']);

  rerender(ui(false, real));
  expect(heights()).toEqual([]);
  expect(content().getAttribute('style') ?? '').toBe('');
});

it('uses the sample data until something is known', () => {
  render(ui(true, sample));
  expect(heights()).toEqual(['20px']);
  expect(content().style.height).toBe('');
});

it('stores no text', () => {
  visit();
  const stored = localStorage.getItem(`autoskel-layout:${name}`);
  expect(JSON.parse(stored!)).toHaveLength(1);
  expect(stored).not.toContain('secret');
});

it('reads an earlier visit, and ignores anything else in there', () => {
  visit();
  const stored = localStorage.getItem(`autoskel-layout:${name}`)!;
  name += '-next';
  localStorage.setItem(`autoskel-layout:${name}`, stored);
  render(ui(true, sample));
  expect(heights()).toEqual(['80px']);
  for (const broken of ['{', '{}', '[null, {"rects": 1}]']) {
    cleanup();
    name += '-broken';
    localStorage.setItem(`autoskel-layout:${name}`, broken);
    render(ui(true, sample));
    expect(heights()).toEqual(['20px']);
  }
});

it('needs about the same width and the same color scheme', () => {
  visit();
  width = 285; // A scrollbar
  render(ui(true, sample));
  expect(heights()).toEqual(['80px']);
  cleanup();
  width = 200;
  render(ui(true, sample));
  expect(heights()).toEqual(['20px']);
  cleanup();
  width = 300;
  document.documentElement.className = 'dark';
  render(ui(true, sample));
  expect(heights()).toEqual(['20px']);
});

it('keeps a layout for each width', () => {
  visit();
  width = 200;
  visit(<button data-height="160">Real</button>);
  for (const [size, height] of [[300, '80px'], [200, '160px']] as const) {
    width = size;
    render(ui(true));
    expect(heights()).toEqual([height]);
    cleanup();
  }
});

it('measures again with kept content', () => {
  const kept = <h2 data-skeleton="keep">Title</h2>;
  visit(<>{kept}{real}</>);
  expect(localStorage.length).toBe(0);
  visit();
  render(ui(true, <>{kept}{sample}</>));
  expect(heights()).toEqual(['20px']);
});

it('waits for a skeleton inside of it', () => {
  const inner = (loading: boolean) =>
    ui(false, <AutoSkeleton loading={loading}>{real}</AutoSkeleton>);
  const { rerender } = render(inner(true));
  settle();
  expect(localStorage.length).toBe(0);
  rerender(inner(false));
  settle();
  expect(localStorage.length).toBe(1);
});

it('waits for a skeleton around it', () => {
  const outer = (loading: boolean) => (
    <AutoSkeleton loading={loading}>{ui(false, real)}</AutoSkeleton>
  );
  const { rerender } = render(outer(true));
  settle();
  expect(localStorage.length).toBe(0);
  rerender(outer(false));
  settle();
  expect(localStorage.length).toBe(1);
});

it('does nothing extra without a name', () => {
  visit(real, { remember: undefined });
  expect(localStorage.length).toBe(0);
  expect(vi.getTimerCount()).toBe(0);
});

it('works when storage is blocked', () => {
  vi.spyOn(globalThis, 'localStorage', 'get').mockImplementation(() => {
    throw new Error('blocked');
  });
  visit();
  render(ui(true));
  expect(heights()).toEqual(['80px']);
});
