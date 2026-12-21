'use client';

import { createContext, useContext, type ReactNode } from 'react';
import { DEFAULT_LIGHT_THEME } from './classify.js';
import type { SkeletonConfig } from './types.js';

export const DEFAULT_SKELETON_CONFIG: SkeletonConfig = {
  loading: false,
  animation: 'shimmer',
  theme: DEFAULT_LIGHT_THEME,
  minLineHeight: 12,
  defaultLines: 1,
};

export const SkeletonLoadingContext = createContext<boolean>(false);
export const SkeletonContext = createContext<SkeletonConfig>(DEFAULT_SKELETON_CONFIG);

export interface SkeletonProviderProps {
  value: SkeletonConfig;
  children: ReactNode;
}

export function SkeletonProvider({ value, children }: SkeletonProviderProps) {
  return (
    <SkeletonLoadingContext.Provider value={value.loading}>
      <SkeletonContext.Provider value={value}>
        {children}
      </SkeletonContext.Provider>
    </SkeletonLoadingContext.Provider>
  );
}

export function useSkeleton(): SkeletonConfig {
  return useContext(SkeletonContext);
}

export function useSkeletonLoading(): boolean {
  return useContext(SkeletonLoadingContext);
}
