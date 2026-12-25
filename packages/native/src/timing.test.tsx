import { act, type ReactNode } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { createNativeAutoSkeleton } from './index.js';
import { mockRN, type Props } from '../test/mock-rn.js';

const loop = { start: vi.fn(), stop: vi.fn() };
const View = ({ children }: Props) => <div>{children as ReactNode}</div>;
const rn = mockRN({
  View,
  Text: ({ children, accessible }: Props) => <span data-sample={accessible === false}>{children as ReactNode}</span>,
  Animated: {
    View: ({ children, style }: Props) => {
      const { opacity, width } = style as { opacity: unknown; width?: number };
      return <div className="bone" data-hidden={opacity === 0} data-width={width}>{children as ReactNode}</div>;
    },
  },
}, loop);
const { AutoSkeleton, Skel } = createNativeAutoSkeleton(rn);
const bones = () => [...document.querySelectorAll<HTMLElement>('.bone')].map((el) => el.dataset.hidden);
const advance = (ms: number) => act(() => vi.advanceTimersByTime(ms));

beforeEach(() => {
  vi.useFakeTimers();
  loop.start.mockClear();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const ui = (loading: boolean, props = {}) => (
  <AutoSkeleton loading={loading} delay={200} minDuration={400} {...props}>
    <Skel.Image style={{ width: 48, height: 48 }} />
    <Skel.Text>Name</Skel.Text>
  </AutoSkeleton>
);

it('hides bones during the delay, but keeps their space and hides the sample text', () => {
  const { rerender, getByText } = render(ui(true));
  expect(bones()).toEqual(['true', 'true']);
  expect(document.querySelector<HTMLElement>('.bone')!.dataset.width).toBe('48');
  expect(getByText('Name').dataset.sample).toBe('true');
  expect(loop.start).not.toHaveBeenCalled();
  rerender(ui(false));
  expect(bones()).toEqual([]);
  advance(1000);
  expect(bones()).toEqual([]);
});

it('stays for minDuration after it appeared', () => {
  const { rerender } = render(ui(true));
  advance(200);
  expect(bones()).toEqual(['false', 'false']);
  expect(loop.start).toHaveBeenCalledOnce();
  rerender(ui(false));
  advance(399);
  expect(bones()).toEqual(['false', 'false']);
  advance(1);
  expect(bones()).toEqual([]);
});

it('holds back custom bones and nested skeletons too', () => {
  const Bone = () => <i />;
  const renderShimmer = vi.fn(() => <b />);
  const { container } = render(ui(true, { boneComponent: Bone }));
  expect(container.querySelector('i')).toBeNull();
  advance(200);
  expect(container.querySelectorAll('i')).toHaveLength(2);
  cleanup();

  render(ui(true, { renderShimmer }));
  expect(renderShimmer).not.toHaveBeenCalled();
  advance(200);
  expect(renderShimmer).toHaveBeenCalled();
  cleanup();

  const nested = (loading: boolean) => (
    <AutoSkeleton loading={loading} delay={200}>
      <AutoSkeleton loading><Skel.Text>Name</Skel.Text></AutoSkeleton>
    </AutoSkeleton>
  );
  render(nested(true));
  expect(bones()).toEqual(['true']);
  cleanup();
  render(nested(false));
  expect(bones()).toEqual(['false']);
});
