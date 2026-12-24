import { act, type ReactNode } from 'react';
import { afterEach, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { DEFAULT_DARK_THEME, DEFAULT_LIGHT_THEME } from '@rizrmdhn/autoskel-core';
import { createNativeAutoSkeleton, type RNPrimitives, type RNStyle } from './index.js';

type Props = Record<string, unknown>;

const loop = { start() {}, stop() {} };
let scheme: string | null = 'light';
const listeners = new Set<() => void>();
const createRN = (props: Partial<RNPrimitives> = {}): RNPrimitives => ({
  View: ({ children }: Props) => <div>{children as ReactNode}</div>,
  Text: ({ children }: Props) => <span>{children as ReactNode}</span>,
  Image: () => <img alt="" />,
  StyleSheet: { flatten: (style) => (Array.isArray(style) ? Object.assign({}, ...style) : style) as RNStyle },
  Animated: {
    View: ({ style }: Props) => <i data-color={(style as RNStyle).backgroundColor} />,
    Value: class {},
    loop: () => loop,
    sequence: () => loop,
    timing: () => loop,
  } as unknown as RNPrimitives['Animated'],
  ...props,
});
const rn = createRN({
  Appearance: {
    getColorScheme: () => scheme,
    addChangeListener: (listener) => {
      listeners.add(listener);
      return { remove: () => listeners.delete(listener) };
    },
  },
});
const setScheme = (next: string | null) =>
  act(() => {
    scheme = next;
    listeners.forEach((listener) => listener());
  });
const color = () => document.querySelector<HTMLElement>('i')!.dataset.color;
const LIGHT = DEFAULT_LIGHT_THEME.baseColor;
const DARK = DEFAULT_DARK_THEME.baseColor;

afterEach(cleanup);

it('follows the system with auto, and stops listening', () => {
  const { AutoSkeleton, Skel } = createNativeAutoSkeleton(rn);
  const { unmount } = render(<AutoSkeleton loading colorScheme="auto"><Skel.Text>A</Skel.Text></AutoSkeleton>);
  expect(color()).toBe(LIGHT);
  setScheme('dark');
  expect(color()).toBe(DARK);
  setScheme(null);
  expect(color()).toBe(LIGHT);
  unmount();
  expect(listeners.size).toBe(0);
});

it('ignores the system without auto, and works without Appearance', () => {
  setScheme('dark');
  const { AutoSkeleton, Skel } = createNativeAutoSkeleton(rn);
  render(<AutoSkeleton loading><Skel.Text>A</Skel.Text></AutoSkeleton>);
  expect(color()).toBe(LIGHT);
  cleanup();
  const bare = createNativeAutoSkeleton(createRN());
  render(<bare.AutoSkeleton loading colorScheme="auto"><bare.Skel.Text>A</bare.Skel.Text></bare.AutoSkeleton>);
  expect(color()).toBe(LIGHT);
});
