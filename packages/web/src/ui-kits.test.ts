import { afterEach, describe, expect, it, vi } from 'vitest';
import { scanDomForSkeleton, type SkeletonRect } from './index.js';

/** Scans markup in which `data-at="x y width height"` gives the position of each element. */
function scan(html: string): SkeletonRect[] {
  document.body.innerHTML = `<div data-at="0 0 400 400">${html}</div>`;
  return scanDomForSkeleton(document.body.firstElementChild as HTMLElement);
}

function rectOf(el: Element | null): DOMRect {
  const [x = 0, y = 0, width = 0, height = 0] = (el?.closest('[data-at]')?.getAttribute('data-at') ?? '')
    .split(' ')
    .map(Number);
  return new DOMRect(x, y, width, height);
}

/** The role and size of each bone, e.g. `control 200x40`. */
const summary = (bones: SkeletonRect[]) =>
  bones.filter((b) => b.role !== 'card').map((b) => `${b.role} ${b.width}x${b.height}`);
const roles = (bones: SkeletonRect[]) => bones.map((b) => b.role);

describe('components from UI kits', () => {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    return rectOf(this);
  });
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('draws an avatar with an icon or initials in it as one circle', () => {
    const avatar = (radius: string) =>
      `<div data-at="0 0 40 40" style="background:#bbb;border-radius:${radius}"><svg data-at="8 8 24 24"></svg></div>`;
    expect(summary(scan(avatar('50%')))).toEqual(['circle 40x40']);
    expect(summary(scan(avatar('20px')))).toEqual(['circle 40x40']);
    expect(summary(scan(avatar('4px')))).not.toContain('circle 40x40');
  });

  it('draws a field with a border around the input as one control', () => {
    const icon = '<span data-at="8 12 16 16"><svg data-at="8 12 16 16"></svg></span>';
    // Ant Design
    expect(
      summary(
        scan(
          `<span data-at="0 0 200 40" style="display:inline-flex;border:1px solid #ddd;border-radius:6px">${icon}<input data-at="30 8 160 24" style="border:0"></span>`,
        ),
      ),
    ).toEqual(['control 200x40']);
    // MUI
    expect(
      summary(
        scan(
          `<div data-at="0 0 200 40" style="border-radius:4px"><input data-at="14 8 172 24" style="border:0"><fieldset data-at="0 0 200 40" aria-hidden="true"></fieldset></div>`,
        ),
      ),
    ).toEqual(['control 200x40']);
  });

  it('keeps the parts of a toolbar with a field in it', () => {
    const bones = scan(
      `<div data-at="0 0 300 48" style="border:1px solid #ddd;border-radius:6px"><input data-at="8 8 200 32" style="border:1px solid #ddd"><button data-at="220 8 60 32">Go</button></div>`,
    );
    expect(summary(bones)).toEqual(['control 200x32', 'control 60x32']);
  });

  it('draws a tag with an icon as one control, but not a card made of a label', () => {
    const style = 'display:inline-flex;border:1px solid #ddd;border-radius:4px';
    const content = '<svg data-at="4 4 16 16"></svg><b data-at="24 4 40 16">Tag</b>';
    expect(summary(scan(`<span data-at="0 0 70 24" style="${style}">${content}</span>`))).toEqual([
      'control 70x24',
    ]);
    const choice = scan(`<label data-at="0 0 300 80" style="${style}">${content}</label>`);
    expect(roles(choice)).toContain('card');
    expect(roles(choice)).not.toContain('control');
  });

  it('draws round progress as a circle and a progress bar as a control', () => {
    expect(
      summary(scan('<span role="progressbar" data-at="0 0 40 40"><svg data-at="0 0 40 40"></svg></span>')),
    ).toEqual(['circle 40x40']);
    expect(
      summary(
        scan(
          '<span role="progressbar" data-at="0 0 200 4" style="background:#def"><span data-at="0 0 90 4" style="background:#00f"></span></span>',
        ),
      ),
    ).toEqual(['control 200x4']);
  });

  it('skips a see-through box to tick over its icon', () => {
    const input = '<input type="checkbox" data-at="0 0 42 42" style="opacity:0">';
    expect(
      summary(scan(`<span data-at="0 0 42 42">${input}<svg data-at="9 9 24 24"></svg></span>`)),
    ).toEqual(['media 24x24']);
  });

  it('measures an icon instead of the wrapper that has its name', () => {
    const icon = '<svg data-at="90 8 16 16"></svg>';
    expect(summary(scan(`<span role="img" data-at="0 0 200 32">${icon}</span>`))).toEqual(['media 16x16']);
  });

  it('draws plain tabs, accordion titles and column names as text, although they are buttons', () => {
    const button = (attributes: string, text = 'Title') =>
      `<button ${attributes} data-at="0 0 120 40">${text}</button>`;
    const plain = 'style="border:0;background:none"';

    expect(roles(scan(button(`role="tab" ${plain}`)))).toEqual(['text']);
    expect(
      roles(scan(button('role="tab" style="border:0;border-bottom:2px solid #000;background:none"'))),
    ).toEqual(['text']);
    expect(roles(scan(`<h3>${button(plain)}</h3>`))).toEqual(['text']);
    expect(roles(scan(`<div role="columnheader">${button(`data-slot="button" ${plain}`)}</div>`))).toEqual([
      'text',
    ]);

    expect(roles(scan(button(plain)))).toEqual(['control']);
    expect(roles(scan(button('role="tab" style="border:0;background:#eee"')))).toEqual(['control']);
    expect(roles(scan(button(`role="tab" data-skeleton="control" ${plain}`)))).toEqual(['control']);
  });

  it('draws the icon of a plain button in a table, or the button when the icon comes from CSS', () => {
    const scanButton = (icon: string) =>
      summary(
        scan(
          `<div role="columnheader"><button data-at="0 0 32 32" style="border:0;background:none"><span style="position:absolute;clip:rect(0,0,0,0)">Open menu</span>${icon}</button></div>`,
        ),
      );
    expect(scanButton('<svg data-at="8 8 16 16"></svg>')).toEqual(['media 16x16']);
    expect(scanButton('<i class="icon-dots"></i>')).toEqual(['control 32x32']);
  });
});

