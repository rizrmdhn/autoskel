import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { AutoSkeleton, SkeletonRepeat, type SkeletonRect } from './index.js';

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

describe('@autoskel/web AutoSkeleton & DOM scanner', () => {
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
});
