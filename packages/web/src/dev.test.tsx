import { StrictMode, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { AutoSkeleton, SkeletonPlaceholder, SkeletonRepeat } from './index.js';
import { createSkeleton } from './vanilla.js';

const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
let isRendered = true;

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubEnv('NODE_ENV', 'development');
  isRendered = true;
  vi.spyOn(Element.prototype, 'getClientRects').mockImplementation(
    () => (isRendered ? [{}] : []) as unknown as DOMRectList,
  );
  // Text gets a size, everything empty has none.
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    return new DOMRect(0, 0, 100, this.textContent ? 20 : 0);
  });
  warn.mockClear();
});
afterEach(() => {
  cleanup();
  document.body.innerHTML = '';
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

const ui = (loading: boolean, children?: ReactNode) => (
  <StrictMode>
    <AutoSkeleton loading={loading}>{children}</AutoSkeleton>
  </StrictMode>
);
const image = <img alt="" data-skeleton="media" width="10" height="10" />;
const messages = () => warn.mock.calls.map(([message]) => String(message));

describe('nothing drawn', () => {
  it('warns once when a load stays empty, with the element', () => {
    const { rerender, container } = render(ui(true));
    vi.advanceTimersByTime(999);
    expect(messages()).toEqual([]);
    vi.advanceTimersByTime(5000);
    rerender(ui(false));
    expect(messages()).toEqual([expect.stringContaining('Nothing was drawn while loading')]);
    expect(container.contains(warn.mock.calls[0]![1] as Element)).toBe(true);
  });

  it('warns when a fast load ends empty, even though the real content is there by then', () => {
    const { rerender } = render(ui(true));
    vi.advanceTimersByTime(100);
    rerender(ui(false, <p>Name</p>));
    expect(messages()).toHaveLength(1);
  });

  it('warns when a fallback that drew nothing is removed', () => {
    const { unmount } = render(ui(true));
    vi.advanceTimersByTime(100);
    unmount();
    expect(messages()).toHaveLength(1);
  });

  it('does not warn when bones are drawn, or for StrictMode mounting twice', () => {
    const onScan = vi.fn();
    const { unmount } = render(
      <StrictMode>
        <AutoSkeleton loading onScan={onScan}><p>Name</p><button>Buy</button>{image}</AutoSkeleton>
      </StrictMode>,
    );
    expect(onScan.mock.lastCall![0].length).toBeGreaterThan(0);
    vi.advanceTimersByTime(5000);
    unmount();
    expect(messages()).toEqual([]);
  });

  it('does not warn while hidden with CSS, or when everything is kept', () => {
    isRendered = false;
    const { rerender } = render(ui(true));
    vi.advanceTimersByTime(5000);
    rerender(ui(false));
    isRendered = true;
    cleanup();
    render(ui(true, <h2 data-skeleton="keep">Orders</h2>));
    vi.advanceTimersByTime(5000);
    expect(messages()).toEqual([]);
  });

  it.each(['production', 'test'])('does not warn in %s', (env) => {
    vi.stubEnv('NODE_ENV', env);
    render(ui(true, <div data-skeleton="keep"><SkeletonRepeat count={1} template="A" /></div>));
    render(ui(true));
    vi.advanceTimersByTime(5000);
    expect(messages()).toEqual([]);
  });

  it('works with createSkeleton, also where process is missing', () => {
    const host = document.body.appendChild(document.createElement('div'));
    const skeleton = createSkeleton(host);
    skeleton.start();
    vi.advanceTimersByTime(5000);
    skeleton.stop();
    expect(messages()).toEqual([expect.stringContaining('before calling start()')]);
    expect(warn.mock.calls[0]![1]).toBe(host);

    vi.stubGlobal('process', undefined);
    try {
      skeleton.start();
      skeleton.stop();
    } finally {
      vi.unstubAllGlobals();
    }
    expect(messages()).toHaveLength(1);
  });
});

describe('a skeleton that stays', () => {
  // Far apart, because a page only warns once in 30 seconds.
  it('warns once for the whole page after 30 seconds', () => {
    vi.setSystemTime('2030-01-01');
    render(<>{ui(true, <p>A</p>)}{ui(true, <p>B</p>)}</>);
    vi.advanceTimersByTime(29_999);
    expect(messages()).toEqual([]);
    vi.advanceTimersByTime(60_000);
    expect(messages()).toEqual([expect.stringContaining('Still loading after 30 seconds')]);
    expect(messages()[0]).toContain('set `loading` to `false` on errors');
  });

  it('does not warn when loading ended, or while hidden with CSS', () => {
    vi.setSystemTime('2031-01-01');
    const { rerender } = render(ui(true, <p>A</p>));
    vi.advanceTimersByTime(20_000);
    rerender(ui(false, <p>A</p>));
    isRendered = false;
    render(ui(true, <p>B</p>));
    vi.advanceTimersByTime(60_000);
    expect(messages()).toEqual([]);
  });

  it('works with createSkeleton', () => {
    vi.setSystemTime('2032-01-01');
    const host = document.body.appendChild(document.createElement('div'));
    host.innerHTML = '<p>Name</p>';
    const skeleton = createSkeleton(host);
    skeleton.start();
    vi.advanceTimersByTime(30_000);
    expect(messages()).toEqual([expect.stringContaining('call stop() on errors')]);
    skeleton.stop();
  });
});

describe('missing styles', () => {
  // Checked once per page, so every test starts with a new copy of the package.
  const mount = async (serverHTML: string) => {
    vi.resetModules();
    document.head.innerHTML = '';
    document.body.insertAdjacentHTML('beforeend', serverHTML);
    const { createElement } = await import('react');
    const { render } = await import('@testing-library/react');
    const web = await import('./index.js');
    const card = createElement(web.AutoSkeleton, { loading: true, children: 'Name' });
    const unmounts = [render(card), render(card)];
    unmounts.forEach(({ unmount }) => unmount());
    return web;
  };
  const skeleton = '<div class="autoskel-content-hidden" style="opacity: 0">Name</div>';

  it('warns once when the server sent a skeleton without them', async () => {
    await mount(skeleton);
    expect(messages()).toEqual([expect.stringContaining('Add SKELETON_CSS to the root layout')]);
    expect((warn.mock.calls[0]![1] as Element).textContent).toBe('Name');
  });

  it('does not warn with the styles, or without a skeleton from the server', async () => {
    await mount('<style>.autoskel-content-hidden { opacity: 1 !important }</style>' + skeleton);
    await mount('');
    expect(messages()).toEqual([]);
  });
});

describe('placeholders in kept content', () => {
  const repeat = <SkeletonRepeat count={2} template={<li>Sample</li>} />;

  it('warns once, and names the component', () => {
    const tree = <section><p>Name</p><div data-skeleton="keep"><ul>{[repeat]}</ul></div></section>;
    const { rerender } = render(ui(true, tree));
    rerender(ui(true, <div>{tree}</div>));
    expect(messages()).toEqual([expect.stringContaining('<SkeletonRepeat> is inside')]);
    cleanup();
    render(ui(true, <p data-skeleton="keep"><SkeletonPlaceholder placeholder="Sample" /></p>));
    expect(messages()[1]).toContain('<SkeletonPlaceholder> is inside');
  });

  it('does not warn next to kept content, or in a skeleton of its own', () => {
    render(
      ui(true, <><h2 data-skeleton="keep">Orders</h2><ul>{repeat}</ul>
        <div data-skeleton="keep"><AutoSkeleton loading><ul>{repeat}</ul></AutoSkeleton></div></>),
    );
    expect(messages()).toEqual([]);
  });
});
