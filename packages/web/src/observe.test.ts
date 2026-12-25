import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createContentCover } from './cover.js';
import { observeContent } from './observe.js';

let resized: () => void;

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback: ResizeObserverCallback) {
        resized = () => callback([], this as unknown as ResizeObserver);
      }
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

/** `scanMs` is how long a scan takes. */
function observe(scanMs: number) {
  const content = document.createElement('div');
  document.body.append(content);
  const now = performance.now.bind(performance);
  let scanned = 0;
  vi.spyOn(performance, 'now').mockImplementation(() => now() + scanned);
  const scan = vi.fn(() => {
    scanned += scanMs;
  });
  const observer = observeContent({
    content,
    cover: createContentCover(content),
    coverContent() {},
    scan,
    shadowRoots: new Set(),
  });
  return { content, scan, observer };
}

/** Something that changes in every frame, for one second. */
function animate() {
  for (let i = 0; i < 60; i += 1) {
    resized();
    vi.advanceTimersByTime(1000 / 60);
  }
}

it('keeps up with content that is quick to scan', () => {
  const { scan, observer } = observe(0);
  animate();
  expect(scan.mock.calls.length).toBeGreaterThan(50);
  observer.disconnect();
});

it('leaves most of the time to the page when content keeps changing', () => {
  const { scan, observer } = observe(40);
  // A few changes are drawn at once, also on a slow device.
  for (let i = 1; i <= 3; i += 1) {
    resized();
    vi.advanceTimersByTime(20);
    expect(scan).toHaveBeenCalledTimes(i);
  }
  animate();
  expect(scan.mock.calls.length).toBeLessThan(12);

  // The last change is never lost.
  const before = scan.mock.calls.length;
  resized();
  vi.advanceTimersByTime(1000);
  expect(scan.mock.calls.length).toBeGreaterThan(before);

  resized();
  observer.disconnect();
  const after = scan.mock.calls.length;
  vi.advanceTimersByTime(1000);
  expect(scan).toHaveBeenCalledTimes(after);
});

it('lets go of the page when the element was removed, until it comes back', () => {
  const { content, scan, observer } = observe(0);
  const pageResize = () => {
    window.dispatchEvent(new Event('resize'));
    vi.advanceTimersByTime(20);
  };
  pageResize();
  expect(scan).toHaveBeenCalledTimes(1);

  content.remove();
  resized();
  vi.advanceTimersByTime(20);
  const frames = vi.spyOn(window, 'requestAnimationFrame');
  pageResize();
  expect(frames).not.toHaveBeenCalled();
  expect(scan).toHaveBeenCalledTimes(1);

  document.body.append(content);
  resized();
  vi.advanceTimersByTime(20);
  pageResize();
  expect(scan).toHaveBeenCalledTimes(3);
  observer.disconnect();
});
