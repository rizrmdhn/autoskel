import { cloneElement, StrictMode, type ComponentProps, type CSSProperties, type ReactElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import {
  AutoSkeleton,
  scanDomForSkeleton,
  SHADCN_THEME,
  SkeletonRepeat,
  type SkeletonRect,
} from './index.js';

function makeRect(left: number, top: number, width: number, height: number): DOMRect {
  return {
    x: left,
    y: top,
    left,
    top,
    width,
    height,
    right: left + width,
    bottom: top + height,
    toJSON: () => ({ left, top, width, height }),
  } as DOMRect;
}

function mockElementRect(el: Element | null, left: number, top: number, width: number, height: number) {
  if (!el) return;
  vi.spyOn(el, 'getBoundingClientRect').mockReturnValue(makeRect(left, top, width, height));
}

function UserCard({ name, bio }: { name: string; bio: string }) {
  return (
    <article
      data-testid="user-card"
      style={{
        backgroundColor: 'rgb(255, 255, 255)',
        border: '1px solid rgb(226, 232, 240)',
        borderRadius: '16px',
        padding: '16px',
      }}
    >
      <img
        data-testid="avatar"
        src="avatar.png"
        alt={name}
        style={{ width: '48px', height: '48px', borderRadius: '9999px' }}
      />
      <h3 data-testid="name" style={{ fontSize: '18px' }}>
        {name}
      </h3>
      <p data-testid="bio" style={{ fontSize: '14px' }}>
        {bio}
      </p>
      <span
        data-testid="badge"
        style={{
          display: 'inline-block',
          backgroundColor: 'rgb(219, 234, 254)',
          borderRadius: '9999px',
        }}
      >
        Pro
      </span>
      <button
        data-testid="follow-btn"
        type="button"
        style={{ backgroundColor: 'rgb(37, 99, 235)', borderRadius: '8px' }}
      >
        Follow
      </button>
      <div data-testid="ignored-area" data-skeleton="ignore">
        <span>Secret Static Label</span>
      </div>
      <div data-testid="empty-summary" data-skeleton-lines="3" />
    </article>
  );
}

describe('@rizrmdhn/autoskel-web AutoSkeleton & DOM scanner', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('scans deep custom components, cards, media, text, controls, ignore, and empty lines', () => {
    // Provide deterministic geometry on Element.prototype.getBoundingClientRect
    const protoSpy = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      const id = this.getAttribute('data-testid');
      switch (id) {
        case 'user-card':
          return makeRect(0, 0, 320, 220);
        case 'avatar':
          return makeRect(16, 16, 48, 48);
        case 'name':
          return makeRect(76, 18, 160, 24);
        case 'bio':
          return makeRect(76, 46, 220, 36);
        case 'badge':
          return makeRect(16, 92, 52, 22);
        case 'follow-btn':
          return makeRect(210, 168, 94, 36);
        case 'ignored-area':
          return makeRect(16, 260, 120, 20);
        case 'empty-summary':
          return makeRect(16, 124, 280, 54);
        default:
          return makeRect(0, 0, 320, 220);
      }
    });

    let scanned: SkeletonRect[] = [];

    const { container, rerender } = render(
      <AutoSkeleton loading={true} onScan={(rects) => { scanned = rects; }}>
        <UserCard name="Alex Rivera" bio="Engineer building cross-platform UI kits" />
      </AutoSkeleton>,
    );

    expect(protoSpy).toHaveBeenCalled();

    const root = container.querySelector('[data-autoskel-loading="true"]');
    expect(root).not.toBeNull();
    expect(root?.getAttribute('aria-busy')).toBe('true');
    expect(root?.getAttribute('role')).toBe('status');

    const hiddenWrapper = container.querySelector('.autoskel-content-hidden');
    expect(hiddenWrapper?.getAttribute('aria-hidden')).toBe('true');
    expect(hiddenWrapper?.hasAttribute('inert')).toBe(true);

    // Cards
    const cards = scanned.filter((r) => r.role === 'card');
    expect(cards).toHaveLength(1);
    expect(cards[0]).toMatchObject({ x: 0, y: 0, width: 320, height: 220, borderRadius: 16 });

    // Avatar media bone
    const media = scanned.filter((r) => r.role === 'media');
    expect(media).toHaveLength(1);
    expect(media[0]).toMatchObject({ width: 48, height: 48, borderRadius: '9999px' });

    // Badge + Button controls
    const controls = scanned.filter((r) => r.role === 'control');
    expect(controls).toHaveLength(2);

    // Text: name (1) + bio (1 fallback rect) + empty-summary (3 synthesized lines) = 5
    const textBones = scanned.filter((r) => r.role === 'text');
    expect(textBones).toHaveLength(5);

    // Ignored label must NOT generate a bone near y=260, x=16
    const ignoredBone = scanned.find((r) => r.x === 16 && Math.abs(r.y - 260) < 10);
    expect(ignoredBone).toBeUndefined();

    // Switching loading -> false clears overlay & restores accessibility
    rerender(
      <AutoSkeleton loading={false} onScan={(rects) => { scanned = rects; }}>
        <UserCard name="Alex Rivera" bio="Engineer building cross-platform UI kits" />
      </AutoSkeleton>,
    );

    expect(container.querySelector('.autoskel-overlay')).toBeNull();
    expect(container.querySelector('[data-autoskel-loading="false"]')?.getAttribute('aria-busy')).toBeNull();
  });

  it('starts the lines of empty text at the right in right-to-left content', () => {
    const scan = (direction: 'ltr' | 'rtl') => {
      const { container } = render(<div style={{ direction }}><p data-skeleton="text" data-skeleton-lines="2" /></div>);
      mockElementRect(container.querySelector('p'), 10, 0, 200, 40);
      return scanDomForSkeleton(container.firstElementChild as HTMLElement);
    };
    const ltr = scan('ltr');
    const rtl = scan('rtl');
    expect(ltr.map(({ x }) => x)).toEqual([10, 10]);
    expect(rtl.map(({ x, width }) => x + width)).toEqual([210, 210]);
    expect(rtl.map(({ width }) => width)).toEqual(ltr.map(({ width }) => width));
  });

  it('repeats templates with SkeletonRepeat while loading and renders fallback when done', () => {
    const items = ['Alpha', 'Beta'];

    const { rerender } = render(
      <AutoSkeleton loading={true}>
        <div data-testid="list">
          <SkeletonRepeat
            count={3}
            fallback={items.map((label) => (
              <div key={label} data-testid="real-item">
                {label}
              </div>
            ))}
          >
            {(i) => <div data-testid="template-item">Placeholder {i}</div>}
          </SkeletonRepeat>
        </div>
      </AutoSkeleton>,
    );

    expect(screen.getAllByTestId('template-item')).toHaveLength(3);
    expect(screen.queryAllByTestId('real-item')).toHaveLength(0);

    rerender(
      <AutoSkeleton loading={false}>
        <div data-testid="list">
          <SkeletonRepeat
            count={3}
            fallback={items.map((label) => (
              <div key={label} data-testid="real-item">
                {label}
              </div>
            ))}
          >
            {(i) => <div data-testid="template-item">Placeholder {i}</div>}
          </SkeletonRepeat>
        </div>
      </AutoSkeleton>,
    );

    expect(screen.queryAllByTestId('template-item')).toHaveLength(0);
    expect(screen.getAllByTestId('real-item')).toHaveLength(2);
    expect(mockElementRect).toBeDefined();
  });

  it('repeats the template prop while loading, then renders children', () => {
    // Undefined while loading, as with a data hook, so children must stay lazy.
    const tree = (items: string[] | undefined) => (
      <AutoSkeleton loading={!items}>
        <SkeletonRepeat count={2} template={<p data-testid="template-item">Sample</p>}>
          {() => items!.map((label) => <p key={label}>{label}</p>)}
        </SkeletonRepeat>
        <SkeletonRepeat count={2} template={(i) => <p>Row {i}</p>}>
          <p>Done</p>
        </SkeletonRepeat>
      </AutoSkeleton>
    );

    const { rerender } = render(tree(undefined));
    expect(screen.getAllByTestId('template-item')).toHaveLength(2);
    expect(screen.getByText('Row 1')).toBeTruthy();
    expect(screen.queryByText('Done')).toBeNull();

    rerender(tree(['Alpha', 'Beta']));
    expect(screen.queryAllByTestId('template-item')).toHaveLength(0);
    expect(screen.queryByText('Row 1')).toBeNull();
    expect(screen.getByText('Alpha')).toBeTruthy();
    expect(screen.getByText('Done')).toBeTruthy();
  });

  it('handles shadcn/ui data-slot components accurately (card, avatar fallback, asChild button, badge, input, separator)', () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      const slot = this.getAttribute('data-slot');
      switch (slot) {
        case 'card':
          return makeRect(0, 0, 340, 200);
        case 'avatar':
          return makeRect(16, 16, 40, 40);
        case 'badge':
          return makeRect(68, 22, 60, 22);
        case 'button':
          return makeRect(220, 148, 100, 36);
        case 'input':
          return makeRect(16, 148, 190, 36);
        case 'separator':
          return makeRect(16, 120, 308, 1);
        default:
          return makeRect(0, 0, 340, 200);
      }
    });

    let scanned: SkeletonRect[] = [];

    render(
      <AutoSkeleton loading={true} onScan={(rects) => { scanned = rects; }}>
        <div data-slot="card">
          <div data-slot="card-header">
            <span data-slot="avatar" style={{ borderRadius: '9999px' }}>
              <span data-slot="avatar-fallback">AR</span>
            </span>
            <span data-slot="badge">Admin</span>
          </div>
          <div data-slot="separator" role="separator" />
          <div data-slot="card-footer">
            <input data-slot="input" type="text" readOnly />
            <a data-slot="button" href="#save">
              Save
            </a>
          </div>
        </div>
      </AutoSkeleton>,
    );

    const cards = scanned.filter((r) => r.role === 'card');
    expect(cards).toHaveLength(1);

    const media = scanned.filter((r) => r.role === 'media');
    expect(media).toHaveLength(1);
    expect(media[0]).toMatchObject({ width: 40, height: 40, borderRadius: '9999px' });

    // AvatarFallback ("AR") and control labels must NOT produce stray text bones
    const textBones = scanned.filter((r) => r.role === 'text');
    expect(textBones).toHaveLength(0);

    // badge + input + <a data-slot="button"> (asChild)
    const controls = scanned.filter((r) => r.role === 'control');
    expect(controls).toHaveLength(3);

    // Separator (height 1) must be ignored
    const separatorBone = scanned.find((r) => r.height === 1);
    expect(separatorBone).toBeUndefined();
  });

  it('outlines cards drawn with a ring and keeps a tinted card footer inside its card', () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(() =>
      makeRect(0, 0, 340, 200),
    );

    // Same shape as a browser's computed value for Tailwind `ring-1 ring-foreground/10`
    const noRing = 'rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgba(0, 0, 0, 0.1) 0px 1px 3px 0px';
    const ring = `${noRing}, oklab(0.145 0 0 / 0.1) 0px 0px 0px 1px`;
    let scanned: SkeletonRect[] = [];

    render(
      <AutoSkeleton loading={true} onScan={(rects) => { scanned = rects; }}>
        <div data-slot="card" style={{ boxShadow: ring }}>
          <div data-slot="card-footer" style={{ backgroundColor: '#f5f5f5', borderTop: '1px solid #e5e5e5' }}>
            <span data-slot="badge">Admin</span>
          </div>
        </div>
        <div data-slot="card" style={{ boxShadow: noRing }}>
          <div data-slot="card-footer" style={{ backgroundColor: '#f5f5f5' }}>Updated today</div>
        </div>
      </AutoSkeleton>,
    );

    const cards = scanned.filter((r) => r.role === 'card');
    // The second one only has a shadow, which is drawn as a thin line.
    expect(cards.map((r) => r.borderWidth)).toEqual([1, 1]);
    expect(cards.map((r) => r.sections?.length)).toEqual([1, 1]);
    expect(cards[0]?.sections?.[0]).toMatchObject({
      x: 0,
      y: 0,
      width: 340,
      height: 200,
      borderWidths: [1, 0, 0, 0],
    });
    const sections = document.querySelectorAll<HTMLElement>('.autoskel-card > .autoskel-card-section');
    expect(sections).toHaveLength(2);
    expect(sections[0]?.style.backgroundColor).toBeTruthy();
    // The badge only: a text-only footer must not turn into one large control bone.
    expect(scanned.filter((r) => r.role === 'control')).toHaveLength(1);
    expect(scanned.filter((r) => r.role === 'text')).toHaveLength(1);
  });

  describe('plain CSS cards', () => {
    const PlainCard = ({ footer = {} }: { footer?: CSSProperties }) => (
      <div
        data-testid="card"
        style={{ backgroundColor: 'rgb(37, 99, 235)', border: '1px solid rgb(29, 78, 216)' }}
      >
        <p data-testid="body">Body</p>
        <div
          data-testid="footer"
          style={{ backgroundColor: 'rgb(226, 232, 240)', borderTop: '2px solid rgb(1, 2, 3)', ...footer }}
        >
          Updated today
        </div>
      </div>
    );

    function scan(ui: ReactElement, footerRect = makeRect(1, 150, 338, 49)) {
      vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
        const id = this.getAttribute('data-testid');
        if (id === 'footer' || id === 'inner') return footerRect;
        if (id === 'body') return makeRect(17, 17, 200, 20);
        return makeRect(0, 0, 340, 200);
      });
      let scanned: SkeletonRect[] = [];
      render(cloneElement(ui, { onScan: (rects: SkeletonRect[]) => { scanned = rects; } }));
      return scanned;
    }

    const cardEl = () => document.querySelector<HTMLElement>('.autoskel-card')!;

    it('keeps the colors of a card and of an edge-to-edge footer', () => {
      const scanned = scan(<AutoSkeleton loading><PlainCard /></AutoSkeleton>);
      const cards = scanned.filter((r) => r.role === 'card');

      expect(cards).toHaveLength(1);
      expect(cards[0]).toMatchObject({ backgroundColor: 'rgb(37, 99, 235)', borderWidth: 1 });
      expect(cards[0]?.sections).toHaveLength(1);
      expect(cards[0]?.sections?.[0]).toMatchObject({
        x: 1,
        y: 150,
        backgroundColor: 'rgb(226, 232, 240)',
        borderWidths: [2, 0, 0, 0],
      });
      expect(cardEl().style.backgroundColor).toBe('rgb(37, 99, 235)');
      // The footer's text is a line, not one large control bone.
      expect(scanned.filter((r) => r.role === 'control')).toHaveLength(0);
      expect(scanned.filter((r) => r.role === 'text')).toHaveLength(2);
    });

    it('treats an inset or fully rounded panel as its own card, in its own color', () => {
      const panel = (style?: CSSProperties) => (
        <AutoSkeleton loading>
          <div data-testid="card" style={{ backgroundColor: 'rgb(255, 255, 255)' }}>
            <div data-testid="footer" style={{ backgroundColor: 'rgb(1, 2, 3)', ...style }}>
              <p data-testid="body">Panel</p>
            </div>
          </div>
        </AutoSkeleton>
      );
      const backgrounds = (rects: SkeletonRect[]) =>
        rects.filter((r) => r.role === 'card').map((r) => r.backgroundColor);
      const expected = ['rgb(255, 255, 255)', 'rgb(1, 2, 3)'];

      expect(backgrounds(scan(panel(), makeRect(16, 100, 308, 60)))).toEqual(expected);
      cleanup();
      vi.restoreAllMocks();
      expect(backgrounds(scan(panel({ borderRadius: '8px' })))).toEqual(expected);
    });

    it('uses an explicit cardBackgroundColor for every card, but not the SHADCN_THEME default', () => {
      scan(<AutoSkeleton loading theme={{ cardBackgroundColor: '#fff' }}><PlainCard /></AutoSkeleton>);
      expect(cardEl().style.backgroundColor).toBe('');
      cleanup();
      vi.restoreAllMocks();
      scan(<AutoSkeleton loading theme={SHADCN_THEME}><PlainCard /></AutoSkeleton>);
      expect(cardEl().style.backgroundColor).toBe('rgb(37, 99, 235)');
    });

    it('draws bones with boneComponent, and keeps the tint of colored cards', () => {
      const Bone = (props: ComponentProps<'div'>) => <div data-slot="skeleton" {...props} />;
      const scanned = scan(
        <AutoSkeleton loading boneComponent={Bone}><PlainCard /></AutoSkeleton>,
      );
      const bones = document.querySelectorAll<HTMLElement>('.autoskel-overlay [data-slot="skeleton"]');

      expect(bones).toHaveLength(scanned.filter((r) => r.role !== 'card').length);
      expect(document.querySelector('.autoskel-bone, .autoskel-shimmer')).toBeNull();
      expect(bones[0]?.style.position).toBe('absolute');
      expect(bones[0]?.style.width).toBe('200px');
      expect(bones[0]?.dataset.skeletonRole).toBe('text');
    });

    it('tints bones on colored surfaces and bones that would blend in', () => {
      const container = document.createElement('div');
      document.body.append(container);
      const { unmount } = render(<PlainCard />, { container });
      vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
        const id = this.getAttribute('data-testid');
        if (id === 'footer') return makeRect(1, 150, 338, 49);
        if (id === 'body') return makeRect(17, 17, 200, 20);
        return makeRect(0, 0, 340, 200);
      });
      const tints = (keepBoneColor: boolean) =>
        scanDomForSkeleton(container, { boneColor: 'rgb(226, 232, 240)', keepBoneColor })
          .filter((r) => r.role === 'text')
          .map((r) => r.backgroundColor?.match(/transparent|--autoskel-base/)?.[0]);
      // Blue card: translucent text color. Footer in the bone color: darker bones.
      expect(tints(false)).toEqual(['transparent', '--autoskel-base']);
      expect(tints(true)).toEqual([undefined, '--autoskel-base']);
      unmount();
      container.remove();
    });
  });

  it('scans the markup of every shadcn/ui base (Radix, Base UI, React Aria) the same way', () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(() =>
      makeRect(0, 0, 40, 20),
    );
    const srOnly = {
      position: 'absolute',
      width: '1px',
      height: '1px',
      overflow: 'hidden',
      clip: 'rect(0px, 0px, 0px, 0px)',
      clipPath: 'inset(50%)',
    } as const;
    const count = (ui: React.ReactElement) => {
      let scanned: SkeletonRect[] = [];
      const { unmount } = render(
        <AutoSkeleton loading={true} onScan={(rects) => { scanned = rects; }}>
          {ui}
        </AutoSkeleton>,
      );
      unmount();
      const roles: Record<string, number> = {};
      for (const { role } of scanned) roles[role] = (roles[role] ?? 0) + 1;
      return roles;
    };

    // Radio: <button> in Radix, <span> in Base UI, <label> in React Aria
    expect(
      count(
        <div data-slot="radio-group">
          <button type="button" data-slot="radio-group-item" />
          <input type="radio" aria-hidden="true" readOnly />
        </div>,
      ),
    ).toEqual({ control: 1 });
    expect(
      count(
        <div data-slot="radio-group">
          <span data-slot="radio-group-item">
            <span data-slot="radio-group-indicator"><span /></span>
          </span>
        </div>,
      ),
    ).toEqual({ control: 1 });
    expect(
      count(
        <div data-slot="radio-group">
          <label data-slot="radio-group-item">
            <span style={srOnly}><input type="radio" /></span>
          </label>
        </div>,
      ),
    ).toEqual({ control: 1 });

    // Progress: a single bar in Radix, label + value + track elsewhere
    expect(
      count(<div data-slot="progress"><div data-slot="progress-indicator" /></div>),
    ).toEqual({ control: 1 });
    expect(
      count(
        <div data-slot="progress">
          <div data-slot="progress-label">Upload</div>
          <div data-slot="progress-track"><div data-slot="progress-indicator" /></div>
        </div>,
      ),
    ).toEqual({ text: 1, control: 1 });

    // Input group: one control, not a card with an input inside
    expect(
      count(
        <div data-slot="input-group" style={{ border: '1px solid #ccc' }}>
          <input data-slot="input-group-control" readOnly />
          <div data-slot="input-group-addon">https://</div>
        </div>,
      ),
    ).toEqual({ control: 1 });

    // Visually hidden content leaves no bones behind
    expect(
      count(
        <div>
          <span style={srOnly}>For screen readers</span>
          <div style={srOnly}><label><select /></label></div>
        </div>,
      ),
    ).toEqual({});
  });

  it('frame-throttles rapid ResizeObserver updates without dropping rescan when container shrinks', () => {
    let resizeCallback: ResizeObserverCallback | null = null;
    const observeSpy = vi.fn();
    const disconnectSpy = vi.fn();

    class MockResizeObserver {
      constructor(cb: ResizeObserverCallback) {
        resizeCallback = cb;
      }
      observe = observeSpy;
      unobserve = vi.fn();
      disconnect = disconnectSpy;
    }

    const rafQueue: FrameRequestCallback[] = [];
    const rafSpy = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      rafQueue.push(cb);
      return rafQueue.length;
    });
    const cancelRafSpy = vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});
    vi.stubGlobal('ResizeObserver', MockResizeObserver);

    let boxWidth = 600;
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      if (this.getAttribute('data-testid') === 'responsive-card') {
        return makeRect(0, 0, boxWidth, 120);
      }
      return makeRect(0, 0, boxWidth, 120);
    });

    const onScan = vi.fn();

    try {
      const { unmount } = render(
        <AutoSkeleton loading={true} onScan={onScan}>
          <article
            data-testid="responsive-card"
            style={{ backgroundColor: 'rgb(255, 255, 255)', borderRadius: '12px' }}
          >
            <p>Responsive content</p>
          </article>
        </AutoSkeleton>,
      );

      expect(onScan).toHaveBeenCalledTimes(1);
      expect(onScan.mock.lastCall?.[0].find((r: SkeletonRect) => r.role === 'card')?.width).toBe(600);
      expect(resizeCallback).not.toBeNull();

      // Fire 3 rapid resize events in the same frame while shrinking width 600 -> 480 -> 375
      boxWidth = 480;
      resizeCallback!([], {} as ResizeObserver);
      boxWidth = 420;
      resizeCallback!([], {} as ResizeObserver);
      boxWidth = 375;
      resizeCallback!([], {} as ResizeObserver);

      // Frame-throttled: queues only 1 rAF and does NOT cancel it!
      expect(rafSpy).toHaveBeenCalledTimes(1);
      expect(cancelRafSpy).not.toHaveBeenCalled();

      // Flush the queued animation frame -> rescans with latest width 375
      const flush = rafQueue.shift();
      act(() => {
        flush?.(16);
      });

      expect(onScan).toHaveBeenCalledTimes(2);
      expect(onScan.mock.lastCall?.[0].find((r: SkeletonRect) => r.role === 'card')?.width).toBe(375);

      unmount();
      expect(disconnectSpy).toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('deduplicates unchanged scans in StrictMode, ignores inline theme identity changes, and resets on loading=false', () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      if (this.getAttribute('data-testid') === 'dedupe-card') {
        return makeRect(0, 0, 300, 100);
      }
      return makeRect(0, 0, 300, 100);
    });

    const onScan = vi.fn();
    const { rerender } = render(
      <StrictMode>
        <AutoSkeleton loading={false} onScan={onScan}>
          <article data-testid="dedupe-card" style={{ backgroundColor: 'rgb(255, 255, 255)' }}>
            <p>Idle</p>
          </article>
        </AutoSkeleton>
      </StrictMode>,
    );

    // Mounting with loading={false} must trigger zero scans.
    expect(onScan).not.toHaveBeenCalled();

    rerender(
      <StrictMode>
        <AutoSkeleton loading={true} theme={{ borderRadius: 12 }} onScan={onScan}>
          <article data-testid="dedupe-card" style={{ backgroundColor: 'rgb(255, 255, 255)' }}>
            <p>Loading</p>
          </article>
        </AutoSkeleton>
      </StrictMode>,
    );

    expect(onScan).toHaveBeenCalledTimes(1);

    // Re-rendering with a new inline theme object carrying identical primitive values must NOT trigger another scan.
    rerender(
      <StrictMode>
        <AutoSkeleton loading={true} theme={{ borderRadius: 12 }} onScan={onScan}>
          <article data-testid="dedupe-card" style={{ backgroundColor: 'rgb(255, 255, 255)' }}>
            <p>Loading</p>
          </article>
        </AutoSkeleton>
      </StrictMode>,
    );

    expect(onScan).toHaveBeenCalledTimes(1);

    // Transitioning loading -> false clears rects and notifies once with [].
    rerender(
      <StrictMode>
        <AutoSkeleton loading={false} theme={{ borderRadius: 12 }} onScan={onScan}>
          <article data-testid="dedupe-card" style={{ backgroundColor: 'rgb(255, 255, 255)' }}>
            <p>Loaded</p>
          </article>
        </AutoSkeleton>
      </StrictMode>,
    );

    expect(onScan).toHaveBeenCalledTimes(2);
    expect(onScan).toHaveBeenLastCalledWith([]);
  });

  it('hydrates cleanly from SSR HTML without errors or warnings and scans overlay bones', async () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      if (this.getAttribute('data-testid') === 'ssr-card') {
        return makeRect(0, 0, 280, 120);
      }
      return makeRect(0, 0, 280, 120);
    });

    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    const element = (
      <AutoSkeleton loading={true}>
        <article data-testid="ssr-card" style={{ backgroundColor: 'rgb(255, 255, 255)' }}>
          <p>SSR Title</p>
        </article>
      </AutoSkeleton>
    );

    const html = renderToString(element);
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);

    let root: ReturnType<typeof hydrateRoot> | null = null;
    try {
      await act(async () => {
        root = hydrateRoot(host, element);
      });

      expect(errorSpy).not.toHaveBeenCalled();
      expect(warnSpy).not.toHaveBeenCalled();
      expect(host.querySelector('.autoskel-overlay')).not.toBeNull();
      expect(host.querySelector('[data-skeleton-role="card"]')).not.toBeNull();
    } finally {
      await act(async () => {
        root?.unmount();
      });
      host.remove();
    }
  });

  it('recursively collects text nodes inside deeply nested elements with data-skeleton="text"', () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      if (this.tagName === 'I') {
        return makeRect(10, 20, 200, 24);
      }
      return makeRect(0, 0, 240, 60);
    });

    let scanned: SkeletonRect[] = [];
    render(
      <AutoSkeleton loading={true} onScan={(rects) => { scanned = rects; }}>
        <div data-skeleton="text">
          <span>
            <b>
              <i>Deep Nested Text</i>
            </b>
          </span>
        </div>
      </AutoSkeleton>,
    );

    const textBones = scanned.filter((r) => r.role === 'text');
    expect(textBones).toHaveLength(1);
    expect(textBones[0]).toMatchObject({ x: 10, width: 200 });
  });

  it('rescans when text changes while loading, also when no element changes size', async () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(makeRect(0, 0, 400, 20));
    let range: Node | null = null;
    vi.spyOn(Range.prototype, 'selectNodeContents').mockImplementation((node) => {
      range = node;
    });
    vi.spyOn(Range.prototype, 'getClientRects').mockImplementation(
      () => [makeRect(0, 0, (range?.textContent?.length ?? 0) * 10, 20)] as unknown as DOMRectList,
    );
    const onScan = vi.fn();
    const ui = (text: string) => (
      <AutoSkeleton loading={true} onScan={onScan}>
        <p>{text}</p>
      </AutoSkeleton>
    );
    const { rerender } = render(ui('Short'));
    expect(onScan.mock.lastCall?.[0]).toMatchObject([{ role: 'text', width: 50 }]);

    rerender(ui('Much longer'));
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve));
      await new Promise((resolve) => requestAnimationFrame(resolve));
    });
    expect(onScan.mock.lastCall?.[0]).toMatchObject([{ role: 'text', width: 110 }]);
  });

  it('rescans when root theme class toggles between light, dark, and warm mid-loading', async () => {
    const observedCalls: Array<{ target: Node; options?: MutationObserverInit }> = [];
    let mutationCallback: MutationCallback | null = null;
    const disconnectSpy = vi.fn();

    class MockMutationObserver {
      constructor(cb: MutationCallback) {
        mutationCallback = cb;
      }
      observe(target: Node, options?: MutationObserverInit) {
        observedCalls.push({ target, options });
      }
      disconnect = disconnectSpy;
      takeRecords = () => [];
    }

    vi.stubGlobal('MutationObserver', MockMutationObserver);

    const rafQueue: FrameRequestCallback[] = [];
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      rafQueue.push(cb);
      return rafQueue.length;
    });
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});

    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      if (this.getAttribute('data-testid') === 'theme-card') {
        return makeRect(0, 0, 300, 120);
      }
      return makeRect(0, 0, 300, 120);
    });

    const origClassName = document.documentElement.className;
    const origGetComputedStyle = window.getComputedStyle.bind(window);
    vi.spyOn(window, 'getComputedStyle').mockImplementation((el: Element) => {
      const style = origGetComputedStyle(el);
      if (el.getAttribute('data-testid') === 'theme-card') {
        const radius = document.documentElement.classList.contains('warm')
          ? '10px'
          : '7.2px';
        return new Proxy(style, {
          get(target, prop) {
            if (prop === 'borderTopLeftRadius' || prop === 'borderRadius') return radius;
            const value = Reflect.get(target, prop);
            return typeof value === 'function' ? value.bind(target) : value;
          },
        });
      }
      return style;
    });

    const onScan = vi.fn();
    try {
      document.documentElement.className = 'light';
      const { unmount } = render(
        <AutoSkeleton loading={true} onScan={onScan}>
          <article
            data-testid="theme-card"
            style={{ backgroundColor: 'rgb(255, 255, 255)', borderRadius: '7.2px' }}
          >
            <p>Theme Card</p>
          </article>
        </AutoSkeleton>,
      );

      expect(
        observedCalls.some(
          (call) =>
            call.target === document.documentElement &&
            call.options?.attributes === true &&
            call.options?.attributeFilter?.includes('class') &&
            call.options?.attributeFilter?.includes('data-theme') &&
            call.options?.attributeFilter?.includes('style'),
        ),
      ).toBe(true);
      expect(onScan).toHaveBeenCalledTimes(1);
      expect(onScan.mock.lastCall?.[0].find((r: SkeletonRect) => r.role === 'card')?.borderRadius).toBe(7.2);

      // Switching light -> dark (same radius) must not emit a redundant state update
      document.documentElement.className = 'dark';
      mutationCallback!([], {} as MutationObserver);
      const flushDark = rafQueue.splice(0);
      expect(flushDark.length).toBe(1);
      act(() => {
        flushDark.forEach((cb) => cb(16));
      });
      expect(onScan).toHaveBeenCalledTimes(1);

      // Switching dark -> warm (radius changes 7.2px -> 10px) must update the card bone radius
      document.documentElement.className = 'warm';
      mutationCallback!([], {} as MutationObserver);
      const flushWarm = rafQueue.splice(0);
      expect(flushWarm.length).toBe(1);
      act(() => {
        flushWarm.forEach((cb) => cb(32));
      });

      expect(onScan).toHaveBeenCalledTimes(2);
      expect(onScan.mock.lastCall?.[0].find((r: SkeletonRect) => r.role === 'card')?.borderRadius).toBe(10);

      unmount();
      expect(disconnectSpy).toHaveBeenCalled();
    } finally {
      document.documentElement.className = origClassName;
      vi.unstubAllGlobals();
    }
  });
});
