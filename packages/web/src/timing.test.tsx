import { act, StrictMode } from 'react';
import { hydrateRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { AutoSkeleton, useSkeletonLoading } from './index.js';
import { createSkeleton } from './vanilla.js';

const advance = (ms: number) => act(() => vi.advanceTimersByTime(ms));

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  cleanup();
  document.body.innerHTML = '';
  vi.useRealTimers();
});

/** What a visitor sees. */
function look(root: ParentNode = document): 'content' | 'waiting' | 'skeleton' | 'fading' {
  const overlay = root.querySelector('.autoskel-overlay');
  if (!overlay) return 'content';
  if (overlay.classList.contains('autoskel-fading')) return 'fading';
  return overlay.classList.contains('autoskel-waiting') ? 'waiting' : 'skeleton';
}

describe('AutoSkeleton delay and minDuration', () => {
  const Hook = () => <i>{String(useSkeletonLoading())}</i>;
  const ui = (loading: boolean, delay?: number, minDuration?: number) => (
    <AutoSkeleton loading={loading} delay={delay} minDuration={minDuration}><p>Name</p><Hook /></AutoSkeleton>
  );

  it('changes at once without them', () => {
    const { rerender } = render(ui(true));
    expect(look()).toBe('skeleton');
    rerender(ui(false));
    expect(look()).toBe('content');
    rerender(ui(true));
    expect(look()).toBe('skeleton');
  });

  it('never draws bones when loading ends before the delay', () => {
    const { rerender, container } = render(ui(true, 200, 400));
    expect(look()).toBe('waiting');
    // Sample content must not show, even without bones over it.
    expect(container.querySelector('p')!.parentElement!.style.opacity).toBe('0');
    expect(container.querySelector('i')!.textContent).toBe('true');
    advance(199);
    expect(look()).toBe('waiting');
    rerender(ui(false, 200, 400));
    expect(look()).toBe('content');
    advance(1000);
    expect(look()).toBe('content');
  });

  it('waits again for each load', () => {
    const { rerender } = render(ui(false, 200));
    for (let i = 0; i < 2; i += 1) {
      rerender(ui(true, 200));
      expect(look()).toBe('waiting');
      advance(200);
      expect(look()).toBe('skeleton');
      rerender(ui(false, 200));
      expect(look()).toBe('content');
    }
  });

  it('stays for minDuration after it appeared, not after loading ended', () => {
    const { rerender, container } = render(<StrictMode>{ui(true, 200, 400)}</StrictMode>);
    advance(200);
    advance(100);
    rerender(<StrictMode>{ui(false, 200, 400)}</StrictMode>);
    expect(look()).toBe('skeleton');
    expect(container.querySelector('i')!.textContent).toBe('true');
    advance(299);
    expect(look()).toBe('skeleton');
    advance(1);
    expect(look()).toBe('content');
    expect(container.querySelector('i')!.textContent).toBe('false');
  });

  it('is removed at once when loading took longer than minDuration', () => {
    const { rerender } = render(ui(true, 0, 400));
    advance(400);
    rerender(ui(false, 0, 400));
    expect(look()).toBe('content');
  });

  it('keeps one skeleton when loading starts again while it is held', () => {
    const { rerender } = render(ui(true, 200, 400));
    advance(300);
    rerender(ui(false, 200, 400));
    rerender(ui(true, 200, 400));
    expect(look()).toBe('skeleton');
    advance(1000);
    expect(look()).toBe('skeleton');
    rerender(ui(false, 200, 400));
    expect(look()).toBe('content');
  });

  it('shows server-rendered skeletons without a delay, through hydration', () => {
    const onRecoverableError = vi.fn();
    const host = document.body.appendChild(document.createElement('div'));
    host.innerHTML = renderToString(ui(true, 200));
    expect(look(host)).toBe('skeleton');
    let root!: Root;
    act(() => {
      root = hydrateRoot(host, ui(true, 200), { onRecoverableError });
    });
    expect(look(host)).toBe('skeleton');
    act(() => root.render(ui(false, 200)));
    expect(look(host)).toBe('content');
    act(() => root.render(ui(true, 200)));
    expect(look(host)).toBe('waiting');
    expect(onRecoverableError).not.toHaveBeenCalled();
    act(() => root.unmount());
  });
});

