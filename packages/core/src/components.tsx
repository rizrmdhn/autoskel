'use client';

import { cloneElement, Fragment, isValidElement, type ReactNode } from 'react';
import { useSkeletonLoading } from './context.js';

export interface SkeletonRepeatProps {
  /** How many times to repeat the template while loading. */
  count: number;
  /** Placeholder item shown while loading. */
  template?: ReactNode | ((index: number) => ReactNode);
  /**
   * The real content, shown once loading finishes. Pass a function if it cannot
   * be evaluated while loading, for example when `items` is still `undefined`.
   *
   * Without `template`, children are the placeholder item instead and
   * `fallback` is the real content.
   */
  children?: ReactNode | ((index: number) => ReactNode);
  /** The real content when `children` is the placeholder. Unused with `template`. */
  fallback?: ReactNode | (() => ReactNode);
}

/**
 * Repeats a placeholder item while loading, because an empty list has nothing
 * to measure, then renders the real list.
 *
 * ```tsx
 * <SkeletonRepeat count={3} template={<ProductCard item={placeholderItem} />}>
 *   {items.map((item) => <ProductCard key={item.id} item={item} />)}
 * </SkeletonRepeat>
 * ```
 */
export function SkeletonRepeat({ count, template, fallback, children }: SkeletonRepeatProps) {
  const loading = useSkeletonLoading();
  const hasTemplate = template !== undefined;

  if (!loading) {
    if (hasTemplate) {
      return <>{typeof children === 'function' ? children(0) : children}</>;
    }
    if (fallback !== undefined) {
      return <>{typeof fallback === 'function' ? fallback() : fallback}</>;
    }
    return typeof children === 'function' ? null : <>{children}</>;
  }

  const item = hasTemplate ? template : children;
  const safeCount = Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0;
  const items: ReactNode[] = [];

  for (let i = 0; i < safeCount; i += 1) {
    if (typeof item === 'function') {
      items.push(<Fragment key={i}>{item(i)}</Fragment>);
    } else if (isValidElement(item)) {
      items.push(cloneElement(item, { key: i }));
    } else {
      items.push(<Fragment key={i}>{item}</Fragment>);
    }
  }

  return <>{items}</>;
}

export interface SkeletonPlaceholderProps {
  /** Shown while loading. */
  placeholder: ReactNode;
  /** The real content, shown once loading finishes. */
  children?: ReactNode;
}

/**
 * Swaps `children` for a placeholder template while `loading` is true.
 */
export function SkeletonPlaceholder({ placeholder, children }: SkeletonPlaceholderProps) {
  const loading = useSkeletonLoading();
  return <>{loading ? placeholder : children}</>;
}
