'use client';

import { isValidElement, useEffect, useMemo, type ReactNode } from 'react';
import { parseSkeletonRole, SkeletonProvider, useSkeleton } from '@rizrmdhn/autoskel-core';
import { useNativeRuntime } from './runtimeContext.js';

/** Everything inside renders as if nothing is loading. */
export function KeptContent({ children }: { children?: ReactNode }) {
  const { onDraw } = useNativeRuntime();
  useEffect(() => onDraw?.(), [onDraw]);
  return <IdleContent>{children}</IdleContent>;
}

/**
 * `KeptContent` that does not count as drawn. Also for custom bones: with the Babel plugin their
 * plain components are `Skel` components, which would draw a custom bone again, without end.
 */
export function IdleContent({ children }: { children?: ReactNode }) {
  const config = useSkeleton();
  const idleConfig = useMemo(() => ({ ...config, loading: false }), [config]);
  return <SkeletonProvider value={idleConfig}>{children}</SkeletonProvider>;
}

/** Elements never change, so each one is only searched once. */
const searched = new WeakMap<object, boolean>();

/** Whether the JSX has `skeletonRole="keep"` in it. Cannot see inside custom components. */
export function containsKept(node: ReactNode): boolean {
  if (Array.isArray(node)) return node.some(containsKept);
  if (!isValidElement<Record<string, unknown>>(node)) return false;

  const known = searched.get(node);
  if (known !== undefined) return known;
  const result = isKept(node.props) || containsKept(node.props.children as ReactNode);
  searched.set(node, result);
  return result;
}

function isKept(props: Record<string, unknown>): boolean {
  const role = props.skeletonRole ?? props['data-skeleton'];
  return typeof role === 'string' && parseSkeletonRole(role) === 'keep';
}
