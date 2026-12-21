declare module 'react-native' {
  import type { RNPrimitives } from './types.js';
  export const View: RNPrimitives['View'];
  export const Text: RNPrimitives['Text'];
  export const Image: RNPrimitives['Image'];
  export const Pressable: RNPrimitives['Pressable'];
  export const TouchableOpacity: RNPrimitives['TouchableOpacity'];
  export const TextInput: RNPrimitives['TextInput'];
  export const ScrollView: RNPrimitives['ScrollView'];
  export const StyleSheet: RNPrimitives['StyleSheet'];
  export const Animated: RNPrimitives['Animated'];
}
