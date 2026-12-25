import { readFileSync } from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSkeleton, type SkeletonRect } from './vanilla.js';

/** Reads each element's rect from `data-rect="x y width height"`. */
function mockLayout() {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLElement,
  ) {
    const [x = 0, y = 0, width = 0, height = 0] = (this.dataset.rect ?? '').split(' ').map(Number);
    return new DOMRect(x, y, width, height);
  });
  vi.spyOn(Range.prototype, 'getClientRects').mockReturnValue([] as unknown as DOMRectList);
}

const CARD = `
  <article data-rect="10 10 300 200" style="background-color: rgb(255, 255, 255); border: 1px solid rgb(226, 232, 240); border-radius: 16px">
    <img data-rect="26 26 48 48" alt="" style="border-radius: 9999px">
    <h3 data-rect="90 30 160 24">Full name</h3>
    <footer data-rect="11 160 298 49" style="background-color: rgb(241, 245, 249)"><button data-rect="26 170 90 30">Follow</button></footer>
  </article>`;

function mount(content = CARD, attributes = ''): HTMLElement {
  document.body.innerHTML = `<div id="host" data-rect="10 10 300 200" ${attributes}>${content}</div>`;
  return document.querySelector<HTMLElement>('#host')!;
}

const overlays = (host: Element) => host.querySelectorAll('.autoskel-overlay');
const bones = (host: Element) => host.querySelectorAll<HTMLElement>('.autoskel-bone');
const flush = async () => {
  await new Promise((resolve) => setTimeout(resolve));
  await new Promise((resolve) => requestAnimationFrame(resolve));
};

