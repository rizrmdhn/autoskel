import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { scanDomForSkeleton } from './scanner.js';
import { createSkeleton } from './vanilla.js';

/** Every element is 100 x 20, and text gets the rect of its parent. */
beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(0, 0, 100, 20),
  );
  vi.spyOn(Range.prototype, 'getClientRects').mockReturnValue([] as unknown as DOMRectList);
});
afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = '';
});

/** Gives each `<x-*>` element the shadow tree of its name. */
function render(html: string, shadows: Record<string, string> = {}): HTMLElement {
  document.body.innerHTML = `<div id="host">${html}</div>`;
  for (const [name, shadow] of Object.entries(shadows)) {
    for (const el of document.querySelectorAll(name)) {
      el.attachShadow({ mode: 'open' }).innerHTML = shadow;
    }
  }
  return document.querySelector<HTMLElement>('#host')!;
}
const roles = (el: HTMLElement) => scanDomForSkeleton(el).map(({ role }) => role);
const CARD = '<style>p{}</style><div style="background: rgb(255, 0, 0)"><slot name="title">Untitled</slot><slot></slot></div>';

it('draws the shadow tree of a web component, with its slots filled', () => {
  expect(roles(render('<x-button>Buy</x-button>', { 'x-button': '<button><slot></slot></button>' }))).toEqual(['control']);
  expect(
    roles(render('<x-card><img slot="title"><button>Buy</button></x-card>', { 'x-card': CARD })),
  ).toEqual(['card', 'media', 'control']);
});

it('does not draw what has no slot, or a hidden one', () => {
  expect(roles(render('<x-a>Text</x-a>', { 'x-a': '<p></p>' }))).toEqual([]);
  expect(roles(render('<x-a>Text</x-a>', { 'x-a': '<slot style="display: none"></slot>' }))).toEqual([]);
});

it('draws a badge whose text comes from a slot as one bone', () => {
  const shadow = '<span style="background: rgb(255, 0, 0)"><slot></slot></span>';
  expect(roles(render('<x-badge>New</x-badge>', { 'x-badge': shadow }))).toEqual(['control']);
});

it('leaves the component itself visible around kept content', () => {
  const host = render('<x-card><h3 data-skeleton="keep">Title</h3><button>Buy</button></x-card>', { 'x-card': CARD });
  expect(roles(host)).toEqual(['control']);
});

it('follows changes inside a shadow tree', async () => {
  const host = render('<x-a></x-a>', { 'x-a': '<img>' });
  const skeleton = createSkeleton(host);
  skeleton.start();
  const count = () => host.querySelectorAll('.autoskel-bone').length;
  expect(count()).toBe(1);
  host.querySelector('x-a')!.shadowRoot!.append(document.createElement('button'));
  await vi.waitFor(() => expect(count()).toBe(2));
  skeleton.stop();
});

it('does not look for slots on a page without web components', () => {
  const styles = vi.spyOn(window, 'getComputedStyle');
  scanDomForSkeleton(render('<p>Text</p><slot><b>Text</b></slot>'));
  // The container for its background, and then every element once.
  expect(styles).toHaveBeenCalledTimes(5);
});
