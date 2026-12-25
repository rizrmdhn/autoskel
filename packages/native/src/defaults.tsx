'use client';

import { createContext, useContext, type ReactNode } from 'react';
import {
  CountStorageContext,
  mergeSkeletonDefaults,
  useStableDefaults,
} from '@rizrmdhn/autoskel-core';
import type { NativeAutoSkeletonProps } from './AutoSkeleton.js';
import { toCountStorage, type SkeletonStorage } from './storage.js';

type SkeletonDefaults = Omit<NativeAutoSkeletonProps, 'loading' | 'loadedMessage' | 'children'>;

export interface AutoSkeletonDefaultsProps extends SkeletonDefaults {
  /**
   * Keeps what `<SkeletonRepeat remember>` knows after the app is closed. Pass `AsyncStorage`, or
   * an object with a synchronous `getItem` and `setItem`, for example around MMKV.
   */
  storage?: SkeletonStorage;
  children: ReactNode;
}

const DefaultsContext = createContext<SkeletonDefaults>({});

function mergeDefaults<T extends SkeletonDefaults>(defaults: SkeletonDefaults, props: T): T {
  const merged = mergeSkeletonDefaults<T>(defaults as Partial<T>, props);
  // These take precedence over the prop next to them, but a default must not win from a prop.
  if (props.boneComponent && !props.renderShimmer) merged.renderShimmer = undefined;
  if (props.resolveClassName && !props.styleAdapter) merged.styleAdapter = undefined;
  return merged;
}

/**
 * Default props for every `<AutoSkeleton>` below it, e.g. for the whole app. Props on an
 * `<AutoSkeleton>` win, and `theme` is merged field by field.
 */
export function AutoSkeletonDefaults({ children, storage, ...defaults }: AutoSkeletonDefaultsProps) {
  const outer = useContext(DefaultsContext);
  const value = useStableDefaults(mergeDefaults(outer, defaults));
  const outerStorage = useContext(CountStorageContext);
  return (
    <CountStorageContext.Provider value={storage ? toCountStorage(storage) : outerStorage}>
      <DefaultsContext.Provider value={value}>{children}</DefaultsContext.Provider>
    </CountStorageContext.Provider>
  );
}

export function useWithDefaults(props: NativeAutoSkeletonProps): NativeAutoSkeletonProps {
  return mergeDefaults(useContext(DefaultsContext), props);
}
