import { cloneElement, Fragment, isValidElement, type ReactNode } from 'react';
import { useSkeleton } from './context.js';

export interface SkeletonRepeatProps {
  count: number;
  fallback?: ReactNode;
  children: ReactNode | ((index: number) => ReactNode);
}

/**
 * Repeats a template item when `loading` is true (solving empty arrays like `items = []`),
 * and renders `fallback` (or `children`) once loading finishes.
 */
export function SkeletonRepeat({ count, fallback, children }: SkeletonRepeatProps) {
  const { loading } = useSkeleton();

  if (!loading) {
    if (fallback !== undefined) {
      return <>{fallback}</>;
    }
    return typeof children === 'function' ? null : <>{children}</>;
  }

  const safeCount = Math.max(0, Math.floor(count));
  const items: ReactNode[] = [];

  for (let i = 0; i < safeCount; i += 1) {
    if (typeof children === 'function') {
      items.push(<Fragment key={i}>{children(i)}</Fragment>);
    } else if (isValidElement(children)) {
      items.push(cloneElement(children, { key: i }));
    } else {
      items.push(<Fragment key={i}>{children}</Fragment>);
    }
  }

  return <>{items}</>;
}

export interface SkeletonPlaceholderProps {
  placeholder: ReactNode;
  children?: ReactNode;
}

/**
 * Swaps `children` for a placeholder template while `loading` is true.
 */
export function SkeletonPlaceholder({ placeholder, children }: SkeletonPlaceholderProps) {
  const { loading } = useSkeleton();
  return <>{loading ? placeholder : children}</>;
}
