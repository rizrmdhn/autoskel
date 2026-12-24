import type { ReactNode } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { createNativeAutoSkeleton, type RNPrimitives, type RNStyle } from './index.js';

type Props = Record<string, unknown>;

const loop = { start() {}, stop() {} };
const View = ({ children }: Props) => <div>{children as ReactNode}</div>;
const rn: RNPrimitives = {
  View,
  Text: ({ children }: Props) => <span>{children as ReactNode}</span>,
  Image: () => <img alt="" />,
  StyleSheet: { flatten: (style) => (Array.isArray(style) ? Object.assign({}, ...style) : style) as RNStyle },
  Animated: {
    View,
    Value: class {},
    loop: () => loop,
    sequence: () => loop,
    timing: () => loop,
  } as unknown as RNPrimitives['Animated'],
};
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
