'use client';

import { cloneElement, Fragment, isValidElement, type ReactNode } from 'react';
import { useSkeletonLoading } from './context.js';
import { countItems, useRememberedCount } from './remember.js';

export interface SkeletonRepeatProps {
  /** How many times to repeat the template while loading. */
  count: number;
  /**
   * A name for this list. The skeleton then repeats the template as often as the list had items
   * the last time, at least once and at most `count` times. Browsers keep the number in
   * `localStorage`. React Native needs `storage` on `<AutoSkeletonDefaults>`, or it only lasts
   * until the app closes.
   */
  remember?: string;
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
export function SkeletonRepeat({
  count,
  remember,
  template,
  fallback,
  children,
}: SkeletonRepeatProps) {
  const loading = useSkeletonLoading();
  const hasTemplate = template !== undefined;

  let content: ReactNode = null;
  if (!loading) {
    if (hasTemplate) {
      content = typeof children === 'function' ? children(0) : children;
    } else if (fallback !== undefined) {
      content = typeof fallback === 'function' ? fallback() : fallback;
    } else if (typeof children !== 'function') {
      content = children;
    }
  }

  const isCounted = remember !== undefined && !loading;
  const lastCount = useRememberedCount(remember, isCounted ? countItems(content) : undefined);
  if (!loading) return <>{content}</>;

  const item = hasTemplate ? template : children;
  const maxCount = Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0;
  // An empty list still gets one, because a skeleton without bones looks broken.
  const safeCount = Math.min(maxCount, Math.max(1, lastCount ?? maxCount));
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
