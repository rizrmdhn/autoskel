'use client';

import { bindings } from './bindings.js';

/** Replaces images, text and controls inside it with bones while `loading`. */
export const AutoSkeleton = bindings.AutoSkeleton;
/** `View`, `Text`, `Image`, `Pressable`, `TouchableOpacity` and `TextInput` that turn into bones inside a loading `<AutoSkeleton>`. */
export const Skel = bindings.Skel;
/** A single bone, for skeletons you draw yourself. */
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
export { AutoSkeletonDefaults, type AutoSkeletonDefaultsProps } from './defaults.js';
export type { NativeAutoSkeletonProps } from './AutoSkeleton.js';
export {
  INNER_HIDDEN_STYLE,
  type BoneComponent,
  type ClassNameResolverRenderProps,
} from './types.js';
export * from '@rizrmdhn/autoskel-core';
