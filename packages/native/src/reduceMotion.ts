'use client';

import { useSyncExternalStore } from 'react';
import type { RNPrimitives } from './types.js';

type UseReduceMotion = () => boolean;

const hooks = new WeakMap<RNPrimitives, UseReduceMotion>();

const getServerSnapshot = () => false;

/**
 * Hook for the system's Reduce Motion setting. All skeletons share one listener, which starts
 * with the first skeleton and stays for the lifetime of the app.
 */
export function createReduceMotionHook(rn: RNPrimitives): UseReduceMotion {
  const known = hooks.get(rn);
  if (known) return known;

  let started = false;
  let enabled = false;
  const listeners = new Set<() => void>();

  const update = (next: boolean) => {
    if (next === enabled) return;
    enabled = next;
    listeners.forEach((listener) => listener());
  };

  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    if (!started) {
      started = true;
      // Optional calls: automocked modules return nothing. If reading fails, keep animating.
      rn.AccessibilityInfo?.addEventListener('reduceMotionChanged', update);
      rn.AccessibilityInfo?.isReduceMotionEnabled()?.then(update, () => {});
    }
    return () => {
      listeners.delete(listener);
    };
  };

  const getSnapshot = () => enabled;

  function useReduceMotion() {
    return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  }

  hooks.set(rn, useReduceMotion);
  return useReduceMotion;
}