describe('createSkeleton', () => {
  beforeEach(mockLayout);
  afterEach(() => {
    vi.restoreAllMocks();
    document.body.innerHTML = '';
  });

  it('draws the card in its own colors, with a bone for each part', () => {
    const host = mount();
    const skeleton = createSkeleton(host);
    skeleton.start();

    const card = host.querySelector<HTMLElement>('.autoskel-card')!;
    expect(card.style.width).toBe('300px');
    expect(card.style.backgroundColor).toBe('rgb(255, 255, 255)');
    const section = card.querySelector<HTMLElement>('.autoskel-card-section')!;
    expect(section.style.backgroundColor).toBe('rgb(241, 245, 249)');
    // Inside the card's 1px border.
    expect(section.style.left).toBe('0px');
    expect(section.style.top).toBe('149px');

    expect(Array.from(bones(host), (bone) => bone.dataset.skeletonRole).sort()).toEqual([
      'control',
      'media',
      'text',
    ]);
    const avatar = host.querySelector<HTMLElement>('[data-skeleton-role="media"]')!;
    expect(avatar.className).toBe('autoskel-bone');
    expect([avatar.style.left, avatar.style.top, avatar.style.borderRadius]).toEqual([
      '16px',
      '16px',
      '9999px',
    ]);
    skeleton.stop();
  });

  it('leaves the element exactly as it was after stop()', () => {
    const host = mount(
      '<p data-rect="10 10 90 20">Text</p><p inert>Off</p>',
      'class="box" role="region" aria-label="Profile"',
    );
    const before = document.body.innerHTML;
    const skeleton = createSkeleton(host, { ariaLabel: 'Loading profile' });

    skeleton.start();
    expect(host.getAttribute('aria-busy')).toBe('true');
    expect(host.getAttribute('role')).toBe('status');
    expect(host.getAttribute('aria-label')).toBe('Loading profile');
    expect(host.classList.contains('autoskel-host')).toBe(true);
    expect(host.firstElementChild?.hasAttribute('inert')).toBe(true);

    skeleton.stop();
    expect(document.body.innerHTML).toBe(before);
  });

  it('can be started and stopped repeatedly', () => {
    const host = mount();
    const before = document.body.innerHTML;
    const skeleton = createSkeleton(host);
    skeleton.stop();
    skeleton.start();
    skeleton.start();
    expect(overlays(host)).toHaveLength(1);
    skeleton.stop();
    skeleton.stop();
    skeleton.start();
    expect(overlays(host)).toHaveLength(1);
    skeleton.stop();
    expect(document.body.innerHTML).toBe(before);
  });

  it('replaces a skeleton that is already running on the same element', () => {
    const host = mount();
    const before = document.body.innerHTML;
    const first = createSkeleton(host);
    const second = createSkeleton(host, { animation: 'pulse' });
    first.start();
    second.start();
    first.stop();
    expect(overlays(host)).toHaveLength(1);
    expect(host.querySelector('.autoskel-pulse')).not.toBeNull();
    second.stop();
    expect(document.body.innerHTML).toBe(before);
  });

  it('keeps covering content that is replaced while loading', async () => {
    const host = mount();
    const skeleton = createSkeleton(host);
    skeleton.start();

    host.innerHTML = '<p data-rect="10 10 120 20">New</p>';
    await flush();
    expect(overlays(host)).toHaveLength(1);
    expect(host.firstElementChild?.hasAttribute('inert')).toBe(true);
    expect(bones(host)).toHaveLength(1);
    expect(host.querySelector('.autoskel-card')).toBeNull();

    // Copies the overlay and the `inert` attributes too.
    host.innerHTML += '<p data-rect="10 40 120 20">More</p>';
    await flush();
    expect(overlays(host)).toHaveLength(1);
    expect(bones(host)).toHaveLength(2);

    skeleton.stop();
    expect(host.innerHTML).toBe(
      '<p data-rect="10 10 120 20">New</p><p data-rect="10 40 120 20">More</p>',
    );
  });

  it('shows real content set right before stop()', () => {
    const host = mount();
    const skeleton = createSkeleton(host);
    skeleton.start();
    host.innerHTML = '<p>Real</p>';
    skeleton.stop();
    expect(host.innerHTML).toBe('<p>Real</p>');
  });

  it('keeps the bone elements on a rescan, so the shimmer does not restart', async () => {
    const host = mount();
    const skeleton = createSkeleton(host);
    skeleton.start();
    const before = Array.from(bones(host));
    const highlight = host.querySelector('.autoskel-shimmer');
    expect(highlight).not.toBeNull();

    host.querySelector<HTMLElement>('h3')!.dataset.rect = '90 30 200 24';
    host.querySelector('h3')!.className = 'wide';
    await flush();
    expect(Array.from(bones(host))).toEqual(before);
    expect(host.querySelector('.autoskel-shimmer')).toBe(highlight);
    expect(host.querySelector<HTMLElement>('[data-skeleton-role="text"]')!.style.width).toBe('200px');
    skeleton.stop();
  });

  it('does not rescan because of its own changes', async () => {
    const host = mount();
    const skeleton = createSkeleton(host);
    skeleton.start();
    await flush();
    const frames = vi.spyOn(window, 'requestAnimationFrame');
    host.append(document.createElement('p'));
    await flush();
    await flush();
    // One for the added element, and one for each flush.
    expect(frames).toHaveBeenCalledTimes(3);
    skeleton.stop();
  });

  it('tints bones when the element itself is a colored card', () => {
    // happy-dom does not resolve `var()` in the outline color.
    const original = window.getComputedStyle.bind(window);
    vi.spyOn(window, 'getComputedStyle').mockImplementation((el) => {
      const computed = original(el);
      if (!el.classList.contains('autoskel-overlay')) return computed;
      return new Proxy(computed, {
        get: (target, key) =>
          key === 'outlineColor' ? 'rgb(228, 228, 231)' : Reflect.get(target, key),
      });
    });
    const scan = (style: string) => {
      let scanned: SkeletonRect[] = [];
      const host = mount('<p data-rect="20 20 90 20">Text</p>', `style="${style}"`);
      const skeleton = createSkeleton(host, {
        onScan: (rects) => (scanned = rects.length > 0 ? rects : scanned),
      });
      skeleton.start();
      skeleton.stop();
      return scanned[0];
    };
    expect(scan('background-color: rgb(37, 99, 235); color: rgb(255, 255, 255)')?.backgroundColor)
      .toContain('rgb(255, 255, 255) 25%');
    expect(scan('background-color: rgb(255, 255, 255)')?.backgroundColor).toBeUndefined();
  });

  it('aligns bones with the border and scroll position of the element', () => {
    const host = mount(CARD, 'style="border: 3px solid red"');
    host.scrollTop = 40;
    const skeleton = createSkeleton(host);
    skeleton.start();
    expect(host.querySelector<HTMLElement>('.autoskel-overlay')!.style.inset).toBe(
      '37px 0px -40px -3px',
    );
    skeleton.stop();
  });

  it('reports scans, and an empty list on stop()', () => {
    const onScan = vi.fn();
    const skeleton = createSkeleton(mount(), { onScan });
    skeleton.start();
    expect(onScan).toHaveBeenCalledTimes(1);
    expect(onScan.mock.calls[0]?.[0]).toHaveLength(4);
    skeleton.stop();
    expect(onScan).toHaveBeenLastCalledWith([]);
  });

  it('removes the cloak on start() and on stop()', () => {
    const host = mount(CARD, 'data-autoskel-cloak');
    const skeleton = createSkeleton(host);
    skeleton.start();
    expect(host.hasAttribute('data-autoskel-cloak')).toBe(false);
    // Svelte sets it again when the page starts loading while `minDuration` still runs.
    host.setAttribute('data-autoskel-cloak', '');
    skeleton.start();
    expect(host.hasAttribute('data-autoskel-cloak')).toBe(false);
    skeleton.stop();

    host.setAttribute('data-autoskel-cloak', '');
    createSkeleton(host).stop();
    expect(host.hasAttribute('data-autoskel-cloak')).toBe(false);
  });

  it('ignores theme fields that are undefined', () => {
    const host = mount();
    const theme = { baseColor: undefined, animationDurationMs: undefined };
    for (const colorScheme of ['light', 'auto'] as const) {
      const read = (options: object) => {
        const skeleton = createSkeleton(host, { colorScheme, ...options });
        skeleton.start();
        const css = host.querySelector<HTMLElement>('.autoskel-overlay')!.style.cssText;
        skeleton.stop();
        return css;
      };
      expect(read({ theme })).toBe(read({}));
    }
  });

  it('explains a missing element', () => {
    expect(() => createSkeleton(document.querySelector('#missing'))).toThrow(
      'the element was not found',
    );
  });

  it('pulses with one animation for all bones', () => {
    const host = mount();
    const skeleton = createSkeleton(host, { animation: 'pulse' });
    skeleton.start();
    expect(bones(host).length).toBeGreaterThan(1);
    expect(host.querySelectorAll('.autoskel-pulse')).toHaveLength(1);
    skeleton.stop();
  });

  it('only touches the bones that changed', async () => {
    const host = mount();
    const skeleton = createSkeleton(host);
    skeleton.start();
    const changed = new Set<Node>();
    const observer = new MutationObserver((records) => records.forEach(({ target }) => changed.add(target)));
    observer.observe(host.querySelector('.autoskel-overlay')!, { attributes: true, subtree: true });

    const image = host.querySelector('img')!;
    image.dataset.rect = '26 26 64 64';
    image.style.width = '64px';
    await flush();
    await flush();
    expect([...changed].filter((node) => (node as Element).matches('.autoskel-overlay *'))).toEqual([
      // The highlight has the shape of all bones.
      host.querySelector('.autoskel-shimmer'),
      host.querySelector('[data-skeleton-role="media"]'),
    ]);
    observer.disconnect();
    skeleton.stop();
  });

  it('does not import React', () => {
    const packages = path.resolve(import.meta.dirname, '../..');
    const seen = new Set<string>();
    /** The only other import allowed, and only for its types. */
    let frameworkType = '';
    const visit = (file: string) => {
      if (seen.has(file)) return;
      seen.add(file);
      const source = readFileSync(file, 'utf8');
      for (const [, from = ''] of source.matchAll(/^(?:import|export|\}).*? from '([^']+)';$/gm)) {
        if (from.startsWith('.')) {
          visit(path.join(path.dirname(file), from.replace(/\.js$/, '.ts')));
        } else {
          if (from === frameworkType) continue;
          expect(from).toBe('@rizrmdhn/autoskel-core/utils');
          visit(path.join(packages, 'core/src/utils.ts'));
        }
      }
    };
    visit(path.join(packages, 'web/src/vanilla.ts'));
    expect(Array.from(seen, (file) => path.basename(file)).sort()).toEqual([
      'announce.ts',
      'classify.ts',
      'clip.ts',
      'color.ts',
      'cover.ts',
      'defaults.ts',
      'dev.ts',
      'draw.ts',
      'geometry.ts',
      'observe.ts',
      'presets.ts',
      'scanner.ts',
      'shadow.ts',
      'styles.ts',
      'surface.ts',
      'sweep.ts',
      'theme.ts',
      'types.ts',
      'utils.ts',
      'vanilla.ts',
    ]);
    for (const [entry, types] of [['vue', 'vue'], ['svelte', 'svelte/attachments']] as const) {
      frameworkType = types;
      visit(path.join(packages, `web/src/${entry}.ts`));
    }
    expect(seen.size).toBe(23);
  });
});
