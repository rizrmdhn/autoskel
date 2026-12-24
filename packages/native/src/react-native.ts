'use client';

import {
  AccessibilityInfo,
  Animated,
  Appearance,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { createNativeAutoSkeleton } from './AutoSkeleton.js';
import type { RNPrimitives } from './types.js';

// Named imports: with a namespace import, Uniwind cannot swap in its components on the web.
const bindings = createNativeAutoSkeleton({
  AccessibilityInfo,
  Animated,
  Appearance,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} as unknown as RNPrimitives);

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
export type { NativeAutoSkeletonProps } from './AutoSkeleton.js';
export {
  INNER_HIDDEN_STYLE,
  type BoneComponent,
  type ClassNameResolverRenderProps,
} from './types.js';
export * from '@rizrmdhn/autoskel-core';