describe('tables', () => {
  const table = ({ row = '', cell = '', collapse = 'collapse', wrapper = '' }) => {
    const tr = (y: number, tag: string) =>
      `<tr data-at="0 ${y} 200 30" style="${row}"><${tag} data-at="0 ${y} 100 30" style="${cell}">A</${tag}><${tag} data-at="100 ${y} 100 30" style="${cell}">B</${tag}></tr>`;
    return `<div data-at="0 0 200 60" style="${wrapper}"><table data-at="0 0 200 60" style="border-collapse:${collapse}"><thead data-at="0 0 200 30">${tr(0, 'th')}</thead><tbody data-at="0 30 200 30">${tr(30, 'td')}</tbody></table></div>`;
  };
  const cardsOf = (html: string) => scan(html).filter((b) => b.role === 'card');

  it('draws the lines between rows without a box around the table', () => {
    const [card, ...others] = cardsOf(table({ row: 'border-bottom:1px solid #ddd' }));
    expect(others).toEqual([]);
    expect(card).toMatchObject({ isFrame: true, backgroundColor: 'transparent' });
    expect(card?.sections).toMatchObject([
      { y: 0, width: 200, height: 30, borderWidths: [0, 0, 1, 0] },
      { y: 30, width: 200, height: 30, borderWidths: [0, 0, 1, 0] },
    ]);
  });

  it('adds nothing to a table without lines or backgrounds', () => {
    expect(cardsOf(table({}))).toEqual([]);
  });

  it('draws cells of a row that look the same as one section', () => {
    const [card] = cardsOf(table({ cell: 'background:#eee;border-bottom:1px solid #ddd', collapse: 'separate' }));
    expect(card?.sections?.map((s) => s.width)).toEqual([200, 200]);
  });

  it('draws the line between two cells once when their borders are shared', () => {
    const [card] = cardsOf(table({ cell: 'border:1px solid #ddd;border-collapse:collapse' }));
    expect(card?.sections?.map((s) => s.borderWidths)).toEqual([
      [1, 1, 1, 1],
      [1, 1, 1, 0],
      [0, 1, 1, 1],
      [0, 1, 1, 0],
    ]);
  });

  it('adds the lines to the card that is around the table', () => {
    const cards = cardsOf(
      table({ row: 'border-bottom:1px solid #ddd', wrapper: 'border:1px solid #ddd;border-radius:8px' }),
    );
    expect(cards).toHaveLength(1);
    expect(cards[0]?.isFrame).toBeFalsy();
    expect(cards[0]?.sections).toHaveLength(2);
  });
});
