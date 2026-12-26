'use client';

import { useEffect, useState, type RefObject } from 'react';
import type { MeasurableNode } from './fade.js';
import type { RNPrimitives } from './types.js';

const CHECK_INTERVAL_MS = 500;

/**
 * Hook that tells whether a bone is on the screen or at most one screen away from it. Even with a
 * shared animation, the native driver updates every animated view in every frame, also the ones
 * nobody can see. Always `true` before React Native 0.82, where a ref cannot be measured right away.
 */
export function createNearScreenHook(rn: RNPrimitives) {
  const watched = new Map<MeasurableNode, (isNear: boolean) => void>();
  let timer: ReturnType<typeof setInterval> | undefined;

  // On a timer, because there is no event for a scroll or a move of any parent.
  function check() {
    const screen = rn.Dimensions?.get('window');
    if (!screen) return;
    for (const [node, setIsNear] of watched) {
      const rect = node.getBoundingClientRect?.();
      if (!rect) continue;
      setIsNear(
        rect.y < screen.height * 2 &&
          rect.y + rect.height > -screen.height &&
          rect.x < screen.width * 2 &&
          rect.x + rect.width > -screen.width,
      );
    }
  }

  function watch(node: MeasurableNode, setIsNear: (isNear: boolean) => void) {
    watched.set(node, setIsNear);
    timer ??= setInterval(check, CHECK_INTERVAL_MS);
    return () => {
      watched.delete(node);
      if (watched.size > 0) return;
      clearInterval(timer);
      timer = undefined;
    };
  }

  function useNearScreen(ref: RefObject<MeasurableNode | null>, isActive: boolean): boolean {
    const [isNear, setIsNear] = useState(true);

    useEffect(() => {
      const node = ref.current;
      if (!isActive || !node?.getBoundingClientRect) return;
      const unwatch = watch(node, setIsNear);
      return () => {
        unwatch();
        setIsNear(true);
      };
    }, [ref, isActive]);

    return isNear;
  }

  return useNearScreen;
}
