'use client';

import { createContext, useContext, type ComponentType, type ReactNode } from 'react';
import type { FadingBones } from './fade.js';
import type {
  BoneComponent,
  ClassNameResolverRenderProps,
  RNAnimatedValue,
  RNStyle,
  ShimmerRenderer,
} from './types.js';

export interface NativeRuntimeValue {
  StyleResolver?: ComponentType<ClassNameResolverRenderProps>;
  /** Pure non-hook className resolver (optional) */
  resolveClassName?: (className?: string) => RNStyle;
  renderShimmer?: ShimmerRenderer;
  boneComponent?: BoneComponent;
  sharedOpacity: RNAnimatedValue | null;
  /** From 0 to 1, for the moving highlight of `shimmer`. Only set while that is used. */
  sharedProgress?: RNAnimatedValue;
  /** `theme` has its own `baseColor`, so do not change it on colored cards. */
  keepBoneColor?: boolean;
  /** `delay` has not passed yet: bones take up their space, but are invisible. */
  waiting?: boolean;
  /**
   * Inside the invisible text that is measured. `Skel.*` render as usual there, because bones in
   * it would change its size.
   */
  isMeasuring?: boolean;
  /** @internal Set when the bones have to fade out. Every bone adds itself. */
  fadingBones?: FadingBones;
  /** Called by every bone and kept part, to warn when there are none. */
  onDraw?: () => void;
}

export const DEFAULT_NATIVE_RUNTIME: NativeRuntimeValue = {
  sharedOpacity: null,
};

export const NativeRuntimeContext =
  createContext<NativeRuntimeValue>(DEFAULT_NATIVE_RUNTIME);

/**
 * `isMeasuring` on its own. Every `Skel` component reads it, also when nothing is loading, and an
 * inline `renderShimmer` would otherwise render all of them again with each `<AutoSkeleton>`.
 */
const MeasuringContext = createContext(false);

export interface NativeRuntimeProviderProps {
  value: NativeRuntimeValue;
  children: ReactNode;
}

export function NativeRuntimeProvider({ value, children }: NativeRuntimeProviderProps) {
  return (
    <NativeRuntimeContext.Provider value={value}>
      <MeasuringContext.Provider value={value.isMeasuring ?? false}>
        {children}
      </MeasuringContext.Provider>
    </NativeRuntimeContext.Provider>
  );
}

export function useIsMeasuring(): boolean {
  return useContext(MeasuringContext);
}

export function useNativeRuntime(): NativeRuntimeValue {
  return useContext(NativeRuntimeContext);
}
