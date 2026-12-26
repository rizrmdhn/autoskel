import type { ReactNode, Ref } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import { createNativeAutoSkeleton, type NativeAutoSkeletonProps, type RNPrimitives } from './index.js';
import { mockRN, type Props } from '../test/mock-rn.js';

const SCREEN = { width: 400, height: 800 };
/** Where each bone is, by its width, which is unique in these tests. */
let top: Record<string, number>;

class Value {
  interpolate = () => 0;
  setValue() {}
}

const Box = ({ children, style, ref, ...rest }: Props) => {
  const { width, opacity } = (style ?? {}) as { width?: number; opacity?: unknown };
  return (
    <div
      ref={ref as Ref<HTMLDivElement>}
      data-role={rest['data-skeleton-role'] as string}
      data-width={width}
      data-fades={opacity instanceof Value}
    >
      {children as ReactNode}
    </div>
  );
};

function draw(props: Partial<NativeAutoSkeletonProps> = {}, primitives: Partial<RNPrimitives> = {}) {
  const { AutoSkeleton, Skel } = createNativeAutoSkeleton(
    mockRN({
      View: Box,
      Dimensions: { get: () => SCREEN },
      Platform: { OS: 'ios', constants: { reactNativeVersion: { major: 0, minor: 82 } } },
      ...primitives,
      Animated: { View: Box, Value: Value as unknown as RNPrimitives['Animated']['Value'] },
    }),
  );
  const ui = (loading: boolean) => (
    <AutoSkeleton loading={loading} {...props}>
      <Skel.Image style={{ width: 10, height: 20 }} />
      <Skel.Image style={{ width: 11, height: 20 }} />
    </AutoSkeleton>
  );
  const { container, rerender, unmount } = render(ui(true));
  const bones = () => [...container.querySelectorAll('[data-role=media]')];
  return {
    fades: () => bones().map((bone) => bone.getAttribute('data-fades') === 'true'),
    highlights: () => bones().map((bone) => bone.childElementCount > 0),
    end: () => rerender(ui(false)),
    unmount,
  };
}

const wait = () => act(() => vi.advanceTimersByTime(500));

beforeEach(() => {
  top = { 10: 0, 11: 5000 };
  vi.useFakeTimers();
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    return new DOMRect(0, top[this.dataset.width!] ?? 0, 10, 20);
  });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('bones far outside of the screen', () => {
  it('stop fading, and start again when they come close', () => {
    const { fades } = draw();
    expect(fades()).toEqual([true, true]);
    wait();
    expect(fades()).toEqual([true, false]);

    top = { 10: -5000, 11: 0 };
    wait();
    expect(fades()).toEqual([false, true]);
  });

  it('keep fading up to one screen away', () => {
    top = { 10: -SCREEN.height, 11: SCREEN.height * 2 - 1 };
    const { fades } = draw();
    wait();
    expect(fades()).toEqual([true, true]);
  });

  it('have no highlight with shimmer', () => {
    vi.stubGlobal('nativeFabricUIManager', {});
    const { highlights } = draw({ animation: 'shimmer' });
    expect(highlights()).toEqual([true, true]);
    wait();
    expect(highlights()).toEqual([true, false]);
  });

  it('are not looked for when nothing is animated, or after loading', () => {
    draw({ animation: 'none' });
    draw({ boneComponent: () => null });
    expect(vi.getTimerCount()).toBe(0);

    const first = draw();
    const second = draw();
    expect(vi.getTimerCount()).toBe(2);
    first.end();
    second.unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('keep fading where a ref cannot be measured', () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect', 'get').mockReturnValue(undefined as never);
    const { fades } = draw();
    wait();
    expect(fades()).toEqual([true, true]);
    expect(vi.getTimerCount()).toBe(0);
  });
});
