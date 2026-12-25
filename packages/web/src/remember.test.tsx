import type { ReactNode } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AutoSkeleton, SkeletonRepeat } from './index.js';

let name = '';
let id = 0;
beforeEach(() => {
  // The counts stay in memory, so every test uses its own list.
  name = `list-${id++}`;
  localStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const items = (count: number) => Array.from({ length: count }, (_, i) => <li key={i}>Item</li>);
const list = (loading: boolean, content?: ReactNode | (() => ReactNode), props = {}) => (
  <AutoSkeleton loading={loading}>
    <SkeletonRepeat count={4} remember={name} template={<li>Sample</li>} {...props}>
      {content}
    </SkeletonRepeat>
  </AutoSkeleton>
);
const samples = (root: ParentNode = document) =>
  [...root.querySelectorAll('li')].filter((li) => li.textContent === 'Sample').length;
/** Shows `content`, then loads again. */
function reload(content?: ReactNode | (() => ReactNode), props = {}) {
  const { rerender } = render(list(false, content, props));
  rerender(list(true, undefined, props));
  const count = samples();
  cleanup();
  return count;
}

it('repeats the template as often as the list had items', () => {
  render(list(true));
  expect(samples()).toBe(4);
  cleanup();
  expect(reload(items(2))).toBe(2);
  expect(localStorage.getItem(`autoskel-count:${name}`)).toBe('2');
});

it('stays between 1 and count', () => {
  expect(reload(items(9))).toBe(4);
  expect(reload([])).toBe(1);
  expect(reload(items(3), { count: 0 })).toBe(0);
});

it('counts items in functions, fragments and next to other content', () => {
  expect(reload(() => items(2))).toBe(2);
  expect(reload(<><h2>Orders</h2>{items(3)}</>)).toBe(3);
  // The form without `template`, where the children are the sample.
  const old = { template: undefined, fallback: items(2) };
  const { rerender } = render(list(false, <li>Sample</li>, old));
  rerender(list(true, <li>Sample</li>, old));
  expect(samples()).toBe(2);
});

it('keeps the last count when it cannot see the items', () => {
  const OrderList = () => <>{items(1)}</>;
  expect(reload(items(3))).toBe(3);
  expect(reload(<OrderList />)).toBe(3);
  expect(reload(undefined)).toBe(3);
});

it('reads the count of an earlier visit, and ignores anything else in there', () => {
  localStorage.setItem(`autoskel-count:${name}`, '2');
  render(list(true));
  expect(samples()).toBe(2);
  cleanup();
  name += '-broken';
  localStorage.setItem(`autoskel-count:${name}`, 'many');
  render(list(true));
  expect(samples()).toBe(4);
});

it('works when storage is blocked', () => {
  vi.spyOn(globalThis, 'localStorage', 'get').mockImplementation(() => {
    throw new Error('blocked');
  });
  expect(reload(items(2))).toBe(2);
});

it('hydrates with count, and then uses the remembered one', async () => {
  localStorage.setItem(`autoskel-count:${name}`, '2');
  const host = document.body.appendChild(document.createElement('div'));
  host.innerHTML = renderToString(list(true));
  expect(samples(host)).toBe(4);
  const onRecoverableError = vi.fn();
  const root = await act(async () => hydrateRoot(host, list(true), { onRecoverableError }));
  expect(samples(host)).toBe(2);
  expect(onRecoverableError).not.toHaveBeenCalled();
  act(() => root.unmount());
  host.remove();
});

it('stores nothing without a name', () => {
  expect(reload(items(2), { remember: undefined })).toBe(4);
  expect(localStorage.length).toBe(0);
});
