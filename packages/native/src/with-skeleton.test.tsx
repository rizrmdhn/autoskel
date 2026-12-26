import type { ReactNode } from 'react';
import { afterEach, describe, expect, expectTypeOf, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import type { Props } from '../test/mock-rn.js';


vi.mock('react-native', async () => {
  const { mockRN } = await import('../test/mock-rn.js');
  return mockRN({
    AccessibilityInfo: undefined,
    Appearance: undefined,
    Dimensions: undefined,
    I18nManager: undefined,
    Platform: undefined,
    Pressable: undefined,
    ScrollView: undefined,
    // A click stands for the layout of 3 lines, each 24 high.
    View: ({ children, onLayout }: Props) => (
      <div
        onClick={() =>
          (onLayout as ((e: object) => void) | undefined)?.({
            nativeEvent: { layout: { x: 0, y: 0, width: 200, height: 72 } },
          })
        }
      >
        {children as ReactNode}
      </div>
    ),
    TextInput: undefined,
    TouchableOpacity: undefined,
    Animated: {
      View: ({ style }: Props) => <i data-style={JSON.stringify(Object.assign({}, ...[style].flat()))} />,
    },
  });
});

const { Text } = (await import('react-native')) as unknown as Record<string, React.ComponentType<Props>>;
const { AutoSkeleton, withSkeleton } = await import('./react-native.js');
const { jsx } = await import('./jsx/jsx-runtime.js');

const Photo = vi.fn((_props: { source: string; style?: object }) => <video />);
const Icon = vi.fn((_props: Props & { name: string; size?: number }) => <b />);
const Avatar = vi.fn((_props: Props) => <u />);
const Gradient = vi.fn(({ children }: Props & { colors: string[] }) => <section>{children as ReactNode}</section>);

const Title = vi.fn(({ children }: Props & { variant?: string }) => <h2>{children as ReactNode}</h2>);

const SkelPhoto = withSkeleton(Photo, 'media');
const SkelIcon = withSkeleton(Icon);
const SkelAvatar = withSkeleton(Avatar, 'circle');
const SkelGradient = withSkeleton(Gradient, 'card');
const SkelTitle = withSkeleton(Title, 'text');

const show = (children: ReactNode, loading = true) =>
  render(<AutoSkeleton loading={loading}>{children}</AutoSkeleton>).container;
const bones = (container: Element) =>
  [...container.querySelectorAll('i')].map((bone) => JSON.parse(bone.getAttribute('data-style')!) as Props);

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('withSkeleton', () => {
  const In = ({ children }: { children: () => ReactNode }) => children();

  it('does not mount media while loading, and takes its size from style', () => {
    const container = show(<In>{() => <SkelPhoto source="a" style={{ width: 40, height: 30 }} />}</In>);
    expect(Photo).not.toHaveBeenCalled();
    expect(bones(container)).toEqual([expect.objectContaining({ width: 40, height: 30 })]);
  });

  it('gives a block the size of the hidden component', () => {
    const container = show(<In>{() => <SkelIcon name="star" />}</In>);
    const { onLayout, style } = Icon.mock.lastCall![0] as unknown as { onLayout(e: object): void; style: Props[] };
    expect(style.at(-1)).toMatchObject({ opacity: 0 });
    act(() => onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 18, height: 20 } } }));
    expect(bones(container)).toEqual([expect.objectContaining({ width: 18, height: 20 })]);
  });

  it('keeps the own margin of a hidden component, and draws the bone inside of it', () => {
    const container = show(<In>{() => <SkelIcon name="star" style={{ marginTop: 9 }} />}</In>);
    const { onLayout, style } = Icon.mock.lastCall![0] as unknown as { onLayout(e: object): void; style: Props[] };
    // The one from `style` is on the wrapper, and must not apply twice.
    expect(Object.assign({}, ...style)).toEqual({ opacity: 0 });
    act(() => onLayout({ nativeEvent: { layout: { x: 6, y: 6, width: 40, height: 40 } } }));
    expect(bones(container)).toEqual([expect.objectContaining({ top: 6, left: 6, width: 40, height: 40 })]);
  });

  it('finds the margin of a component that reports the layout of its inside', () => {
    const boneFor = (layout: object, props: object = {}) => {
      const container = show(<In>{() => <SkelIcon name="star" {...props} />}</In>);
      const { onLayout } = Icon.mock.lastCall![0] as unknown as { onLayout(e: object): void };
      act(() => onLayout({ nativeEvent: { layout: { x: 0, y: 0, ...layout } } }));
      fireEvent.click(container.querySelector('b')!); // The wrapper is 200 wide and 72 high.
      const [bone] = bones(container);
      cleanup();
      return bone;
    };
    expect(boneFor({ width: 60, height: 60 })).toMatchObject({ top: 6, left: 6, width: 60, height: 60 });
    expect(boneFor({ width: 60, height: 60 }, { size: 44 })).toMatchObject({ top: 6, left: 6, width: 60 });
    // No margin, but stretched by its parent.
    expect(boneFor({ width: 60, height: 72 })).toMatchObject({ top: 0, left: 0, width: 60, height: 72 });
    // An icon alone.
    expect(boneFor({ width: 200, height: 72 }, { size: 24 })).toMatchObject({ top: 0, left: 0, width: 24 });
  });

  it('uses the corner radius from the options, unless style has one', () => {
    const Button = (_props: Props) => null;
    const Cover = (_props: Props) => null;
    const SkelButton = withSkeleton(Button, 'block', { borderRadius: 20 });
    const SkelCover = withSkeleton(Cover, 'media', { borderRadius: 12 });
    const container = show(
      <In>
        {() => (
          <>
            <SkelButton />
            <SkelButton style={{ borderRadius: 3 }} />
            <SkelCover />
          </>
        )}
      </In>,
    );
    expect(bones(container).map((bone) => bone.borderRadius)).toEqual([20, 3, 12]);
    expect(withSkeleton(Button, 'block', { borderRadius: 20 })).toBe(SkelButton);
    expect(withSkeleton(Button, 'block')).not.toBe(SkelButton);
  });

  it('draws the lines of a text component that has its font size from a theme', () => {
    const onTextLayout = vi.fn();
    const container = show(
      <In>{() => <SkelTitle variant="large" onTextLayout={onTextLayout}>Long title</SkelTitle>}</In>,
    );
    const props = Title.mock.lastCall![0] as unknown as { variant: string; onTextLayout(e: object): void };
    expect(props.variant).toBe('large');
    const event = { nativeEvent: { lines: [{}, {}, {}] } };
    act(() => props.onTextLayout(event));
    fireEvent.click(container.querySelector('h2')!);
    expect(bones(container)).toHaveLength(3);
    expect(onTextLayout).toHaveBeenCalledWith(event);
  });

  it('prefers a size prop, and the size in style over both', () => {
    expect(bones(show(<In>{() => <SkelIcon name="star" size={24} />}</In>))).toEqual([
      expect.objectContaining({ width: 24, height: 24 }),
    ]);
    cleanup();
    expect(bones(show(<In>{() => <SkelIcon name="star" size={24} style={{ width: 50 }} />}</In>))).toEqual([
      expect.objectContaining({ right: 0, bottom: 0 }),
    ]);
  });

  it('rounds a circle fully', () => {
    expect(bones(show(<In>{() => <SkelAvatar size={40} />}</In>))[0]).toMatchObject({ width: 40, borderRadius: 9999 });
  });

  it('keeps a card and turns its content into bones', () => {
    const container = show(<In>{() => <SkelGradient colors={['red']}><SkelIcon name="star" /></SkelGradient>}</In>);
    expect(container.querySelectorAll('section i')).toHaveLength(1);
    expect(Gradient.mock.lastCall![0]).toMatchObject({ colors: ['red'], pointerEvents: 'none' });
  });

  it('passes only its own props on when not loading, or with keep', () => {
    const { container } = render(
      <>
        <AutoSkeleton loading={false}><In>{() => <SkelIcon name="star" />}</In></AutoSkeleton>
        <AutoSkeleton loading><In>{() => <SkelIcon name="star" skeletonRole="keep" />}</In></AutoSkeleton>
      </>,
    );
    expect(container.querySelector('i')).toBeNull();
    for (const [props] of Icon.mock.calls) {
      expect(props).not.toHaveProperty('skeletonRole');
      expect(props.style).toBeUndefined();
    }
    cleanup();
    expect(show(<In>{() => <SkelIcon name="star" skeletonRole="ignore" />}</In>).querySelector('b, i')).toBeNull();
  });

  it('covers plain ones written directly inside', () => {
    const container = show(
      <Gradient colors={['red']}>
        <Text>Name</Text>
        <Photo source="a" style={{ width: 40, height: 30 }} />
        <Avatar size={40} />
      </Gradient>,
    );
    expect(container.querySelectorAll('section i')).toHaveLength(3);
    expect(Photo).not.toHaveBeenCalled();
  });

  it('covers plain ones everywhere with the JSX runtime', () => {
    expect(jsx(Photo, { source: 'a' }).type).toBe(SkelPhoto);
    expect(jsx(Icon, { name: 'star' }).type).toBe(SkelIcon);
  });

  it('returns the same component again, and the last role wins', () => {
    expect(withSkeleton(Icon, 'block')).toBe(SkelIcon);
    const Other = () => null;
    const first = withSkeleton(Other, 'block');
    const second = withSkeleton(Other, 'media');
    expect(second).not.toBe(first);
    expect(jsx(Other, {}).type).toBe(second);
  });

  it('keeps the prop types', () => {
    expectTypeOf<React.ComponentProps<typeof SkelPhoto>['source']>().toEqualTypeOf<string>();
    // @ts-expect-error `source` is required
    void (<SkelPhoto />);
  });
});
