import { useState } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AutoSkeleton, type SkeletonRect } from './index.js';
import { createContentCover, findOpenElements } from './cover.js';
import { scanDomForSkeleton } from './scanner.js';
import { SKELETON_CSS } from './styles.js';
import { createSkeleton } from './vanilla.js';

/** Reads each element's rect from `data-rect="x y width height"`. */
beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLElement,
  ) {
    const [x = 0, y = 0, width = 0, height = 0] = (this.dataset.rect ?? '').split(' ').map(Number);
    return new DOMRect(x, y, width, height);
  });
  vi.spyOn(Range.prototype, 'getClientRects').mockReturnValue([] as unknown as DOMRectList);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  document.body.innerHTML = '';
});

const flush = async () => {
  await new Promise((resolve) => setTimeout(resolve));
  await new Promise((resolve) => requestAnimationFrame(resolve));
};

const CARD_HTML = `
  <article id="card" data-rect="0 0 300 200" style="background-color: rgb(255, 255, 255); border: 1px solid rgb(226, 232, 240); border-radius: 16px">
    <h3 id="title" data-skeleton="keep" data-rect="16 16 160 24">Total revenue</h3>
    <p id="value" data-rect="16 50 90 24">$45,231</p>
    <footer id="footer" data-rect="1 150 298 49" style="background-color: rgb(241, 245, 249)"><button data-rect="16 160 90 30">Export</button></footer>
  </article>
  <p id="note" data-rect="0 220 200 20">Updated today</p>`;

function mount(html: string): HTMLElement {
  document.body.innerHTML = `<div id="host" data-rect="0 0 300 300">${html}</div>`;
  return document.querySelector<HTMLElement>('#host')!;
}
const $ = (selector: string) => document.querySelector<HTMLElement>(selector)!;
const isCovered = (selector: string) =>
  $(selector).hasAttribute('data-autoskel-covered') && $(selector).hasAttribute('inert');

describe('data-skeleton="keep"', () => {
  it('opens only the path to kept content, and covers the largest parts next to it', () => {
    const host = mount(CARD_HTML);
    const cover = createContentCover(host);
    cover.sync();

    expect([...cover.open]).toEqual([host, $('#card')]);
    expect(isCovered('#title')).toBe(false);
    expect(isCovered('#card')).toBe(false);
    expect(['#value', '#footer', '#note'].every(isCovered)).toBe(true);
    // The footer already hides what is inside.
    expect(isCovered('#footer button')).toBe(false);

    cover.clear();
    expect(document.querySelectorAll('[inert], [data-autoskel-covered], [data-autoskel-open]')).toHaveLength(0);
  });

  it('opens nothing without kept content, or inside other kept content', () => {
    expect(findOpenElements(mount('<div><p>Text</p></div>')).size).toBe(0);
    const host = mount('<div id="outer" data-skeleton="keep"><p id="p"><b data-skeleton="keep">A</b></p></div>');
    expect([...findOpenElements(host)]).toEqual([host]);
  });

  it('leaves `inert` set by the page alone', () => {
    const host = mount('<p data-skeleton="keep">A</p><p id="off" inert>B</p>');
    const cover = createContentCover(host);
    cover.sync();
    expect(isCovered('#off')).toBe(true);
    cover.clear();
    expect($('#off').outerHTML).toBe('<p id="off" inert="">B</p>');
  });

  it('draws no bone or card over kept content, but still draws the card footer', () => {
    const rects = scanDomForSkeleton(mount(CARD_HTML));
    const cards = rects.filter((rect) => rect.role === 'card');
    expect(cards).toHaveLength(1);
    expect(cards[0]).toMatchObject({
      isFrame: true,
      backgroundColor: 'transparent',
      borderColor: 'transparent',
      borderRadius: 16,
      sections: [{ y: 150, backgroundColor: 'rgb(241, 245, 249)' }],
    });
    const bones = rects.filter((rect) => rect.role !== 'card');
    expect(bones.map(({ role, y }) => [role, Math.round(y)]).sort()).toEqual([
      ['control', 160],
      ['text', 223],
      ['text', 55],
    ]);
  });

  it('draws no card at all when it has nothing left to draw', () => {
    const host = mount(CARD_HTML);
    $('#footer').remove();
    expect(scanDomForSkeleton(host).some((rect) => rect.role === 'card')).toBe(false);
  });

  it('does not turn an element with kept content into a bone', () => {
    const host = mount(
      '<div data-skeleton="block" data-rect="0 0 200 60"><b data-skeleton="keep" data-rect="0 0 50 20">A</b><p data-rect="0 30 90 20">B</p></div>',
    );
    expect(scanDomForSkeleton(host).map((rect) => [rect.role, rect.width])).toEqual([['text', 90]]);
  });

  it('does not merge the text on both sides of a kept word', () => {
    const host = mount('<p data-rect="0 0 200 20">Pay <b data-skeleton="keep">by</b> Friday</p>');
    let call = 0;
    vi.mocked(Range.prototype.getClientRects).mockImplementation(
      () => [call++ === 0 ? new DOMRect(0, 0, 30, 20) : new DOMRect(34, 0, 60, 20)] as unknown as DOMRectList,
    );
    expect(scanDomForSkeleton(host).map((rect) => [rect.x, rect.width])).toEqual([
      [0, 30],
      [34, 60],
    ]);
  });
});

