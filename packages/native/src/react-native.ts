'use client';

import { bindings } from './bindings.js';

/** Replaces images, text and controls inside it with bones while `loading`. */
export const AutoSkeleton = bindings.AutoSkeleton;
/** `View`, `Text`, `Image`, `Pressable`, `TouchableOpacity` and `TextInput` that turn into bones inside a loading `<AutoSkeleton>`. */
export const Skel = bindings.Skel;
/** A single bone, for skeletons you draw yourself. */
export const SkeletonBone = bindings.SkeletonBone;
/**
 * A `Skel` version of a component from another package:
 *
 * ```tsx
 * import { Image } from 'expo-image';
 * export const SkelImage = withSkeleton(Image, 'media');
 * ```
 *
 * With the Babel plugin, plain ones then turn into bones too.
 */
export const withSkeleton = bindings.withSkeleton;
export const transformNativeTree = bindings.transformNativeTree;

export { createNativeWindAdapter, type NativeWindCssHook } from './nativewind.js';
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
export type { SkeletonStorage } from './storage.js';
export type { WithSkeletonProps } from './primitives.js';
export type { WithSkeletonOptions, WithSkeletonRole } from './transform.js';
export type { NativeAutoSkeletonProps } from './AutoSkeleton.js';
export { INNER_HIDDEN_STYLE } from './style.js';
export type { BoneComponent, ClassNameResolverRenderProps } from './types.js';
export * from '@rizrmdhn/autoskel-core';
