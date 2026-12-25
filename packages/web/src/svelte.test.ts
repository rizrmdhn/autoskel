import { flushSync, mount, unmount } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SkeletonOptions } from './svelte.js';
// Compiled in `vitest.config.ts`.
import Page from './fixtures/Page.svelte';

interface Props {
  options: SkeletonOptions;
  name?: string;
  active?: boolean;
  shown?: boolean;
  attached?: boolean;
}

let page: { update(next: Partial<Props>): void } | undefined;
const host = () => document.querySelector<HTMLElement>('#host')!;
const overlay = () => document.querySelector('.autoskel-overlay');
const show = (options: SkeletonOptions) => {
  document.body.innerHTML = '';
  page = mount(Page, { target: document.body, props: { initial: { options } } }) as typeof page;
  flushSync();
};
const update = async (next: Partial<Props>) => {
  page!.update(next);
  flushSync();
  await new Promise((resolve) => setTimeout(resolve));
};

beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 90, 20));
  vi.spyOn(Range.prototype, 'getClientRects').mockReturnValue([] as unknown as DOMRectList);
});
afterEach(async () => {
  if (page) await unmount(page);
  vi.restoreAllMocks();
});

describe('skeleton attachment', () => {
  it('covers the content until loading ends', async () => {
    show({ loading: true });
    expect(overlay()).not.toBeNull();
    await update({ options: { loading: false }, name: 'Ada' });
    expect(overlay()).toBeNull();
    expect(host().className).toBe('card');
    expect(host().querySelector('[inert]')).toBeNull();
    expect(host().textContent).toContain('Bio');
    await update({ options: { loading: true } });
    expect(overlay()).not.toBeNull();
  });

  it('keeps the same skeleton through updates', async () => {
    show({ loading: true });
    const before = overlay();
    await update({ options: { loading: true }, name: 'Ada', active: true });
    expect(overlay()).toBe(before);
    expect(host().lastElementChild).toBe(before);
    expect(host().className.split(' ')).toEqual(
      expect.arrayContaining(['card', 'active', 'autoskel-host', 'autoskel-host-static']),
    );
    expect(host().querySelectorAll(':scope > [inert]')).toHaveLength(2);
  });

  it('keeps minDuration and fadeDuration', async () => {
    show({ loading: true, minDuration: 60, fadeDuration: 60 });
    await update({ options: { loading: false, minDuration: 60, fadeDuration: 60 } });
    expect(host().getAttribute('aria-busy')).toBe('true');
    await vi.waitFor(() => expect(overlay()?.className).toContain('autoskel-fading'), { interval: 5 });
    await vi.waitFor(() => expect(overlay()).toBeNull());
  });

  it('stops when the element or only the attachment is removed', async () => {
    show({ loading: true });
    const element = host();
    await update({ shown: false });
    expect(element.querySelector('.autoskel-overlay')).toBeNull();
    await update({ shown: true });
    expect(overlay()).not.toBeNull();
    await update({ attached: false });
    expect(overlay()).toBeNull();
  });
});
