const STYLE_ATTR = 'data-autoskel-styles';

const SKELETON_CSS = `
@keyframes autoskel-shimmer {
  0% {
    background-position: 200% 0;
  }
  100% {
    background-position: -200% 0;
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

.autoskel-overlay {
  position: absolute;
  inset: 0;
  pointer-events: none;
  overflow: hidden;
}

.autoskel-card {
  position: absolute;
  box-sizing: border-box;
  background-color: var(--autoskel-card-bg);
  border-style: solid;
  border-color: var(--autoskel-card-border);
}

.autoskel-bone {
  position: absolute;
  box-sizing: border-box;
  background-color: var(--autoskel-base);
}

.autoskel-shimmer {
  background-image: linear-gradient(
    90deg,
    var(--autoskel-base) 25%,
    var(--autoskel-highlight) 50%,
    var(--autoskel-base) 75%
  );
  background-size: 200% 100%;
  animation: autoskel-shimmer var(--autoskel-duration, 1400ms) ease-in-out infinite;
}

.autoskel-pulse {
  animation: autoskel-pulse var(--autoskel-duration, 1400ms) ease-in-out infinite;
}

@media (prefers-reduced-motion: reduce) {
  .autoskel-shimmer,
  .autoskel-pulse {
    animation: none;
    background-image: none;
    background-color: var(--autoskel-base);
  }
}
`.trim();

/**
 * Idempotently injects skeleton keyframes and utility classes into `document.head`.
 * Safe to call during SSR (no-op when `document` is unavailable).
 */
export function ensureSkeletonStyles(): void {
  if (typeof document === 'undefined') return;
  if (document.head.querySelector(`style[${STYLE_ATTR}]`)) return;

  const styleEl = document.createElement('style');
  styleEl.setAttribute(STYLE_ATTR, 'true');
  styleEl.textContent = SKELETON_CSS;
  document.head.appendChild(styleEl);
}
