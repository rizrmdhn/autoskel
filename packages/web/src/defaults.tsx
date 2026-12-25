'use client';

import { createContext, useContext, type ReactNode } from 'react';
import { mergeSkeletonDefaults, useStableDefaults } from '@rizrmdhn/autoskel-core';
import type { AutoSkeletonProps } from './AutoSkeleton.js';

type SkeletonDefaults = Pick<
  AutoSkeletonProps,
  | 'delay'
  | 'minDuration'
  | 'fadeDuration'
  | 'animation'
  | 'boneComponent'
  | 'colorScheme'
  | 'theme'
  | 'defaultLines'
  | 'ariaLabel'
>;

export interface AutoSkeletonDefaultsProps extends SkeletonDefaults {
  children: ReactNode;
}

const DefaultsContext = createContext<SkeletonDefaults>({});

/**
 * Default props for every `<AutoSkeleton>` below it, e.g. for the whole app. Props on an
 * `<AutoSkeleton>` win, and `theme` is merged field by field.
 */
export function AutoSkeletonDefaults({ children, ...defaults }: AutoSkeletonDefaultsProps) {
  const outer = useContext(DefaultsContext);
  const value = useStableDefaults(mergeSkeletonDefaults(outer, defaults));
  return <DefaultsContext.Provider value={value}>{children}</DefaultsContext.Provider>;
}

export function useWithDefaults(props: AutoSkeletonProps): AutoSkeletonProps {
  return mergeSkeletonDefaults(useContext(DefaultsContext), props);
}
