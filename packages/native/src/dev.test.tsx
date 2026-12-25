import type { ReactNode } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { createNativeAutoSkeleton } from './index.js';
import { mockRN } from '../test/mock-rn.js';

const rn = mockRN();
const { AutoSkeleton, Skel } = createNativeAutoSkeleton(rn);
const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubEnv('NODE_ENV', 'development');
  warn.mockClear();
});
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

const warnings = (children: ReactNode, props = {}) => {
  render(<AutoSkeleton loading {...props}>{children}</AutoSkeleton>);
  vi.advanceTimersByTime(5000);
  cleanup();
  return warn.mock.calls.length;
};

it('warns when nothing is there, and when a custom component does not use Skel', () => {
  const Card = () => <rn.View><rn.Text>Name</rn.Text></rn.View>;
  expect(warnings([])).toBe(1);
  expect(warnings(<Card />)).toBe(2);
  expect(warn.mock.calls[1]![0]).toContain('use Skel.*');
});

it('does not warn when something is drawn or kept', () => {
  const Card = () => <Skel.View><Skel.Text>Name</Skel.Text></Skel.View>;
  expect(warnings(<Card />)).toBe(0);
  expect(warnings(<Card />, { delay: 60_000 })).toBe(0);
  expect(warnings(<Card />, { renderShimmer: () => null })).toBe(0);
  expect(warnings(<rn.Text>Name</rn.Text>)).toBe(0);
  expect(warnings(<rn.Text skeletonRole="keep">Orders</rn.Text>)).toBe(0);
  expect(warnings(<AutoSkeleton loading><Card /></AutoSkeleton>)).toBe(0);
});

it('explains that a list has no items', () => {
  const List = ({ data = [], renderItem }: { data?: string[]; renderItem: (item: string) => ReactNode }) => (
    <>{data.map(renderItem)}</>
  );
  const row = (item: string) => <Skel.Text key={item}>{item}</Skel.Text>;
  expect(warnings(<rn.View><List data={[]} renderItem={row} /></rn.View>)).toBe(1);
  expect(warn.mock.calls[0]![0]).toContain('The list has no `data`');
  expect(warnings(<List renderItem={row} />)).toBe(2);
  expect(warnings(<List data={['A']} renderItem={row} />)).toBe(2);
});

it('warns when a fast load ends without bones', () => {
  const { rerender } = render(<AutoSkeleton loading>{null}</AutoSkeleton>);
  vi.advanceTimersByTime(100);
  rerender(<AutoSkeleton loading={false}><rn.Text>Name</rn.Text></AutoSkeleton>);
  expect(warn).toHaveBeenCalledOnce();
});

it('does not warn in production', () => {
  vi.stubEnv('NODE_ENV', 'production');
  expect(warnings(null)).toBe(0);
});
