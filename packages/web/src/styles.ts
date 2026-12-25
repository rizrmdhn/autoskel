import { COVERED_ATTR, KEEP_SELECTOR as KEEP, OPEN_ATTR } from './cover.js';
import { AUTO_COLORS_CSS } from './theme.js';

/** Marks the `<style>` element holding `SKELETON_CSS`, so it is not injected twice. */
export const STYLE_ATTR = 'data-autoskel-styles';

/**
 * Matches the content only until `AutoSkeleton` runs in the browser, which makes it `inert`.
 * React never runs a Suspense fallback sent by the server, so there it stays like this.
 */
const SERVER = `.autoskel-content-hidden:not([inert]):not([${OPEN_ATTR}])`;
const NOT_KEPT = `:not(${KEEP}, ${KEEP} *)`;
const SERVER_MEDIA = `${SERVER} :is(img, svg, video, canvas, [role="img"])${NOT_KEPT}`;
const SERVER_BLOCK = `${SERVER} :is(button, input, textarea, select, [data-skeleton="circle"], [data-skeleton="block"], [data-skeleton="media"], [data-skeleton="control"], [data-slot="avatar"], [data-slot="button"], [data-slot="badge"], [data-slot="input"], [data-slot="textarea"], [data-slot="select-trigger"], [data-slot="skeleton"])${NOT_KEPT}`;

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

@keyframes autoskel-fade {
  to {
    opacity: 0;
  }
}

.autoskel-root {
  position: relative;
}

@supports (color: light-dark(#000, #fff)) {
  .autoskel-root,
  .autoskel-overlay {
    ${AUTO_COLORS_CSS}
  }
}

.autoskel-content-hidden {
  opacity: 0;
  pointer-events: none;
  user-select: none;
  -webkit-user-select: none;
}

/* A skeleton without JavaScript: bars over each line of text, and filled media and controls. */
${SERVER} {
  opacity: 1 !important;
}

${SERVER},
${SERVER} ${NOT_KEPT} {
  -webkit-text-fill-color: transparent !important;
  text-decoration-line: line-through !important;
  text-decoration-style: solid !important;
  text-decoration-color: var(--autoskel-base) !important;
  text-decoration-thickness: 0.82em !important;
}

${SERVER} ${NOT_KEPT}::marker,
${SERVER} ${NOT_KEPT}::placeholder {
  color: transparent !important;
}

${SERVER_MEDIA},
${SERVER_BLOCK} {
  background: var(--autoskel-base) !important;
  border-color: transparent !important;
  box-shadow: none !important;
  text-decoration-line: none !important;
  /* Moves the picture out of its box, which keeps its size. */
  object-position: -9999px 0 !important;
}

${SERVER_MEDIA} *,
${SERVER_BLOCK} *,
${SERVER} [data-skeleton="ignore"] {
  visibility: hidden !important;
}

${SERVER}.autoskel-content-animated > * {
  animation: autoskel-pulse var(--autoskel-duration, 1400ms) ease-in-out infinite;
}

/* A line or animation on an ancestor would also show on kept content. */
${SERVER}:has(${KEEP}),
${SERVER} :has(${KEEP}) {
  text-decoration-line: none !important;
}

${SERVER}.autoskel-content-animated:has(${KEEP}) > * {
  animation: none;
}

/* Kept content stays as it is. Elements around it stay visible, everything else is hidden. */
.autoskel-content-hidden[${OPEN_ATTR}] {
  opacity: 1 !important;
  user-select: auto !important;
  -webkit-user-select: auto !important;
}

[${OPEN_ATTR}] {
  pointer-events: none;
  -webkit-text-fill-color: transparent;
}

:where(.autoskel-content-hidden, .autoskel-host) :where(${KEEP}) {
  pointer-events: auto;
  -webkit-text-fill-color: currentcolor;
}

[${COVERED_ATTR}] {
  opacity: 0 !important;
  transition: none !important;
  pointer-events: none !important;
}

/* Added by createSkeleton() to an element it does not own, only while loading. */
.autoskel-host {
  -webkit-text-fill-color: transparent;
}

.autoskel-host-static {
  position: relative !important;
}

.autoskel-overlay {
  position: absolute;
  inset: 0;
  pointer-events: none;
  overflow: hidden;
  contain: layout style paint;
}

/* Lies over the real content, which can already be used. */
.autoskel-fading {
  animation: autoskel-fade ease-out forwards;
}

/* Before the delay has passed. Cards look like the real ones, so they can already be shown. */
.autoskel-waiting > :not(.autoskel-card) {
  visibility: hidden !important;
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

/* Holds all bones, so a pulse is one animation. One for each bone would slow down the page. */
.autoskel-bones {
  position: absolute;
  inset: 0;
  z-index: 2;
}

/* Lies over the bones, with a \`clip-path\` in their shape. */
.autoskel-shimmer {
  position: absolute;
  inset: 0;
  z-index: 3;
  overflow: hidden;
  contain: layout style paint;
}

/* Without it, the highlight would also show between the bones. */
@supports not (clip-path: path("M0 0")) {
  .autoskel-shimmer {
    display: none;
  }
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

/* A rule of its own, because a browser that does not know \`:dir()\` skips all of it. */
.autoskel-shimmer:dir(rtl)::after {
  animation-direction: reverse;
}

.autoskel-pulse {
  animation: autoskel-pulse var(--autoskel-duration, 1400ms) ease-in-out infinite;
}

/* High contrast replaces every background, so without this the bones look like the page. */
@media (forced-colors: active) {
  .autoskel-bone {
    forced-color-adjust: none;
    background-color: GrayText !important;
  }
  .autoskel-shimmer {
    display: none;
  }
  /* It also replaces the transparent color of loose text, which would then show. */
  .autoskel-host,
  [${OPEN_ATTR}] {
    forced-color-adjust: none;
    background: Canvas !important;
    border-color: CanvasText !important;
  }
  .autoskel-overlay,
  :where(.autoskel-content-hidden, .autoskel-host) :where(${KEEP}) {
    forced-color-adjust: auto;
  }
  ${SERVER},
  ${SERVER} ${NOT_KEPT} {
    forced-color-adjust: none;
    background-color: transparent !important;
    text-decoration-color: GrayText !important;
  }
  ${SERVER_MEDIA},
  ${SERVER_BLOCK} {
    background: GrayText !important;
  }
}

@media (prefers-reduced-motion: reduce) {
  .autoskel-fading {
    display: none;
  }
  .autoskel-shimmer::after {
    animation: none;
    display: none;
  }
  .autoskel-pulse,
  ${SERVER}.autoskel-content-animated > * {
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
