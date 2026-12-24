// Warnings during development. Every body sits inside the same check, so production builds drop
// it with its messages. The `try` is for pages without a bundler, where `process` is missing.
declare const process: { env: { NODE_ENV?: string } };

const TROUBLESHOOTING = 'https://autoskel.rizrmdhn.com/docs/troubleshooting#nothing-is-drawn';

/** Content that is still empty after this many milliseconds is not just arriving late. */
const SETTLE_MS = 1000;
/** Ignores a shorter load, and the extra mount and unmount of React's StrictMode. */
const MIN_LOAD_MS = 50;

export interface EmptySkeletonCheck {
  platform: 'react' | 'vanilla' | 'native';
  isEmpty: () => boolean;
  /** Logged with the warning, so it can be found on the page. Not checked while `display: none`. */
  element?: Element;
}

/**
 * Warns when a skeleton has nothing to draw. Call it when loading starts, after the first scan,
 * and the returned function when loading ends. Does nothing in production.
 */
export function watchForEmptySkeleton({
  platform,
  isEmpty,
  element,
}: EmptySkeletonCheck): () => void {
  try {
    if (process.env.NODE_ENV === 'development') {
      const isRendered = () => !element || element.getClientRects().length > 0;
      if (!isEmpty()) return () => {};

      const wasRendered = isRendered();
      const startedAt = Date.now();
      let warned = false;
      const warn = () => {
        if (warned) return;
        warned = true;
        const advice = {
          react:
            'Render the real component with sample data, and use <SkeletonRepeat> for lists.',
          vanilla: 'Put sample content in the element before calling start().',
          native:
            'Render the real component with sample data, use <SkeletonRepeat> for lists, and use Skel.* instead of View and Text in custom components.',
        }[platform];
        console.warn(
          `[autoskel] Nothing was drawn while loading. ${advice} See ${TROUBLESHOOTING}`,
          ...(element ? [element] : []),
        );
      };

      const timer = setTimeout(() => {
        if (isEmpty() && isRendered()) warn();
      }, SETTLE_MS);
      return () => {
        clearTimeout(timer);
        // The content may be the real one by now, so this relies on how loading started.
        if (Date.now() - startedAt >= MIN_LOAD_MS && wasRendered && isEmpty()) warn();
      };
    }
  } catch {
    // No bundler.
  }
  return () => {};
}
