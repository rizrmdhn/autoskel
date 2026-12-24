import { isValidElement, type ReactNode } from 'react';
import { SkeletonPlaceholder, SkeletonRepeat } from '@rizrmdhn/autoskel-core';

declare const process: { env: { NODE_ENV?: string } };

const warned = new WeakSet<Element>();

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
