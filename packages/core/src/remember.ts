'use client';

import { Fragment, isValidElement, useEffect, useSyncExternalStore, type ReactNode } from 'react';

const PREFIX = 'autoskel-count:';

/** Kept in memory too: React Native has no `localStorage`, and a browser can block it. */
const counts = new Map<string, number>();

interface CountStorage {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
}

function getStorage(): CountStorage | undefined {
  try {
    return (globalThis as { localStorage?: CountStorage }).localStorage;
  } catch {
    return undefined;
  }
}

function readCount(key: string): number | undefined {
  const known = counts.get(key);
  if (known !== undefined) return known;
  const stored = getStorage()?.getItem(PREFIX + key);
  const count = stored ? Number(stored) : NaN;
  if (!Number.isInteger(count) || count < 0) return undefined;
  counts.set(key, count);
  return count;
}

function saveCount(key: string, count: number): void {
  if (readCount(key) === count) return;
  counts.set(key, count);
  try {
    getStorage()?.setItem(PREFIX + key, String(count));
  } catch {
    // Full or blocked. It is still known until the page is closed.
  }
}

/**
 * How many items a list renders: the elements with a `key`, so a heading next to them does not
 * count. `undefined` without an array, for example for a component that renders the list itself.
 */
export function countItems(node: ReactNode): number | undefined {
  if (Array.isArray(node)) {
    let total = 0;
    for (const child of node as ReactNode[]) {
      const isItem = isValidElement(child) && child.key !== null;
      total += isItem ? 1 : (countItems(child) ?? 0);
    }
    return total;
  }
  if (isValidElement<{ children?: ReactNode }>(node) && node.type === Fragment) {
    return countItems(node.props.children);
  }
  return undefined;
}

const subscribe = () => () => {};
const getServerCount = () => undefined;

/** The count of the last time, and saves the current one. Does nothing without a `key`. */
export function useRememberedCount(
  key: string | undefined,
  /** `undefined` while loading. */
  current: number | undefined,
): number | undefined {
  useEffect(() => {
    if (key !== undefined && current !== undefined) saveCount(key, current);
  }, [key, current]);

  // The server does not know the count, so hydration starts without it too.
  return useSyncExternalStore(
    subscribe,
    () => (key === undefined ? undefined : readCount(key)),
    getServerCount,
  );
}
