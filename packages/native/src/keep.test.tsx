import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createNativeAutoSkeleton, type RNPrimitives, type RNStyle } from './index.js';
import { containsKept } from './kept.js';

type Props = Record<string, unknown>;

const View = ({ children, pointerEvents, testID, ...rest }: Props) => (
  <div
    data-testid={testID as string}
    data-pointer-events={pointerEvents as string}
    data-role={rest['data-skeleton-role'] as string}
  >
    {children as ReactNode}
  </div>
);
const Text = ({ children, accessible }: Props) => (
  <span data-measured={accessible === false}>{children as ReactNode}</span>
);
const Pressable = ({ children, onPress, disabled }: Props) => (
  <button type="button" disabled={Boolean(disabled)} onClick={onPress as () => void}>
    {typeof children === 'function' ? children({ pressed: false }) : (children as ReactNode)}
  </button>
);
const animation = { start: vi.fn(), stop: vi.fn() };
const rn: RNPrimitives = {
  View,
  Text,
  Image: () => <img alt="" />,
  Pressable,
  StyleSheet: { flatten: (style) => (Array.isArray(style) ? Object.assign({}, ...style) : style) as RNStyle },
  Animated: {
    View,
    Value: class {},
    loop: () => animation,
    sequence: () => animation,
    timing: () => animation,
  } as unknown as RNPrimitives['Animated'],
};
const { AutoSkeleton, Skel } = createNativeAutoSkeleton(rn);
const isMeasured = (text: string) => screen.getByText(text).dataset.measured === 'true';

describe('skeletonRole="keep"', () => {
  afterEach(cleanup);

  it('leaves Skel components and everything inside them as they are', () => {
    const onPress = vi.fn();
    const Card = () => (
      <Skel.View testID="card">
        <Skel.Text skeletonRole="keep">Balance</Skel.Text>
        <Skel.Text>$120</Skel.Text>
        <Skel.Pressable skeletonRole="keep" onPress={onPress}>
          <Skel.Text>Refresh</Skel.Text>
        </Skel.Pressable>
      </Skel.View>
    );
    render(<AutoSkeleton loading><Card /></AutoSkeleton>);

    expect([isMeasured('Balance'), isMeasured('$120'), isMeasured('Refresh')]).toEqual([false, true, false]);
    expect(screen.getByTestId('card').dataset.pointerEvents).toBe('box-none');
    fireEvent.click(screen.getByRole('button'));
    expect(onPress).toHaveBeenCalledOnce();
  });

  it('keeps the content of a Pressable that is a function of its press state', () => {
    const Refresh = () => (
      <Skel.Pressable skeletonRole="keep">
        {(({ pressed }: { pressed: boolean }) => (
          <Skel.Text>{pressed ? 'Refreshing' : 'Refresh'}</Skel.Text>
        )) as unknown as ReactNode}
      </Skel.Pressable>
    );
    const { rerender } = render(<AutoSkeleton loading><Refresh /></AutoSkeleton>);
    expect(isMeasured('Refresh')).toBe(false);
    rerender(<AutoSkeleton loading={false}><Refresh /></AutoSkeleton>);
    expect(isMeasured('Refresh')).toBe(false);
  });

  it('works on plain React Native elements', () => {
    render(
      <AutoSkeleton loading>
        <View testID="outer">
          <View testID="kept" skeletonRole="keep"><Text>Balance</Text></View>
          <View testID="other"><Text>$120</Text></View>
        </View>
      </AutoSkeleton>,
    );
    expect([isMeasured('Balance'), isMeasured('$120')]).toEqual([false, true]);
    expect(screen.getByTestId('outer').dataset.pointerEvents).toBe('box-none');
    expect(screen.getByTestId('kept').dataset.pointerEvents).toBeUndefined();
    // Nothing kept inside, so it stays blocked.
    expect(screen.getByTestId('other').dataset.pointerEvents).toBe('none');
  });

  it('searches each element once', () => {
    const inner = <View><Text>A</Text></View>;
    expect(containsKept(<View>{inner}{[<Text key="b" skeletonRole="keep">B</Text>]}</View>)).toBe(true);
    const read = vi.fn();
    const tracked = <View {...{ get children() { read(); return null; } }} />;
    containsKept(tracked);
    const reads = read.mock.calls.length;
    containsKept(tracked);
    expect(read.mock.calls.length).toBe(reads);
    expect(containsKept(inner)).toBe(false);
  });
});
