import {
  changesCover,
  createKeptObserver,
  isInsideKept,
  isRelevantMutation,
  type ContentCover,
} from './cover.js';

export interface ContentObserverOptions {
  /** The scanned element. */
  content: HTMLElement;
  /** Another element whose size matters. */
  container?: Element | null;
  cover: ContentCover;
  /** Hides the content again, after elements were added, removed or kept. */
  coverContent(): void;
  scan(): void;
  /** Filled by the scan. Changes inside of them do not reach observers outside. */
  shadowRoots: ReadonlySet<ShadowRoot>;
  /** Changes made by the skeleton itself. */
  isOwnChange?(record: MutationRecord): boolean;
  /** Runs before each batch of changes. Returns `true` when the content has to be hidden again. */
  onMutation?(): boolean;
}

export interface ContentObserver {
  disconnect(): void;
}

/**
 * Content that keeps changing, such as an animation, would have everything measured again in every
 * frame. So after the first scans in a row, each one is followed by a rest this many times as long.
 */
const REST_FACTOR = 9;
const MAX_REST_MS = 500;
const SCANS_WITHOUT_REST = 5;
/** After this long without a scan, the next one is the first in a row again. */
const CALM_MS = 1000;

const CONTENT_CHANGES: MutationObserverInit = {
  childList: true,
  subtree: true,
  characterData: true,
  attributes: true,
  attributeFilter: ['class', 'style', 'data-skeleton', 'data-skeleton-lines'],
};

/** Scans again when something changes that can move, resize or recolor bones. */
export function observeContent({
  content,
  container,
  cover,
  coverContent,
  scan,
  shadowRoots,
  isOwnChange,
  onMutation,
}: ContentObserverOptions): ContentObserver {
  let frame: number | null = null;
  let restTimer: ReturnType<typeof setTimeout> | undefined;
  let scansInRow = 0;
  let lastScanAt = 0;
  let restMs = 0;

  const runFrame = () => {
    frame = null;
    // Removed without ending the skeleton. The page would keep the element in memory through these
    // listeners. If it comes back, the `ResizeObserver` reports its new size.
    if (!content.isConnected) return unwatchPage();
    watchPage();
    const startedAt = performance.now();
    scan();
    observeShadowRoots();
    scansInRow = startedAt - lastScanAt > CALM_MS ? 1 : scansInRow + 1;
    lastScanAt = performance.now();
    restMs =
      scansInRow < SCANS_WITHOUT_REST
        ? 0
        : Math.min((lastScanAt - startedAt) * REST_FACTOR, MAX_REST_MS);
  };
  const requestFrame = () => {
    restTimer = undefined;
    frame = window.requestAnimationFrame(runFrame);
  };
  const scheduleScan = () => {
    if (frame !== null || restTimer !== undefined) return;
    const rest = lastScanAt + restMs - performance.now();
    if (rest > 0) restTimer = setTimeout(requestFrame, rest);
    else requestFrame();
  };

  const resizeObserver = createResizeObserver(
    container ? [content, container] : [content],
    scheduleScan,
  );
  const observeKept = createKeptObserver(content, resizeObserver);
  observeKept();

  const contentObserver = new MutationObserver((records) => {
    const mustCover = onMutation?.() ?? false;
    const relevant = records.filter(
      (record) =>
        !isOwnChange?.(record) && (cover.open.size === 0 || isRelevantMutation(record, content)),
    );
    if (relevant.length === 0 && !mustCover) return;
    if (mustCover || relevant.some(changesCover)) {
      coverContent();
      observeKept();
    }
    scheduleScan();
  });
  contentObserver.observe(content, CONTENT_CHANGES);

  const observedRoots = new Set<ShadowRoot>();
  function observeShadowRoots() {
    if (observedRoots.size === shadowRoots.size) return;
    for (const root of shadowRoots) {
      if (observedRoots.has(root)) continue;
      observedRoots.add(root);
      contentObserver.observe(root, CONTENT_CHANGES);
    }
  }
  observeShadowRoots();

  // Cards keep their computed colors, so read them again when the page theme changes.
  const pageObserver = new MutationObserver(scheduleScan);
  const darkQuery = window.matchMedia?.('(prefers-color-scheme: dark)');
  let isWatchingPage = false;
  function watchPage() {
    if (isWatchingPage) return;
    isWatchingPage = true;
    for (const target of [document.documentElement, document.body]) {
      pageObserver.observe(target, {
        attributes: true,
        attributeFilter: ['class', 'data-theme', 'style'],
      });
    }
    darkQuery?.addEventListener?.('change', scheduleScan);
    window.addEventListener('resize', scheduleScan);
  }
  function unwatchPage() {
    isWatchingPage = false;
    pageObserver.disconnect();
    darkQuery?.removeEventListener?.('change', scheduleScan);
    window.removeEventListener('resize', scheduleScan);
  }
  watchPage();

  let isDisconnected = false;
  const fonts = document.fonts;
  if (fonts?.ready && fonts.status !== 'loaded') {
    fonts.ready.then(() => {
      if (!isDisconnected) scheduleScan();
    });
  }

  // Web components whose script is still loading are empty until then.
  const pending = new Set<string>();
  for (const { localName } of content.querySelectorAll(':not(:defined)')) {
    if (localName.includes('-')) pending.add(localName);
  }
  for (const name of pending) {
    customElements.whenDefined(name).then(
      () => {
        if (!isDisconnected) scheduleScan();
      },
      () => {}, // Not a valid name, so it never will be.
    );
  }

  const onContentEvent = (event: Event) => {
    if (cover.open.size > 0 && isInsideKept(event.target as Node, content, false)) return;
    scheduleScan();
  };
  content.addEventListener('transitionend', onContentEvent);
  content.addEventListener('load', onContentEvent, true);
  // Bones do not move along with what is scrolled. Scroll events do not bubble.
  content.addEventListener('scroll', onContentEvent, { capture: true, passive: true });

  return {
    disconnect() {
      isDisconnected = true;
      if (frame !== null) window.cancelAnimationFrame(frame);
      clearTimeout(restTimer);
      resizeObserver?.disconnect();
      contentObserver.disconnect();
      unwatchPage();
      content.removeEventListener('transitionend', onContentEvent);
      content.removeEventListener('load', onContentEvent, true);
      content.removeEventListener('scroll', onContentEvent, true);
    },
  };
}

/** Calls `onResize` when an element changes size by at least half a pixel. */
function createResizeObserver(elements: Element[], onResize: () => void): ResizeObserver | null {
  if (typeof ResizeObserver === 'undefined') return null;

  const sizes = new WeakMap<Element, { width: number; height: number }>();
  const observer = new ResizeObserver((entries) => {
    let changed = entries.length === 0;
    for (const { target, contentRect } of entries) {
      const { width, height } = contentRect;
      const previous = sizes.get(target);
      if (
        previous &&
        Math.abs(previous.width - width) < 0.5 &&
        Math.abs(previous.height - height) < 0.5
      ) {
        continue;
      }
      sizes.set(target, { width, height });
      // The first report of kept content has nothing new, it was just measured.
      if (previous) changed = true;
    }
    if (changed) onResize();
  });
  for (const element of elements) {
    const { width, height } = element.getBoundingClientRect();
    sizes.set(element, { width, height });
    observer.observe(element);
  }
  return observer;
}
