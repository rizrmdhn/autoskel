'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

/**
 * - `waiting`: loading, but the bones are held back by `delay`.
 * - `fresh`: the skeleton appeared less than `minDuration` ago, so it stays even if loading ends.
 * - `settled`: it can be removed as soon as loading ends.
 * - `fading`: loading ended and the content is shown, with the skeleton fading out over it.
 */
type Phase = 'idle' | 'waiting' | 'fresh' | 'settled' | 'fading';

export interface SkeletonTiming {
  /** The content is hidden. */
  active: boolean;
  /** `active`, but the bones are not drawn yet. */
  waiting: boolean;
  /** No longer `active`, but the bones are still fading out. */
  fading: boolean;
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

interface PhaseOptions {
  /** Phase of a new load. */
  first: Phase;
  /** Phase once the bones are drawn. */
  shown: Phase;
  canFade: boolean;
}

function nextPhase(phase: Phase, loading: boolean, options: PhaseOptions): Phase {
  if (loading) {
    if (phase === 'idle') return options.first;
    // Still on screen, so holding it back for `delay` would make it flash.
    return phase === 'fading' ? options.shown : phase;
  }
  if (phase === 'settled' && options.canFade) return 'fading';
  return phase === 'fresh' || phase === 'fading' ? phase : 'idle';
}

/** Applies `delay`, `minDuration` and `fadeDuration` (in milliseconds) to `loading`. */
export function useSkeletonTiming(
  loading: boolean,
  delay = 0,
  minDuration = 0,
  fadeDuration = 0,
): SkeletonTiming {
  const isServerMarkup = useIsServerMarkup();
  const shown: Phase = minDuration > 0 ? 'fresh' : 'settled';
  // Server markup already shows a skeleton. Hiding it again for `delay` would make it flash.
  const first: Phase = delay > 0 && !isServerMarkup ? 'waiting' : shown;

  const options = { first, shown, canFade: fadeDuration > 0 };

  const [storedPhase, setPhase] = useState<Phase>(() => nextPhase('idle', loading, options));
  const phase = nextPhase(storedPhase, loading, options);
  // During render, so `loading` never takes effect a frame late.
  if (phase !== storedPhase) setPhase(phase);

  let next: Phase | undefined;
  let wait = 0;
  if (phase === 'waiting') [next, wait] = [shown, delay];
  else if (phase === 'fresh') [next, wait] = ['settled', minDuration];
  else if (phase === 'fading') [next, wait] = ['idle', fadeDuration];

  useEffect(() => {
    if (!next) return;
    const timer = setTimeout(setPhase, wait, next);
    return () => clearTimeout(timer);
  }, [phase, next, wait]);

  const fading = phase === 'fading';
  return { active: phase !== 'idle' && !fading, waiting: phase === 'waiting', fading };
}

/**
 * Runs `onLoaded` when loading ends, and what it returned when loading starts again. Does nothing
 * for a component that is removed while loading, because that can also mean that someone left.
 */
export function useLoadedEffect(loading: boolean, onLoaded: () => (() => void) | void): void {
  const wasLoadingRef = useRef(false);
  const onLoadedRef = useRef(onLoaded);
  useEffect(() => {
    onLoadedRef.current = onLoaded;
  });
  useEffect(() => {
    const hasEnded = wasLoadingRef.current && !loading;
    wasLoadingRef.current = loading;
    if (hasEnded) return onLoadedRef.current();
  }, [loading]);
}
