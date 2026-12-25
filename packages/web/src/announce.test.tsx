import { act, StrictMode, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { syncSkeleton, releaseSkeleton } from './binding.js';
import { AutoSkeleton } from './index.js';
import { createSkeleton } from './vanilla.js';

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  cleanup();
  document.body.innerHTML = '';
  vi.useRealTimers();
});

const advance = (ms: number) => act(() => vi.advanceTimersByTime(ms));
/** The live regions, without the skeleton itself, which is a busy status while loading. */
const regions = () => [...document.querySelectorAll('[role=status]:not([aria-busy])')];
const announced = () => regions().map((region) => region.textContent);

describe('AutoSkeleton loadedMessage', () => {
  const ui = (loading: boolean, loadedMessage?: string): ReactNode => (
    <StrictMode>
      <AutoSkeleton loading={loading} loadedMessage={loadedMessage}><p>Name</p></AutoSkeleton>
    </StrictMode>
  );

  it('is announced once loading ends, and is gone again later', () => {
    const { rerender, container } = render(ui(true, 'Orders loaded'));
    advance(1000);
    expect(regions()).toEqual([]);

    rerender(ui(false, '2 orders loaded'));
    // Screen readers only notice a change, so the region is there first.
    expect(announced()).toEqual(['']);
    expect(container.contains(regions()[0]!)).toBe(true);
    advance(100);
    expect(announced()).toEqual(['2 orders loaded']);
    rerender(ui(false, '3 orders loaded'));
    expect(announced()).toEqual(['2 orders loaded']);
    advance(5000);
    expect(regions()).toEqual([]);
  });

  it('is not announced without a load, without a message, or when loading starts again', () => {
    const { rerender } = render(ui(false, 'Loaded'));
    advance(200);
    expect(regions()).toEqual([]);

    rerender(ui(true));
    rerender(ui(false));
    advance(200);
    expect(regions()).toEqual([]);

    rerender(ui(true, 'Loaded'));
    rerender(ui(false, 'Loaded'));
    advance(50);
    rerender(ui(true, 'Loaded'));
    advance(200);
    expect(regions()).toEqual([]);
  });

  it('is not announced when the component is removed while loading', () => {
    const { rerender } = render(ui(true, 'Loaded'));
    rerender(<p>Other page</p>);
    advance(200);
    expect(regions()).toEqual([]);
  });
});

describe('createSkeleton loadedMessage', () => {
  const createHost = () => {
    const host = document.body.appendChild(document.createElement('div'));
    host.innerHTML = '<p>Name</p>';
    return host;
  };

  it('is announced after stop(), and leaves nothing behind', () => {
    const host = createHost();
    const skeleton = createSkeleton(host, { minDuration: 300, loadedMessage: 'Loaded' });
    skeleton.stop();
    skeleton.start();
    skeleton.stop();
    advance(200);
    expect(regions()).toEqual([]);
    advance(200);
    expect(announced()).toEqual(['Loaded']);

    skeleton.start();
    expect(regions()).toEqual([]);
    advance(300);
    skeleton.stop();
    advance(5100);
    expect(host.outerHTML).toBe('<div><p>Name</p></div>');
  });

  it('uses the message of the last update in Vue and Svelte, and is silent when they remove it', () => {
    const host = createHost();
    syncSkeleton(host, { loading: true, loadedMessage: '0 orders loaded' });
    const overlay = host.querySelector('.autoskel-overlay');
    syncSkeleton(host, { loading: true, loadedMessage: '1 order loaded' });
    expect(host.querySelector('.autoskel-overlay')).toBe(overlay);
    syncSkeleton(host, { loading: false, loadedMessage: '2 orders loaded' });
    advance(100);
    expect(announced()).toEqual(['2 orders loaded']);

    syncSkeleton(host, { loading: true, loadedMessage: 'Loaded' });
    releaseSkeleton(host);
    advance(100);
    expect(regions()).toEqual([]);
  });
});
