import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import {
  createNativeAutoSkeleton,
  SkeletonPlaceholder,
  type RNPrimitives,
  type RNStyle,
} from './index.js';

type Props = Record<string, unknown>;

const loop = { start() {}, stop() {} };
const Input = vi.fn((_props: Props) => <input />);
const Touchable = vi.fn(({ children }: Props) => <button>{children as ReactNode}</button>);
const rn: RNPrimitives = {
  View: ({ children }: Props) => <div>{children as ReactNode}</div>,
  Text: ({ children }: Props) => <span>{children as ReactNode}</span>,
  Image: () => <img alt="" />,
  Pressable: ({ children }: Props) => <a>{children as ReactNode}</a>,
  TouchableOpacity: Touchable,
  TextInput: Input,
  StyleSheet: { flatten: (style) => (Array.isArray(style) ? Object.assign({}, ...style) : style) as RNStyle },
  Animated: {
    View: () => <i />,
    Value: class {},
    loop: () => loop,
    sequence: () => loop,
    timing: () => loop,
  } as unknown as RNPrimitives['Animated'],
};
const { AutoSkeleton, Skel } = createNativeAutoSkeleton(rn);
const show = (children: ReactNode, loading = true) =>
  render(<AutoSkeleton loading={loading}>{children}</AutoSkeleton>).container;

afterEach(cleanup);

describe('nested Skel.Text', () => {
  const Total = () => (
    <Skel.Text>Total <Skel.Text>$42 <Skel.Image /></Skel.Text></Skel.Text>
  );

  it('is measured as real text, without bones in it', () => {
    const text = show(<Total />).querySelector('span')!;
    expect(text.outerHTML).toBe('<span>Total <span>$42 <img alt=""></span></span>');
    cleanup();
    expect(show(<rn.Text>Total <Total /></rn.Text>).querySelector('span')!.querySelector('i')).toBeNull();
  });

  it('still counts as loading, so placeholders in it are used', () => {
    const container = show(
      <Skel.Text><SkeletonPlaceholder placeholder="Sample">Real</SkeletonPlaceholder></Skel.Text>,
    );
    expect(container.querySelector('span')!.textContent).toBe('Sample');
  });
});

describe('Skel.TextInput and Skel.TouchableOpacity', () => {
  const Form = () => (
    <Skel.View>
      <Skel.TextInput defaultValue="A" autoFocus />
      <Skel.TouchableOpacity activeOpacity={0.5}><Skel.Text>Save</Skel.Text></Skel.TouchableOpacity>
    </Skel.View>
  );

  it('draw one bone each, and cannot be focused while loading', () => {
    const container = show(<Form />);
    expect(container.querySelectorAll('i')).toHaveLength(2);
    expect(Input.mock.lastCall![0]).toMatchObject({ autoFocus: false, editable: false, style: [expect.anything(), { opacity: 0 }] });
    expect(Touchable.mock.lastCall![0]).toMatchObject({ disabled: true, activeOpacity: 0.5 });
  });

  it('pass every prop on when not loading', () => {
    const container = show(<Form />, false);
    expect(container.querySelector('i')).toBeNull();
    expect(Input.mock.lastCall![0]).toMatchObject({ defaultValue: 'A', autoFocus: true });
    expect(Input.mock.lastCall![0]).not.toHaveProperty('editable');
    expect(Touchable.mock.lastCall![0]).toMatchObject({ activeOpacity: 0.5 });
  });

  it('covers a plain TextInput written directly inside too', () => {
    show(<rn.TextInput autoFocus />);
    expect(Input.mock.lastCall![0]).toMatchObject({ autoFocus: false, editable: false });
  });
});
