import type { ReactNode } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { createNativeAutoSkeleton, type NativeAutoSkeletonProps } from './index.js';
import { mockRN, type Props } from '../test/mock-rn.js';

const Box = ({ children, style, ...rest }: Props) => (
  <div
    data-role={rest['data-skeleton-role'] as string}
    data-color={(style as { backgroundColor?: string } | undefined)?.backgroundColor}
  >
    {children as ReactNode}
  </div>
);
const rn = mockRN({ View: Box });
const { AutoSkeleton, Skel, withSkeleton } = createNativeAutoSkeleton(rn);
const Gradient = (props: { colors: string[]; children?: ReactNode }) => <>{props.children}</>;
const SkelGradient = withSkeleton(Gradient, 'card');

const GRAY = '#e2e8f0';
const WHITE = 'rgba(255, 255, 255, 0.25)';
const DARK = 'rgba(15, 23, 42, 0.25)';

function colorOf(content: ReactNode, props: Partial<NativeAutoSkeletonProps> = {}) {
  const { container } = render(
    <AutoSkeleton loading {...props}>
      {content}
    </AutoSkeleton>,
  );
  return container.querySelector('[data-role=media]')?.getAttribute('data-color');
}
const card = (backgroundColor: string, children: ReactNode = <Skel.Image />) => (
  <Skel.View style={{ backgroundColor }}>{children}</Skel.View>
);

afterEach(cleanup);

describe('bones on a colored card', () => {
  it.each([
    ['#ffffff', GRAY],
    ['transparent', GRAY],
    ['rgba(0, 0, 0, 0.05)', GRAY],
    ['#2563eb', WHITE],
    ['rgb(15, 23, 42)', WHITE],
    ['#fde047', DARK],
  ])('on %s are %s', (background, expected) => {
    expect(colorOf(card(background))).toBe(expected);
  });

  it('look at the nearest card with a color', () => {
    expect(colorOf(card('#2563eb', card('#ffffff')))).toBe(GRAY);
    expect(colorOf(card('#2563eb', card('rgba(255, 255, 255, 0.1)')))).toBe(WHITE);
    expect(colorOf(card('#2563eb', <Skel.View><Skel.Image /></Skel.View>))).toBe(WHITE);
  });

  it('also work in plain elements and gradients', () => {
    const { View, Image } = rn;
    expect(colorOf(<View style={{ backgroundColor: '#2563eb' }}><Image /></View>)).toBe(WHITE);
    const colors = ['#2563eb', '#7c3aed'];
    expect(colorOf(<Gradient colors={colors}><Image /></Gradient>)).toBe(WHITE);
    expect(colorOf(<SkelGradient colors={colors}><Skel.Image /></SkelGradient>)).toBe(WHITE);
  });

  it('keep a custom baseColor', () => {
    expect(colorOf(card('#2563eb'), { theme: { baseColor: '#abcdef' } })).toBe('#abcdef');
    expect(colorOf(card('#2563eb'), { theme: { borderRadius: 4 } })).toBe(WHITE);
  });
});
