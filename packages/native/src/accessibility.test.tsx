import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { createNativeAutoSkeleton } from './index.js';
import { mockRN, type Props } from '../test/mock-rn.js';

/** Mocks that keep the accessibility props, so queries by role see what a screen reader would. */
function setup(reduceMotion = false, canQueue = true) {
  const View = ({ children, role, accessible, accessibilityLabel, testID, style, ...rest }: Props) => (
    <div
      role={role as string}
      data-testid={testID as string}
      data-accessible={accessible as boolean}
      aria-label={(rest['aria-label'] ?? accessibilityLabel) as string}
      aria-busy={rest['aria-busy'] as boolean}
      aria-hidden={rest['aria-hidden'] as boolean}
      data-style={JSON.stringify(style)}
    >
      {children as ReactNode}
    </div>
  );
  const loop = { start: vi.fn(), stop: vi.fn() };
  let change: (enabled: boolean) => void = () => {};
  const addEventListener = vi.fn((_event: string, handler: typeof change) => {
    change = handler;
  });
  const announce = vi.fn();
  const rn = mockRN({
    AccessibilityInfo: {
      announceForAccessibility: announce,
      ...(canQueue && { announceForAccessibilityWithOptions: announce }),
      isReduceMotionEnabled: () => Promise.resolve(reduceMotion),
      addEventListener,
    },
    View,
    Pressable: ({ children }: Props) => <button type="button">{children as ReactNode}</button>,
    Animated: {
      View,
      timing: () => ({ start: vi.fn(), stop: vi.fn() }),
    },
  }, loop);
  return { rn, loop, announce, addEventListener, change: (on: boolean) => change(on), ...createNativeAutoSkeleton(rn) };
}

const settle = () => act(async () => {});

