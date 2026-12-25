/** The margin keeps it from making a scroll container one pixel longer. */
const HIDDEN =
  'position:absolute;width:1px;height:1px;margin:-1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap';

/**
 * Has screen readers say `message`, without showing it. Inside of `host`, because everything outside
 * of an open dialog is silent. Returns a function that takes it back.
 */
export function announce(host: Element, message: string): () => void {
  const region = document.createElement('div');
  region.setAttribute('role', 'status');
  region.setAttribute('data-skeleton', 'ignore');
  region.style.cssText = HIDDEN;
  host.append(region);
  // Only a change is announced, and only in an element that the screen reader already knows.
  let timer = setTimeout(() => {
    region.textContent = message;
    timer = setTimeout(() => region.remove(), 5000);
  }, 100);
  return () => {
    clearTimeout(timer);
    region.remove();
  };
}
