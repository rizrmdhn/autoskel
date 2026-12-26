'use client';

import {
  AccessibilityInfo,
  Animated,
  Appearance,
  Dimensions,
  I18nManager,
  Image,
  Platform,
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
export const bindings = createNativeAutoSkeleton({
  AccessibilityInfo,
  Animated,
  Appearance,
  Dimensions,
  I18nManager,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} as unknown as RNPrimitives);
