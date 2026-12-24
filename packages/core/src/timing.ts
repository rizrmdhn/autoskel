'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';

/**
 * - `waiting`: loading, but the bones are held back by `delay`.
 * - `fresh`: the skeleton appeared less than `minDuration` ago, so it stays even if loading ends.
 * - `settled`: it can be removed as soon as loading ends.
 */
type Phase = 'idle' | 'waiting' | 'fresh' | 'settled';

export interface SkeletonTiming {
  /** The content is hidden. */
  active: boolean;
  /** `active`, but the bones are not drawn yet. */
  waiting: boolean;
}

const subscribe = () => () => {};

/** `true` on the server and while its markup is hydrated. */
function useIsServerMarkup(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => false,
    () => true,
  );
}

function nextPhase(phase: Phase, loading: boolean, first: Phase): Phase {
  if (loading) return phase === 'idle' ? first : phase;
  return phase === 'fresh' ? 'fresh' : 'idle';
}

/** Applies `delay` and `minDuration` (in milliseconds) to `loading`. */
export function useSkeletonTiming(
  loading: boolean,
  delay = 0,
  minDuration = 0,
): SkeletonTiming {
  const isServerMarkup = useIsServerMarkup();
  const shown: Phase = minDuration > 0 ? 'fresh' : 'settled';
  // Server markup already shows a skeleton. Hiding it again for `delay` would make it flash.
  const first: Phase = delay > 0 && !isServerMarkup ? 'waiting' : shown;

  const [storedPhase, setPhase] = useState<Phase>(() => nextPhase('idle', loading, first));
  const phase = nextPhase(storedPhase, loading, first);
  // During render, so `loading` never takes effect a frame late.
  if (phase !== storedPhase) setPhase(phase);

  useEffect(() => {
    if (phase !== 'waiting') return;
    const timer = setTimeout(() => setPhase(shown), delay);
    return () => clearTimeout(timer);
  }, [phase, shown, delay]);

  useEffect(() => {
    if (phase !== 'fresh') return;
    const timer = setTimeout(() => setPhase('settled'), minDuration);
    return () => clearTimeout(timer);
  }, [phase, minDuration]);

  return { active: phase !== 'idle', waiting: phase === 'waiting' };
}
