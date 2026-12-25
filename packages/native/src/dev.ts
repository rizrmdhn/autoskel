import { isValidElement, type ReactNode } from 'react';

/**
 * Why nothing was drawn, if the reason is a `FlatList` or similar without items. Cannot see
 * inside custom components. Only called for a warning during development.
 */
export function findEmptyList(node: ReactNode): string | undefined {
  if (Array.isArray(node)) {
    for (const child of node as ReactNode[]) {
      const found = findEmptyList(child);
      if (found) return found;
    }
    return undefined;
  }
  if (!isValidElement<Record<string, unknown>>(node)) return undefined;
  const { data, renderItem, children } = node.props;
  if (typeof renderItem === 'function' && (!data || (Array.isArray(data) && data.length === 0))) {
    return 'The list has no `data`. Give it sample items while loading, such as `data={items ?? sampleItems}`.';
  }
  return findEmptyList(children as ReactNode);
}