describe('accessibility', () => {
  afterEach(cleanup);

  it('has one busy status with a label, only while loading', () => {
    const { AutoSkeleton, Skel } = setup();
    const ui = (loading: boolean, ariaLabel?: string) => (
      <AutoSkeleton loading={loading} ariaLabel={ariaLabel}><Skel.Text>Name</Skel.Text></AutoSkeleton>
    );
    const { rerender } = render(ui(true));
    const status = screen.getByRole('status', { name: 'Loading content' });
    expect(status.getAttribute('aria-busy')).toBe('true');
    expect(JSON.parse(status.dataset.style!).position).toBe('absolute');

    rerender(ui(true, 'Loading orders'));
    screen.getByRole('status', { name: 'Loading orders' });
    rerender(ui(false));
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('does not repeat the status for a nested skeleton', () => {
    const { AutoSkeleton, Skel } = setup();
    render(
      <AutoSkeleton loading>
        <AutoSkeleton loading><Skel.Text>Name</Skel.Text></AutoSkeleton>
      </AutoSkeleton>,
    );
    expect(screen.getAllByRole('status')).toHaveLength(1);
  });

  it('announces loadedMessage when loading ends, with the last value', () => {
    const { AutoSkeleton, announce } = setup();
    const ui = (loading: boolean, loadedMessage?: string) => (
      <AutoSkeleton loading={loading} loadedMessage={loadedMessage}><i /></AutoSkeleton>
    );
    const { rerender } = render(ui(true, 'Loaded'));
    rerender(ui(false, '2 orders loaded'));
    rerender(ui(false, '3 orders loaded'));
    expect(announce.mock.calls).toEqual([['2 orders loaded', { queue: true }]]);

    rerender(ui(true));
    rerender(ui(false));
    rerender(ui(true, 'Loaded'));
    rerender(<i />);
    expect(announce).toHaveBeenCalledOnce();
  });

  it('announces without a queue in older versions of React Native', () => {
    const { AutoSkeleton, announce } = setup(false, false);
    const { rerender } = render(<AutoSkeleton loading loadedMessage="Loaded"><i /></AutoSkeleton>);
    rerender(<AutoSkeleton loading={false} loadedMessage="Loaded"><i /></AutoSkeleton>);
    expect(announce.mock.calls).toEqual([['Loaded']]);
  });

  it('does not announce content inside a skeleton that is still loading', () => {
    const { AutoSkeleton, announce } = setup();
    const ui = (loading: boolean) => (
      <AutoSkeleton loading>
        <AutoSkeleton loading={loading} loadedMessage="Loaded"><i /></AutoSkeleton>
      </AutoSkeleton>
    );
    const { rerender } = render(ui(true));
    rerender(ui(false));
    expect(announce).not.toHaveBeenCalled();
  });

  it('keeps the content mounted when loading ends', () => {
    const { AutoSkeleton } = setup();
    const Screen = () => <i />;
    const { rerender } = render(<AutoSkeleton loading><Screen /></AutoSkeleton>);
    const node = document.querySelector('i');
    rerender(<AutoSkeleton loading={false}><Screen /></AutoSkeleton>);
    expect(document.querySelector('i')).toBe(node);
  });

  it('hides sample content and its controls, but not kept ones', () => {
    const { AutoSkeleton, Skel, rn } = setup();
    const Pressable = rn.Pressable!;
    render(
      <AutoSkeleton loading>
        <rn.View>
          <rn.Text>$120</rn.Text>
          <Pressable><rn.Text>Buy</rn.Text></Pressable>
          <Pressable skeletonRole="keep"><rn.Text>Refresh</rn.Text></Pressable>
        </rn.View>
        <Skel.Pressable><Skel.Text>Delete</Skel.Text></Skel.Pressable>
      </AutoSkeleton>,
    );
    expect(screen.getByText('$120').closest('[aria-hidden="true"]')).not.toBeNull();
    expect(screen.getAllByRole('button').map((button) => button.textContent)).toEqual(['Refresh']);
  });

  it('drops container labels made from sample data until loading ends', () => {
    const { AutoSkeleton, Skel, rn } = setup();
    const ui = (loading: boolean) => (
      <AutoSkeleton loading={loading}>
        <rn.View testID="plain" accessible accessibilityLabel="Full name"><rn.Text>A</rn.Text></rn.View>
        <Skel.View testID="skel" accessible aria-label="Full name"><Skel.Text>B</Skel.Text></Skel.View>
      </AutoSkeleton>
    );
    const { rerender } = render(ui(true));
    for (const id of ['plain', 'skel']) {
      expect(screen.getByTestId(id).getAttribute('aria-label')).toBeNull();
      expect(screen.getByTestId(id).dataset.accessible).toBe('false');
    }
    rerender(ui(false));
    expect(screen.getAllByLabelText('Full name')).toHaveLength(2);
  });
});

describe('Reduce Motion', () => {
  afterEach(cleanup);

  it('stops the animation and tells renderShimmer', async () => {
    const { AutoSkeleton, Skel, loop } = setup(true);
    const renderShimmer = vi.fn(() => null);
    const { rerender } = render(<AutoSkeleton loading><Skel.Text>A</Skel.Text></AutoSkeleton>);
    await settle();
    expect(loop.stop).toHaveBeenCalledTimes(loop.start.mock.calls.length);

    rerender(<AutoSkeleton loading renderShimmer={renderShimmer}><Skel.Text>A</Skel.Text></AutoSkeleton>);
    expect(renderShimmer).toHaveBeenLastCalledWith(expect.objectContaining({ animation: 'none' }));
  });

  it('follows changes with one listener for all skeletons', async () => {
    const { AutoSkeleton, SkeletonBone, Skel, loop, addEventListener, change } = setup();
    render(
      <>
        <AutoSkeleton loading><Skel.Text>A</Skel.Text></AutoSkeleton>
        <SkeletonBone />
      </>,
    );
    await settle();
    expect(loop.start).toHaveBeenCalledTimes(2);
    expect(loop.stop).not.toHaveBeenCalled();

    act(() => change(true));
    expect(loop.stop).toHaveBeenCalledTimes(2);
    act(() => change(false));
    expect(loop.start).toHaveBeenCalledTimes(4);
    expect(addEventListener).toHaveBeenCalledOnce();
  });
});
