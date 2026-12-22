'use client';

import * as RN from 'react-native';
import { createNativeAutoSkeleton } from './AutoSkeleton.js';
import type { RNPrimitives } from './types.js';

const bindings = createNativeAutoSkeleton(RN as unknown as RNPrimitives);

export const AutoSkeleton = bindings.AutoSkeleton;
export const Skel = bindings.Skel;
export const SkeletonBone = bindings.SkeletonBone;
export const transformNativeTree = bindings.transformNativeTree;

export {
  createUniwindAdapter,
  extractLayoutClassNames,
  parseUniwindClassHints,
} from './uniwind.js';
export {
  NativeRuntimeProvider,
  useNativeRuntime,
  type NativeRuntimeValue,
} from './runtimeContext.js';
export { INNER_HIDDEN_STYLE, type ClassNameResolverRenderProps } from './types.js';
export * from '@rizrmdhn/autoskel-core';
