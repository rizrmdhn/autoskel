'use client';

import { useEffect, useState } from 'react';
import type { RNAnimatedValue, RNPrimitives } from './types.js';

/** Hook for the built-in animation. Returns an opacity that goes down and up while active. */
export function createPulseHook(rn: RNPrimitives) {
  function usePulse(isActive: boolean, durationMs: number): RNAnimatedValue {
    const [opacity] = useState(() => new rn.Animated.Value(1));

    useEffect(() => {
      if (!isActive) return;
      const fadeTo = (toValue: number, duration: number) =>
        rn.Animated.timing(opacity, { toValue, duration, useNativeDriver: true });
      const halfDuration = Math.round(durationMs / 2);
      const loop = rn.Animated.loop(
        rn.Animated.sequence([fadeTo(0.45, halfDuration), fadeTo(1, halfDuration)]),
      );
      loop.start();
      return () => {
        loop.stop();
        fadeTo(1, 0).start();
      };
    }, [isActive, opacity, durationMs]);

    return opacity;
  }

  return usePulse;
}
