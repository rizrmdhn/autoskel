import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp, createSSRApp, h, nextTick, ref, shallowRef, withDirectives, type App } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { vSkeleton, type SkeletonDirectiveValue } from './vue.js';

const value = shallowRef<SkeletonDirectiveValue>(true);
const name = ref('Sample');
const active = ref(false);
const shown = ref(true);
const Page = {
  render: () =>
    shown.value
      ? withDirectives(
          h('div', { id: 'host', class: ['card', { active: active.value }] }, [
            h('h3', name.value),
            name.value === 'Sample' ? null : h('p', 'Bio'),
          ]),
          [[vSkeleton, value.value]],
        )
      : null,
};

let app: App | undefined;
const host = () => document.querySelector<HTMLElement>('#host')!;
const overlays = () => document.querySelectorAll('.autoskel-overlay').length;
const mount = () => {
  document.body.innerHTML = '<main></main>';
  app = createApp(Page);
  app.mount('main');
};

beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 90, 20));
  vi.spyOn(Range.prototype, 'getClientRects').mockReturnValue([] as unknown as DOMRectList);
  value.value = true;
  name.value = 'Sample';
  active.value = false;
  shown.value = true;
});
afterEach(() => {
  app?.unmount();
  app = undefined;
  vi.restoreAllMocks();
});

describe('v-skeleton', () => {
  it('covers the content until loading ends', async () => {
    mount();
    expect(overlays()).toBe(1);
    expect(host().getAttribute('aria-busy')).toBe('true');
    value.value = { loading: false };
    name.value = 'Ada';
    await nextTick();
    expect(host().outerHTML.replace('<!---->', '')).toBe(
      '<div id="host" class="card"><h3>Ada</h3><p>Bio</p></div>',
    );
    value.value = { loading: true };
    await nextTick();
    expect(overlays()).toBe(1);
  });

  it('survives updates while loading', async () => {
    mount();
    const overlay = host().querySelector('.autoskel-overlay');
    active.value = true;
    name.value = 'Longer name';
    await nextTick();
    await nextTick();
    expect(host().className).toBe('card active autoskel-host autoskel-host-static');
    expect(host().lastElementChild).toBe(overlay);
    expect(host().querySelectorAll(':scope > [inert]')).toHaveLength(2);
  });

  it('only starts again when an option changes, and calls the latest onScan', async () => {
    const first = vi.fn();
    const second = vi.fn();
    value.value = { loading: true, theme: { borderRadius: 4 }, onScan: first };
    mount();
    expect(first).toHaveBeenCalledTimes(1);
    const overlay = host().querySelector('.autoskel-overlay');
    value.value = { loading: true, theme: { borderRadius: 4 }, onScan: second };
    await nextTick();
    expect(host().querySelector('.autoskel-overlay')).toBe(overlay);
    value.value = { loading: true, animation: 'pulse', onScan: second };
    await nextTick();
    expect(host().querySelector('.autoskel-pulse')).not.toBeNull();
    expect(overlays()).toBe(1);
    value.value = { loading: false, onScan: second };
    await nextTick();
    expect(second).toHaveBeenLastCalledWith([]);
    expect(first).toHaveBeenCalledTimes(1);
  });

  it('keeps minDuration', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] });
    value.value = { loading: true, minDuration: 300 };
    mount();
    value.value = { loading: false, minDuration: 300 };
    await nextTick();
    expect(overlays()).toBe(1);
    vi.advanceTimersByTime(300);
    expect(overlays()).toBe(0);
    vi.useRealTimers();
  });

  it('stops when the element is removed', async () => {
    mount();
    const element = host();
    shown.value = false;
    await nextTick();
    expect(element.querySelector('.autoskel-overlay')).toBeNull();
  });

  it('cloaks the server HTML until it is hydrated', async () => {
    const html = await renderToString(createSSRApp(Page));
    expect(html).toContain('data-autoskel-cloak');
    document.body.innerHTML = `<main>${html}</main>`;
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    app = createSSRApp(Page);
    app.mount('main');
    expect(warn).not.toHaveBeenCalled();
    expect(host().hasAttribute('data-autoskel-cloak')).toBe(false);
    expect(overlays()).toBe(1);

    value.value = false;
    expect(await renderToString(createSSRApp(Page))).not.toContain('data-autoskel-cloak');
  });
});
