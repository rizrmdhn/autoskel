import { afterEach, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import { cleanup, render } from '@testing-library/react';
import { AutoSkeleton, AutoSkeletonDefaults, DEFAULT_DARK_THEME, type AutoSkeletonProps } from './index.js';

afterEach(cleanup);

const card = (props: Partial<AutoSkeletonProps> = {}) => (
  <AutoSkeleton loading {...props}><p>Name</p></AutoSkeleton>
);
const root = () => document.querySelector<HTMLElement>('.autoskel-root')!;
const color = (name: string) => root().style.getPropertyValue(`--autoskel-${name}`);

it('uses the defaults, and props win over them', () => {
  const ui = (props?: Partial<AutoSkeletonProps>) => (
    <AutoSkeletonDefaults ariaLabel="Memuat" delay={200} animation="none">{card(props)}</AutoSkeletonDefaults>
  );
  const { rerender } = render(ui());
  expect(root().getAttribute('aria-label')).toBe('Memuat');
  expect(document.querySelector('.autoskel-waiting')).not.toBeNull();
  expect(document.querySelector('.autoskel-content-animated')).toBeNull();

  // Wrappers often pass `undefined` along.
  rerender(ui({ ariaLabel: undefined, animation: 'pulse' }));
  expect(root().getAttribute('aria-label')).toBe('Memuat');
  expect(document.querySelector('.autoskel-content-animated')).not.toBeNull();

  cleanup();
  render(ui({ delay: 0 }));
  expect(document.querySelector('.autoskel-waiting')).toBeNull();
});

it('merges the theme and nested defaults', () => {
  render(
    <AutoSkeletonDefaults colorScheme="dark" theme={{ baseColor: 'red', highlightColor: 'blue' }}>
      <AutoSkeletonDefaults theme={{ highlightColor: 'green' }}>
        {card({ theme: { animationDurationMs: 900, baseColor: undefined } })}
      </AutoSkeletonDefaults>
    </AutoSkeletonDefaults>,
  );
  expect([color('base'), color('highlight'), color('duration')]).toEqual(['red', 'green', '900ms']);
  expect(color('card-bg')).toBe(DEFAULT_DARK_THEME.cardBackgroundColor);
});

it('follows a changed default, and leaves skeletons outside alone', () => {
  const ui = (baseColor: string) => (
    <AutoSkeletonDefaults theme={{ baseColor }}>{card()}</AutoSkeletonDefaults>
  );
  const { rerender } = render(ui('red'));
  rerender(ui('blue'));
  expect(color('base')).toBe('blue');
  cleanup();
  render(card());
  expect(color('base')).toBe('#e2e8f0');
});

it('is applied on the server', () => {
  const html = renderToString(<AutoSkeletonDefaults theme={{ baseColor: 'red' }}>{card()}</AutoSkeletonDefaults>);
  expect(html).toContain('--autoskel-base:red');
});
