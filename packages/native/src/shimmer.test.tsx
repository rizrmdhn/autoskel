import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { createNativeAutoSkeleton, type RNPrimitives, type SkeletonAnimation } from './index.js';
import { toInvisible } from './shimmer.js';
import { mockRN, type Props } from '../test/mock-rn.js';

const loops = { start: vi.fn(), stop: vi.fn() };
const setValue = vi.fn();
const timing = vi.fn((_value: unknown, _config: { toValue: number; useNativeDriver?: boolean }) => loops);

const Box = ({ children, style, onLayout, ...rest }: Props) => (
  <div
    data-role={rest['data-skeleton-role'] as string}
    data-style={JSON.stringify(style)}
    onClick={() => (onLayout as (e: unknown) => void)?.({ nativeEvent: { layout: { width: 90, height: 20 } } })}
  >
    {children as ReactNode}
  </div>
);

const createRN = (Platform?: RNPrimitives['Platform'], isRTL = false) =>
  mockRN({
    I18nManager: { isRTL },
    View: Box,
    Platform,
    Animated: {
      View: Box,
      Value: class {
        setValue = setValue;
        interpolate = ({ outputRange }: { outputRange: unknown[] }) => outputRange.join('..');
      },
      loop: () => loops,
      timing,
    },
  });

const native = (minor: number) => ({ OS: 'ios', constants: { reactNativeVersion: { major: 0, minor } } });

function draw(Platform?: RNPrimitives['Platform'], animation: SkeletonAnimation = 'shimmer', isRTL = false) {
  const { AutoSkeleton, Skel } = createNativeAutoSkeleton(createRN(Platform, isRTL));
  const ui = (loading: boolean) => (
    <AutoSkeleton loading={loading} animation={animation} theme={{ highlightColor: '#ffffff' }}>
      <Skel.Image style={{ width: '50%' }} />
    </AutoSkeleton>
  );
  const { container, rerender } = render(ui(true));
  const bone = () => container.querySelector('[data-role=media]')!;
  const highlight = () => JSON.parse(bone().firstElementChild?.getAttribute('data-style') ?? 'null');
  return {
    bone,
    highlight,
    end: () => rerender(ui(false)),
    startAgain: () => rerender(ui(true)),
  };
}

beforeEach(() => vi.stubGlobal('nativeFabricUIManager', {}));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe('animation="shimmer"', () => {
  it('moves a highlight over the measured width of each bone', () => {
    const { bone, highlight, end } = draw(native(76));
    expect(highlight()).toBeNull();
    fireEvent.click(bone());
    expect(highlight()).toMatchObject({
      width: 90,
      transform: [{ translateX: '-90..90' }],
      experimental_backgroundImage:
        'linear-gradient(90deg, #ffffff00 0%, #ffffff 50%, #ffffff00 100%)',
    });
    expect(timing.mock.calls.map(([, config]) => config.toValue)).toEqual([1]);
    expect(timing.mock.calls[0]![1].useNativeDriver).toBe(true);

    end();
    expect(loops.stop).toHaveBeenCalledOnce();
  });

  it('starts from the edge again in the next load', () => {
    const { end, startAgain } = draw(native(76));
    end();
    setValue.mockClear();
    timing.mockClear();
    startAgain();
    expect(setValue.mock.calls).toEqual([[0]]);
    expect(setValue.mock.invocationCallOrder[0]).toBeLessThan(loops.start.mock.invocationCallOrder.at(-1)!);
  });

  it('moves from right to left in a right-to-left app', () => {
    const { bone, highlight } = draw(native(76), 'shimmer', true);
    fireEvent.click(bone());
    expect(highlight().transform).toEqual([{ translateX: '90..-90' }]);
  });

  it('uses the standard style on the web', () => {
    vi.unstubAllGlobals();
    const { bone, highlight } = draw({ OS: 'web' });
    fireEvent.click(bone());
    expect(highlight().backgroundImage).toContain('linear-gradient');
    // With the native driver, a loop on the web runs only once.
    expect(timing.mock.calls[0]![1].useNativeDriver).toBe(false);
  });

  it.each([
    ['React Native before 0.76', native(75), true],
    ['the old architecture', native(76), false],
    ['no Platform', undefined, true],
  ])('fades with %s', (_name, Platform, hasFabric) => {
    if (!hasFabric) vi.unstubAllGlobals();
    const { bone, highlight } = draw(Platform);
    fireEvent.click(bone());
    expect(highlight()).toBeNull();
    expect(timing.mock.calls.map(([, config]) => config.toValue)).toEqual([0.45, 1]);
  });

  it('does not measure bones for other animations', () => {
    const { bone, highlight } = draw(native(76), 'pulse');
    fireEvent.click(bone());
    expect(highlight()).toBeNull();
  });
});

it('makes a color invisible without changing it', () => {
  expect(
    ['#abc', '#abcd', '#a1b2c3', '#a1b2c3d4', 'rgb(1, 2, 3)', 'rgba(1 2 3 / 50%)', 'hsl(1 2% 3%)'].map(
      (color) => toInvisible(color, 'base'),
    ),
  ).toEqual(['#abc0', '#abc0', '#a1b2c300', '#a1b2c300', 'rgba(1, 2, 3, 0)', 'rgba(1, 2, 3, 0)', 'base']);
});
