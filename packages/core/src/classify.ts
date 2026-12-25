import { isTransparentColor } from './color.js';
import type { ChromeDescriptor, SkeletonRole } from './types.js';

const VALID_ROLES = new Set<SkeletonRole>([
  'card',
  'text',
  'media',
  'control',
  'block',
  'circle',
  'ignore',
  'keep',
]);

/** True if a visible background, border or shadow makes an element look like a card. */
export function hasCardChrome(chrome: ChromeDescriptor): boolean {
  const hasVisibleBg = !isTransparentColor(chrome.backgroundColor);
  const hasVisibleBorder =
    typeof chrome.borderWidth === 'number' &&
    chrome.borderWidth > 0 &&
    !isTransparentColor(chrome.borderColor ?? '#000');
  const hasShadow = Boolean(chrome.hasShadow);

  return hasVisibleBg || hasVisibleBorder || hasShadow;
}

/** Reads a `data-skeleton` value. Unknown values give `undefined`. */
export function parseSkeletonRole(value?: string | null): SkeletonRole | undefined {
  if (!value) return undefined;
  const normalized = value.trim().toLowerCase() as SkeletonRole;
  return VALID_ROLES.has(normalized) ? normalized : undefined;
}