describe('AutoSkeleton with kept content', () => {
  function Panel({ loading, keep = true, extra = false }: { loading: boolean; keep?: boolean; extra?: boolean }) {
    return (
      <AutoSkeleton loading={loading}>
        <section>
          <Counter keep={keep} />
          <p data-testid="value" data-rect="0 40 90 20">$45,231</p>
          {extra && <p data-testid="extra" data-rect="0 70 90 20">More</p>}
        </section>
      </AutoSkeleton>
    );
  }
  function Counter({ keep }: { keep: boolean }) {
    const [count, setCount] = useState(0);
    return (
      <button type="button" data-skeleton={keep ? 'keep' : undefined} data-rect="0 0 90 30" onClick={() => setCount(count + 1)}>
        Clicked {count}
      </button>
    );
  }
  const content = () => $('.autoskel-root > div');

  it('keeps it usable while loading, with its state, and cleans up afterwards', () => {
    const view = render(<Panel loading />);
    expect(content().hasAttribute('inert')).toBe(false);
    expect(content().hasAttribute('aria-hidden')).toBe(false);
    expect(content().hasAttribute('data-autoskel-open')).toBe(true);
    expect(screen.getByTestId('value').hasAttribute('inert')).toBe(true);
    expect(document.querySelectorAll('.autoskel-bone')).toHaveLength(1);

    fireEvent.click(screen.getByRole('button'));
    view.rerender(<Panel loading={false} />);
    expect(screen.getByRole('button').textContent).toBe('Clicked 1');
    expect(document.querySelectorAll('[inert], [aria-hidden], [data-autoskel-open], [data-autoskel-covered], .autoskel-bone')).toHaveLength(0);
  });

  it('follows elements and attributes that change while loading', async () => {
    const view = render(<Panel loading />);
    view.rerender(<Panel loading extra />);
    await act(flush);
    expect(screen.getByTestId('extra').hasAttribute('inert')).toBe(true);
    expect(document.querySelectorAll('.autoskel-bone')).toHaveLength(2);

    view.rerender(<Panel loading extra keep={false} />);
    await act(flush);
    expect(content().hasAttribute('inert')).toBe(true);
    expect(content().getAttribute('aria-hidden')).toBe('true');
    expect(document.querySelectorAll('[data-autoskel-covered], [data-autoskel-open]')).toHaveLength(0);
    expect(document.querySelectorAll('.autoskel-bone')).toHaveLength(3);
  });

  it('does not scan again for changes inside kept content', async () => {
    render(<Panel loading />);
    await act(flush);
    const measure = vi.mocked(HTMLElement.prototype.getBoundingClientRect);
    measure.mockClear();

    fireEvent.click(screen.getByRole('button'));
    screen.getByRole('button').firstElementChild?.classList.add('active');
    await act(flush);
    expect(measure).not.toHaveBeenCalled();

    screen.getByTestId('value').className = 'wide';
    await act(flush);
    expect(measure).toHaveBeenCalled();
  });
});

describe('createSkeleton with kept content', () => {
  it('keeps it visible, and leaves the page as it was after stop()', async () => {
    const host = mount(CARD_HTML);
    const before = document.body.innerHTML;
    let rects: SkeletonRect[] = [];
    const skeleton = createSkeleton(host, { onScan: (next) => (rects = next) });
    skeleton.start();

    expect(isCovered('#title') || isCovered('#card')).toBe(false);
    expect(isCovered('#value')).toBe(true);
    expect(rects).toHaveLength(4);
    expect($('.autoskel-card').style.backgroundColor).toBe('transparent');

    // Copies the marks as well.
    host.innerHTML += '<p id="late" data-rect="0 250 90 20">Late</p>';
    await flush();
    expect(isCovered('#late')).toBe(true);
    expect(document.querySelectorAll('.autoskel-overlay')).toHaveLength(1);
    $('#late').remove();

    skeleton.stop();
    expect(document.body.innerHTML).toBe(before);
  });
});

it('leaves kept content out of the skeleton drawn without JavaScript', () => {
  // happy-dom cannot match these selectors, so this only checks that each rule has the exception.
  const rules = SKELETON_CSS.match(/[^{}]+\{[^{}]*(?:line-through|background: var\(--autoskel-base\) !)[^{}]*\}/g)!;
  expect(rules).toHaveLength(2);
  for (const rule of rules) {
    expect(rule).toContain(':not([data-skeleton="keep"], [data-skeleton="keep"] *)');
  }
});
