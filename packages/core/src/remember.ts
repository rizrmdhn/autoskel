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

/** Where `remember` keeps its numbers. `AsyncStorage` fits, and so does anything synchronous. */
export interface SkeletonStorage {
  getItem(key: string): string | null | undefined | Promise<string | null | undefined>;
  setItem(key: string, value: string): unknown;
}

/** @internal Without one, `localStorage` is used where it exists. */
export const SkeletonStorageContext = createContext<SkeletonStorage | undefined>(undefined);

function getLocalStorage(): SkeletonStorage | undefined {
  try {
    return (globalThis as { localStorage?: SkeletonStorage }).localStorage;
  } catch {
    return undefined;
  }
}

/** Lists that are waiting for a number, when the storage does not answer at once. */
const listeners = new Set<() => void>();
/** Asked for once, so an unknown list does not ask again on every render. */
const requested = new Set<string>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function parseCount(stored: string | null | undefined): number | undefined {
  const count = stored ? Number(stored) : NaN;
  return Number.isInteger(count) && count >= 0 ? count : undefined;
}

function readCount(key: string, storage = getLocalStorage()): number | undefined {
  const known = counts.get(key);
  if (known !== undefined || requested.has(key)) return known;
  let stored: ReturnType<SkeletonStorage['getItem']>;
  try {
    stored = storage?.getItem(PREFIX + key);
  } catch {
    return undefined;
  }
  if (typeof stored === 'object' && stored !== null) {
    requested.add(key);
    stored.then(
      (value) => {
        const count = parseCount(value);
        // The list may have loaded in the meantime, and knows better.
        if (count === undefined || counts.has(key)) return;
        counts.set(key, count);
        for (const listener of listeners) listener();
      },
      () => {},
    );
    return undefined;
  }
  const count = parseCount(stored);
  if (count !== undefined) counts.set(key, count);
  return count;
}

function saveCount(key: string, count: number, storage = getLocalStorage()): void {
  if (readCount(key, storage) === count) return;
  counts.set(key, count);
  // Full or blocked is fine. It is still known until the page or app is closed.
  try {
    const saved = storage?.setItem(PREFIX + key, String(count));
    if (saved instanceof Promise) saved.catch(() => {});
  } catch {}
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

const getServerCount = () => undefined;

/** The count of the last time, and saves the current one. Does nothing without a `key`. */
export function useRememberedCount(
  key: string | undefined,
  /** `undefined` while loading. */
  current: number | undefined,
): number | undefined {
  const storage = useContext(SkeletonStorageContext);
  useEffect(() => {
    if (key !== undefined && current !== undefined) saveCount(key, current, storage);
  }, [key, current, storage]);

  // The server does not know the count, so hydration starts without it too.
  return useSyncExternalStore(
    subscribe,
    () => (key === undefined ? undefined : readCount(key, storage)),
    getServerCount,
  );
}
