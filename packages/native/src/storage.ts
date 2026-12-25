import type { CountStorage } from '@rizrmdhn/autoskel-core';

/** Where `remember` keeps its numbers. `AsyncStorage` fits, and so does anything synchronous. */
export interface SkeletonStorage {
  getItem(key: string): string | null | undefined | Promise<string | null | undefined>;
  setItem(key: string, value: string): unknown;
}

const wrapped = new WeakMap<SkeletonStorage, CountStorage>();

/** Lets a list render before an asynchronous storage has answered, and again when it has. */
export function toCountStorage(storage: SkeletonStorage): CountStorage {
  let result = wrapped.get(storage);
  if (!result) {
    result = wrapStorage(storage);
    wrapped.set(storage, result);
  }
  return result;
}

function wrapStorage(storage: SkeletonStorage): CountStorage {
  /** What was asked for, so an unknown list does not ask again on every render. */
  const answers = new Map<string, string | null | undefined>();
  const listeners = new Set<() => void>();
  return {
    getItem(key) {
      if (answers.has(key)) return answers.get(key);
      const stored = storage.getItem(key);
      if (typeof stored !== 'object' || stored === null) return stored;
      answers.set(key, undefined);
      stored.then(
        (value) => {
          answers.set(key, value);
          for (const listener of listeners) listener();
        },
        () => {},
      );
      return undefined;
    },
    setItem(key, value) {
      const saved = storage.setItem(key, value);
      // Full or blocked is fine. The number is still known until the app is closed.
      if (saved instanceof Promise) saved.catch(() => {});
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
