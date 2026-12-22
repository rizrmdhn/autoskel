/** Marks the `<style>` element holding `SKELETON_CSS`, so it is not injected twice. */
export const STYLE_ATTR = 'data-autoskel-styles';

/** The skeleton styles. Put them in the server-rendered `<head>` to avoid a flash before hydration. */
export const SKELETON_CSS = `
@keyframes autoskel-shimmer {
  0% {
    transform: translate3d(-100%, 0, 0);
  }
  100% {
    transform: translate3d(100%, 0, 0);
  }
}

@keyframes autoskel-pulse {
  0%, 100% {
    opacity: 1;
  }
  50% {
    opacity: 0.45;
  }
}

.autoskel-root {
  position: relative;
}

.autoskel-content-hidden {
  opacity: 0;
  pointer-events: none;
  user-select: none;
  -webkit-user-select: none;
}

/* Added by createSkeleton() to an element it does not own, only while loading. */
.autoskel-host {
  -webkit-text-fill-color: transparent;
}

.autoskel-host-static {
  position: relative !important;
}

.autoskel-host > :not(.autoskel-overlay) {
  opacity: 0 !important;
  transition: none !important;
  pointer-events: none !important;
  user-select: none;
  -webkit-user-select: none;
}

.autoskel-overlay {
  position: absolute;
  inset: 0;
  pointer-events: none;
  overflow: hidden;
  contain: layout style paint;
}

.autoskel-card {
  position: absolute;
  box-sizing: border-box;
  overflow: hidden;
  background-color: var(--autoskel-card-bg);
  border-style: solid;
  border-color: var(--autoskel-card-border);
}

.autoskel-card-section {
  position: absolute;
  box-sizing: border-box;
  border-style: solid;
  border-color: var(--autoskel-card-border);
}

.autoskel-bone {
  position: absolute;
  box-sizing: border-box;
  background-color: var(--autoskel-base);
  contain: layout style paint;
}

.autoskel-shimmer {
  overflow: hidden;
}

.autoskel-shimmer::after {
  content: "";
  position: absolute;
  inset: 0;
  background-image: linear-gradient(
    90deg,
    transparent 0%,
    var(--autoskel-highlight) 50%,
    transparent 100%
  );
  transform: translate3d(-100%, 0, 0);
  animation: autoskel-shimmer var(--autoskel-duration, 1400ms) ease-in-out infinite;
  will-change: transform;
}

.autoskel-pulse {
  animation: autoskel-pulse var(--autoskel-duration, 1400ms) ease-in-out infinite;
}

@media (prefers-reduced-motion: reduce) {
  .autoskel-shimmer::after {
    animation: none;
    display: none;
  }
  .autoskel-pulse {
    animation: none;
  }
}
`.trim();

let cachedStyleEl: HTMLStyleElement | null = null;

/**
 * Idempotently injects skeleton keyframes and utility classes into `document.head`.
 * Safe to call during SSR (no-op when `document` is unavailable).
 */
export function ensureSkeletonStyles(): void {
  if (typeof document === 'undefined') return;
  if (cachedStyleEl?.isConnected) return;

  const existing = document.head.querySelector<HTMLStyleElement>(`style[${STYLE_ATTR}]`);
  if (existing) {
    cachedStyleEl = existing;
    return;
  }

  const styleEl = document.createElement('style');
  styleEl.setAttribute(STYLE_ATTR, 'true');
  styleEl.textContent = SKELETON_CSS;
  document.head.appendChild(styleEl);
  cachedStyleEl = styleEl;
}
