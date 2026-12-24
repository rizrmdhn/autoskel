'use client';

import { useSyncExternalStore } from 'react';
import type { RNPrimitives } from './types.js';

const getServerSnapshot = () => false;

/** Hook for dark mode: the system setting, or what the app passed to `Appearance.setColorScheme`. */
export function createDarkModeHook(rn: RNPrimitives): () => boolean {
  // Optional calls: automocked modules return nothing.
  const subscribe = (listener: () => void) => {
    const subscription = rn.Appearance?.addChangeListener(listener);
    return () => subscription?.remove();
  };
  const getSnapshot = () => rn.Appearance?.getColorScheme() === 'dark';

  return function useDarkMode() {
    return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  };
}
