import { isValidElement, type ReactNode } from 'react';
import { SkeletonPlaceholder, SkeletonRepeat } from '@rizrmdhn/autoskel-core';

declare const process: { env: { NODE_ENV?: string } };

const warned = new WeakSet<Element>();
let checkedStyles = false;

/**
 * Warns when the page came with a skeleton from the server, but without `SKELETON_CSS`. Call it
 * while the first skeleton renders: until then, every skeleton on the page is from the server.
 */
export function warnAboutMissingStyles(): void {
  try {
    if (process.env.NODE_ENV === 'development') {
      if (checkedStyles || typeof document === 'undefined') return;
      checkedStyles = true;
      const element = document.querySelector('.autoskel-content-hidden');
      // The inline style hides it, and `SKELETON_CSS` makes it visible again.
      if (!element || getComputedStyle(element).opacity !== '0') return;
      console.warn(
        '[autoskel] The server sent a skeleton without its styles, so it is not visible until JavaScript runs. Add SKELETON_CSS to the root layout. See https://autoskel.rizrmdhn.com/docs/guides/ssr',
        element,
      );
    }
  } catch {
    // No bundler.
  }
}

/**
 * Warns about `SkeletonRepeat` and `SkeletonPlaceholder` in kept content, where visitors would see
 * their sample data. Cannot see inside custom components. Does nothing in production.
 */
export function warnAboutKeptPlaceholders(
  children: ReactNode,
  element: Element,
  /** Has its own loading state, so what is inside is not searched. */
  boundary: unknown,
): void {
  try {
    if (process.env.NODE_ENV === 'development') {
      if (warned.has(element)) return;

      const find = (node: ReactNode, isKept: boolean): string | null => {
        if (Array.isArray(node)) {
          for (const child of node) {
            const found = find(child, isKept);
            if (found) return found;
          }
          return null;
        }
        if (!isValidElement<Record<string, unknown>>(node) || node.type === boundary) return null;
        if (isKept && node.type === SkeletonRepeat) return 'SkeletonRepeat';
        if (isKept && node.type === SkeletonPlaceholder) return 'SkeletonPlaceholder';
        return find(
          node.props.children as ReactNode,
          isKept || node.props['data-skeleton'] === 'keep',
        );
      };

      const name = find(children, false);
      if (!name) return;
      warned.add(element);
      console.warn(
        `[autoskel] <${name}> is inside data-skeleton="keep", so visitors see its sample data while loading. Move it out of the kept element. See https://autoskel.rizrmdhn.com/docs/guides/partial-skeletons#rules`,
        element,
      );
    }
  } catch {
    // No bundler.
  }
}
