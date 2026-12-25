// Warnings during development. Every body sits inside the same check, so production builds drop
// it with its messages. The `try` is for pages without a bundler, where `process` is missing.
declare const process: { env: { NODE_ENV?: string } };

const TROUBLESHOOTING = 'https://autoskel.rizrmdhn.com/docs/troubleshooting';

/** Content that is still empty after this many milliseconds is not just arriving late. */
const SETTLE_MS = 1000;
/** Ignores a shorter load, and the extra mount and unmount of React's StrictMode. */
const MIN_LOAD_MS = 50;
/** Hardly any request takes this long, so it has probably failed. */
const STUCK_MS = 30_000;

let lastStuckWarning = -Infinity;

export interface SkeletonWatch {
  platform: 'react' | 'vanilla' | 'native';
  isEmpty: () => boolean;
  /** Better advice for when nothing is drawn, if there is any. */
  findCause?: () => string | undefined;
  /** Logged with the warnings, so it can be found on the page. Not checked while `display: none`. */
  element?: Element;
}

/**
 * Warns when a skeleton has nothing to draw, or stays for very long. Call it when loading starts,
 * after the first scan, and the returned function when loading ends. Does nothing in production.
 */
export function watchSkeleton({
  platform,
  isEmpty,
  findCause,
  element,
}: SkeletonWatch): () => void {
  try {
    if (process.env.NODE_ENV === 'development') {
      const isRendered = () => !element || element.getClientRects().length > 0;
      const log = (message: string) =>
        console.warn(`[autoskel] ${message}`, ...(element ? [element] : []));

      const startedEmpty = isEmpty();
      const wasRendered = isRendered();
      const startedAt = Date.now();
      let warned = false;
      const warnEmpty = () => {
        if (warned) return;
        warned = true;
        const advice =
          findCause?.() ??
          {
            react:
              'Render the real component with sample data, and use <SkeletonRepeat> for lists.',
            vanilla: 'Put sample content in the element before calling start().',
            native:
              'Render the real component with sample data, use <SkeletonRepeat> for lists, and use Skel.* instead of View and Text in custom components.',
          }[platform];
        log(
          `Nothing was drawn while loading. ${advice} See ${TROUBLESHOOTING}#nothing-is-drawn`,
        );
      };

      const emptyTimer = setTimeout(() => {
        if (startedEmpty && isEmpty() && isRendered()) warnEmpty();
      }, SETTLE_MS);
      const stuckTimer = setTimeout(() => {
        // One warning is enough for a page full of skeletons.
        if (!isRendered() || Date.now() - lastStuckWarning < STUCK_MS) return;
        lastStuckWarning = Date.now();
        const advice =
          platform === 'vanilla' ? 'call stop()' : 'set `loading` to `false`';
        log(
          `Still loading after ${STUCK_MS / 1000} seconds. If the request failed, ${advice} on errors too. See ${TROUBLESHOOTING}#the-skeleton-never-goes-away`,
        );
      }, STUCK_MS);
      return () => {
        clearTimeout(emptyTimer);
        clearTimeout(stuckTimer);
        // The content may be the real one by now, so this relies on how loading started.
        const isLongEnough = Date.now() - startedAt >= MIN_LOAD_MS;
        if (startedEmpty && isLongEnough && wasRendered && isEmpty()) warnEmpty();
      };
    }
  } catch {
    // No bundler.
  }
  return () => {};
}
