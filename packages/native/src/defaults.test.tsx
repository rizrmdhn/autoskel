import type { ReactNode } from 'react';
import { afterEach, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import {
  AutoSkeletonDefaults,
  createNativeAutoSkeleton,
  createUniwindAdapter,
  type NativeAutoSkeletonProps,
  type RNPrimitives,
  type RNStyle,
} from './index.js';

type Props = Record<string, unknown>;

const loop = { start() {}, stop() {} };
const View = ({ children, ...props }: Props) => (
  <div aria-label={props['aria-label'] as string}>{children as ReactNode}</div>
);
const rn: RNPrimitives = {
  View,
  Text: View,
  Image: () => null,
  StyleSheet: { flatten: (style) => (Array.isArray(style) ? Object.assign({}, ...style) : style) as RNStyle },
  Animated: {
    View: ({ children, style }: Props) => {
      const { width, backgroundColor } = style as { width?: number; backgroundColor?: string };
      return <div className="bone" data-look={`${width} ${backgroundColor}`}>{children as ReactNode}</div>;
    },
    Value: class {},
    loop: () => loop,
    sequence: () => loop,
    timing: () => loop,
  } as unknown as RNPrimitives['Animated'],
};
const { AutoSkeleton, Skel } = createNativeAutoSkeleton(rn);
const look = () => document.querySelector<HTMLElement>('.bone')?.dataset.look;
const Avatar = () => <Skel.Image className="avatar" />;
const card = (props: Partial<NativeAutoSkeletonProps> = {}) => (
  <AutoSkeleton loading {...props}><Avatar /></AutoSkeleton>
);

afterEach(cleanup);

it('shares the style adapter, theme and label, and props win', () => {
  const uniwind = createUniwindAdapter(() => ({ width: 48, height: 48 }));
  const ui = (props?: Partial<NativeAutoSkeletonProps>) => (
    <AutoSkeletonDefaults styleAdapter={uniwind} theme={{ baseColor: 'red' }} ariaLabel="Memuat">
      {card(props)}
    </AutoSkeletonDefaults>
  );
  const { rerender, queryByLabelText } = render(ui());
  expect(look()).toBe('48 red');
  expect(queryByLabelText('Memuat')).not.toBeNull();

  rerender(ui({ theme: { baseColor: 'blue' }, resolveClassName: () => ({ width: 20, height: 20 }) }));
  expect(look()).toBe('20 blue');
});

it('lets boneComponent win over a default renderShimmer', () => {
  const ui = (props?: Partial<NativeAutoSkeletonProps>) => (
    <AutoSkeletonDefaults renderShimmer={() => <b>default</b>}>{card(props)}</AutoSkeletonDefaults>
  );
  const { rerender, container } = render(ui());
  expect(container.textContent).toBe('default');
  rerender(ui({ boneComponent: () => <i>own</i> }));
  expect(container.textContent).toBe('own');
});
