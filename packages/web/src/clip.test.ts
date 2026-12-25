import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { scanDomForSkeleton } from './scanner.js';

/** Reads each element's rect from `data-rect="x y width height"`, and gives text that of its parent. */
beforeEach(() => {
  const rectOf = (el: HTMLElement) => {
    const [x = 0, y = 0, width = 0, height = 0] = (el.dataset.rect ?? '').split(' ').map(Number);
    return new DOMRect(x, y, width, height);
  };
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLElement,
  ) {
    return rectOf(this);
  });
  vi.spyOn(Range.prototype, 'getClientRects').mockReturnValue([] as unknown as DOMRectList);
});
afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = '';
});

function scan(content: string) {
  document.body.innerHTML = `<div id="host" data-rect="0 0 300 400">${content}</div>`;
  return scanDomForSkeleton(document.querySelector<HTMLElement>('#host')!).map(
    ({ role, x, y, width, height }) => [role, x, y, width, height],
  );
}
const image = (rect: string, style = '') => `<img alt="" data-rect="${rect}" style="${style}">`;
const scroller = (content: string, style = '') =>
  `<div data-rect="0 0 100 100" style="overflow-x: auto; overflow-y: auto; ${style}">${content}</div>`;

it('draws only what is visible in a scroll container', () => {
  expect(scan(scroller(image('0 0 40 40') + image('0 80 40 40') + image('0 120 40 40')))).toEqual([
    ['media', 0, 0, 40, 40],
    ['media', 0, 80, 40, 20],
  ]);
});

it('cuts text off where the page does', () => {
  const [bone] = scan('<p data-rect="0 0 80 20" style="overflow-x: hidden"><b data-rect="0 0 250 20">A long title</b></p>');
  expect(bone).toEqual(['text', 0, expect.any(Number), 80, expect.any(Number)]);
});

it('does not look inside rows that are scrolled out of view', () => {
  const styles = vi.spyOn(window, 'getComputedStyle');
  scan(scroller(`<div data-rect="0 200 100 40">${image('0 200 40 40', 'color: red')}</div>`));
  expect(styles.mock.calls.some(([el]) => el.tagName === 'IMG')).toBe(false);
});

it('finds the visible slides of a track that is moved out of view', () => {
  document.body.innerHTML = '';
  vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(300);
  expect(
    scan(scroller(`<div data-rect="-100 0 100 100">${image('-100 0 100 90') + image('0 0 100 90')}</div>`)),
  ).toEqual([['media', 0, 0, 100, 90]]);
});

it('does not cut off what is positioned outside of the scroll container', () => {
  const badge = image('150 0 20 20', 'position: absolute');
  expect(scan(scroller(badge))).toEqual([['media', 150, 0, 20, 20]]);
  expect(scan(scroller(badge, 'position: relative'))).toEqual([]);
});

it('draws a cut off card without a border at that side', () => {
  document.body.innerHTML = `<div id="host" data-rect="0 0 300 400">${scroller(
    `<div data-rect="0 60 100 80" style="border: 1px solid rgb(1, 2, 3)">${image('10 70 20 20')}</div>`,
  )}</div>`;
  const [card] = scanDomForSkeleton(document.querySelector<HTMLElement>('#host')!);
  expect(card).toMatchObject({ role: 'card', y: 60, height: 40, borderWidths: [1, 1, 0, 1] });
});

it('keeps the bone color of one element out of the next', () => {
  document.body.innerHTML = `<div id="host" data-rect="0 0 300 400">
    <div role="img" data-rect="0 0 300 50" style="background-color: rgb(0, 0, 200)"><i></i></div>
    ${image('0 60 40 40')}</div>`;
  const rects = scanDomForSkeleton(document.querySelector<HTMLElement>('#host')!, { boneColor: '#e2e8f0' });
  expect(rects.at(-1)!.backgroundColor).toBeUndefined();
});
