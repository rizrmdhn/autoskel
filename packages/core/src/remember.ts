'use client';

import {
  createContext,
  Fragment,
  isValidElement,
  useContext,
  useEffect,
  useSyncExternalStore,
  type ReactNode,
} from 'react';

const PREFIX = 'autoskel-count:';

/** Kept in memory too: React Native may have no storage, and a browser can block it. */
const counts = new Map<string, number>();

/** @internal */
export interface CountStorage {
  getItem: (key: string) => string | null | undefined;
  setItem: (key: string, value: string) => void;
  /** For a storage that does not know every value at once. */
  subscribe?: (listener: () => void) => () => void;
}

/** @internal Without one, `localStorage` is used where it exists. */
export const CountStorageContext = createContext<CountStorage | undefined>(undefined);

function getLocalStorage(): CountStorage | undefined {
  try {
    return (globalThis as { localStorage?: CountStorage }).localStorage;
  } catch {
    return undefined;
  }
}

function readCount(key: string, storage = getLocalStorage()): number | undefined {
  const known = counts.get(key);
  if (known !== undefined) return known;
  const stored = storage?.getItem(PREFIX + key);
  const count = stored ? Number(stored) : NaN;
  if (!Number.isInteger(count) || count < 0) return undefined;
  counts.set(key, count);
  return count;
}

function saveCount(key: string, count: number, storage = getLocalStorage()): void {
  if (readCount(key, storage) === count) return;
  counts.set(key, count);
  try {
    storage?.setItem(PREFIX + key, String(count));
  } catch {
    // Full or blocked. It is still known until the page or app is closed.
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
  const storage = useContext(CountStorageContext);
  useEffect(() => {
    if (key !== undefined && current !== undefined) saveCount(key, current, storage);
  }, [key, current, storage]);

  // The server does not know the count, so hydration starts without it too.
  return useSyncExternalStore(
    storage?.subscribe ?? subscribe,
    () => (key === undefined ? undefined : readCount(key, storage)),
    getServerCount,
  );
}
