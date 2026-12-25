import type { ReactNode } from 'react';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AutoSkeletonDefaults, createNativeAutoSkeleton, SkeletonRepeat, type SkeletonStorage } from './index.js';
import { mockRN, type Props } from '../test/mock-rn.js';

const View = ({ children }: Props) => <div>{children as ReactNode}</div>;
const { AutoSkeleton } = createNativeAutoSkeleton(mockRN({ View, Text: View, Image: () => null }));

let name = '';
let id = 0;
beforeEach(() => {
  name = `native-${id++}`;
});
afterEach(cleanup);

const Sample = () => <i />;
const list = (storage: SkeletonStorage | undefined, loading: boolean, count = 0) => (
  <AutoSkeletonDefaults storage={storage}>
    <AutoSkeletonDefaults delay={0}>
      <AutoSkeleton loading={loading}>
        <SkeletonRepeat count={5} remember={name} template={<Sample />}>
          {Array.from({ length: count }, (_, i) => <b key={i} />)}
        </SkeletonRepeat>
      </AutoSkeleton>
    </AutoSkeletonDefaults>
  </AutoSkeletonDefaults>
);
const samples = () => document.querySelectorAll('i').length;

it('reads and writes a synchronous storage', () => {
  const storage = { getItem: vi.fn(() => '2'), setItem: vi.fn() };
  const { rerender } = render(list(storage, true));
  expect(samples()).toBe(2);
  rerender(list(storage, false, 3));
  expect(storage.setItem).toHaveBeenCalledExactlyOnceWith(`autoskel-count:${name}`, '3');
});

it('uses the number of an asynchronous storage once it is there, and asks once', async () => {
  const storage = { getItem: vi.fn(async () => '2'), setItem: vi.fn(async () => {}) };
  const { rerender } = render(list(storage, true));
  expect(samples()).toBe(5);
  rerender(list(storage, true));
  await act(async () => {});
  expect(samples()).toBe(2);
  expect(storage.getItem).toHaveBeenCalledOnce();
});

it('does not replace a newer number with the stored one', async () => {
  let answer = (_: string) => {};
  const storage = {
    getItem: () => new Promise<string>((resolve) => (answer = resolve)),
    setItem: vi.fn(),
  };
  const { rerender } = render(list(storage, true));
  rerender(list(storage, false, 4));
  await act(async () => answer('2'));
  rerender(list(storage, true));
  expect(samples()).toBe(4);
});

it('keeps working when the storage fails', async () => {
  const fail = async () => {
    throw new Error('full');
  };
  const storage = { getItem: fail, setItem: fail };
  const { rerender } = render(list(storage, false, 3));
  await act(async () => {});
  rerender(list(storage, true));
  expect(samples()).toBe(3);
});
