export {
  createNativeAutoSkeleton,
  type NativeAutoSkeletonProps,
} from './AutoSkeleton.js';

export { createSkeletonBone, type SkeletonBoneProps } from './bone.js';
export { createSkelPrimitives, type SkelPrimitiveExtraProps } from './primitives.js';
export {
  createMeasuredComponents,
  createTreeTransformer,
  type NativeTransformContext,
} from './transform.js';
export { createUniwindAdapter, parseUniwindClassHints } from './uniwind.js';

export type {
  NativeStyleAdapter,
  RNAnimatedComposite,
  RNAnimatedValue,
  RNLayoutEvent,
  RNPrimitives,
  RNStyle,
  RNStyleProp,
  ShimmerRenderContext,
  ShimmerRenderer,
  SkeletonMetaProps,
  UniwindResolveHook,
} from './types.js';

export * from '@autoskel/core';