describe('createSkeleton delay and minDuration', () => {
  const setup = (options: { delay?: number; minDuration?: number }) => {
    document.body.innerHTML = '<div id="host"><p>Name</p></div>';
    const host = document.querySelector<HTMLElement>('#host')!;
    return { host, before: host.outerHTML, skeleton: createSkeleton(host, options) };
  };

  it('never draws bones when stopped before the delay', () => {
    const { host, before, skeleton } = setup({ delay: 200, minDuration: 400 });
    skeleton.start();
    expect(look()).toBe('waiting');
    expect(host.querySelector('p')!.hasAttribute('inert')).toBe(true);
    skeleton.stop();
    expect(host.outerHTML).toBe(before);
    vi.advanceTimersByTime(1000);
    expect(host.outerHTML).toBe(before);
  });

  it('stays for minDuration after it appeared', () => {
    const { host, before, skeleton } = setup({ delay: 200, minDuration: 400 });
    skeleton.start();
    vi.advanceTimersByTime(300);
    skeleton.stop();
    skeleton.stop();
    vi.advanceTimersByTime(299);
    expect(look()).toBe('skeleton');
    vi.advanceTimersByTime(1);
    expect(host.outerHTML).toBe(before);
  });

  it('keeps the skeleton when started again while it is held', () => {
    const { skeleton } = setup({ minDuration: 400 });
    skeleton.start();
    skeleton.stop();
    skeleton.start();
    vi.advanceTimersByTime(1000);
    expect(look()).toBe('skeleton');
    skeleton.stop();
    expect(look()).toBe('content');
  });

  it('still draws bones when started twice during the delay', () => {
    const { skeleton } = setup({ delay: 200 });
    skeleton.start();
    skeleton.start();
    vi.advanceTimersByTime(200);
    expect(look()).toBe('skeleton');
    skeleton.stop();
  });

  it('gives way to another skeleton at once', () => {
    const { host, before, skeleton } = setup({ minDuration: 400 });
    skeleton.start();
    const other = createSkeleton(host);
    other.start();
    vi.advanceTimersByTime(1000);
    expect(host.querySelectorAll('.autoskel-overlay')).toHaveLength(1);
    other.stop();
    expect(host.outerHTML).toBe(before);
  });
});

describe('fadeDuration', () => {
  beforeEach(() => {
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 100, 20));
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });
  const onScan = vi.fn();
  const ui = (loading: boolean, props = {}, children = <button>Buy</button>) => (
    <StrictMode>
      <AutoSkeleton loading={loading} fadeDuration={200} onScan={onScan} {...props}>{children}</AutoSkeleton>
    </StrictMode>
  );
  const bones = () => document.querySelectorAll('.autoskel-bone').length;

  it('shows usable content at once, and removes the bones after the fade', () => {
    const { rerender, container } = render(ui(true));
    const overlay = container.querySelector('.autoskel-overlay');
    expect(bones()).toBe(1);
    rerender(ui(false));
    expect(look()).toBe('fading');
    expect(container.querySelector('.autoskel-overlay')).toBe(overlay);
    expect(bones()).toBe(1);
    expect(onScan).toHaveBeenLastCalledWith([]);
    const root = container.querySelector('.autoskel-root')!;
    expect(root.hasAttribute('aria-busy')).toBe(false);
    expect(container.querySelector('button')!.closest('[inert], [aria-hidden], [style*="opacity"]')).toBeNull();
    advance(199);
    expect(look()).toBe('fading');
    advance(1);
    expect(look()).toBe('content');
    rerender(ui(true));
    expect(bones()).toBe(1);
  });

  it('starts after minDuration, and not when the delay showed no bones', () => {
    const props = { delay: 100, minDuration: 300 };
    const { rerender } = render(ui(true, props));
    rerender(ui(false, props));
    expect(look()).toBe('content');
    rerender(ui(true, props));
    advance(100);
    rerender(ui(false, props));
    advance(299);
    expect(look()).toBe('skeleton');
    advance(1);
    expect(look()).toBe('fading');
    advance(200);
    expect(look()).toBe('content');
  });

  it('shows the skeleton again without a delay when loading restarts during the fade', () => {
    const { rerender } = render(ui(true));
    rerender(ui(false));
    advance(100);
    rerender(ui(true, { delay: 100 }));
    expect(look()).toBe('skeleton');
    expect(bones()).toBe(1);
    advance(1000);
    expect(look()).toBe('skeleton');
    rerender(ui(false));
    rerender(ui(true, {}, <></>));
    expect(bones()).toBe(0);
  });

  it('works with createSkeleton, and leaves the element as it was', () => {
    document.body.innerHTML = '<div id="host"><button>Buy</button></div>';
    const host = document.querySelector<HTMLElement>('#host')!;
    const before = host.outerHTML;
    const skeleton = createSkeleton(host, { fadeDuration: 200, delay: 100 });
    skeleton.start();
    skeleton.stop();
    expect(host.outerHTML).toBe(before);

    skeleton.start();
    vi.advanceTimersByTime(100);
    skeleton.stop();
    expect(look()).toBe('fading');
    expect(host.hasAttribute('aria-busy')).toBe(false);
    expect(host.querySelector('button')!.outerHTML).toBe('<button>Buy</button>');
    vi.advanceTimersByTime(200);
    expect(host.outerHTML).toBe(before);

    skeleton.start();
    vi.advanceTimersByTime(100);
    skeleton.stop();
    const other = createSkeleton(host);
    other.start();
    vi.advanceTimersByTime(1000);
    expect(look()).toBe('skeleton');
    expect(host.querySelectorAll('.autoskel-overlay')).toHaveLength(1);
    other.stop();
    expect(host.outerHTML).toBe(before);
  });
});
