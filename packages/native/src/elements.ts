/** For containers while loading: they stay in the tree, but may be labelled with sample data. */
export const UNLABELLED_PROPS: Record<string, unknown> = Object.freeze({
  accessible: false,
  accessibilityLabel: undefined,
  accessibilityHint: undefined,
  accessibilityValue: undefined,
  'aria-label': undefined,
  'aria-valuetext': undefined,
});

export function getComponentLabel(type: unknown): string {
  if (typeof type === 'string') return type;
  if (typeof type === 'function') {
    const fn = type as { displayName?: string; name?: string };
    return fn.displayName || fn.name || '';
  }
  if (typeof type === 'object' && type !== null) {
    const obj = type as {
      displayName?: string;
      render?: { displayName?: string; name?: string };
    };
    return obj.displayName || obj.render?.displayName || obj.render?.name || '';
  }
  return '';
}
