import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { AutoSkeleton } from '@rizrmdhn/autoskel-native/react-native';
import type { DemoProps } from './types';

/** Plain `StyleSheet` components. AutoSkeleton transforms the tree directly. */
export function StyleSheetDemo({ loading, animation, dark }: DemoProps) {
  const text = { color: dark ? '#f8fafc' : '#0f172a' };
  const muted = { color: dark ? '#94a3b8' : '#64748b' };
  const surface = {
    backgroundColor: dark ? '#0f172a' : '#ffffff',
    borderColor: dark ? '#334155' : '#e2e8f0',
  };

  return (
    <AutoSkeleton
      loading={loading}
      animation={animation}
      colorScheme={dark ? 'dark' : 'light'}
    >
      <View style={[styles.card, surface]}>
        <View style={styles.row}>
          <Image source={require('../assets/avatar.png')} style={styles.avatar} />
          <View style={styles.grow}>
            <Text style={[styles.title, text]}>Alex Rivera</Text>
            <Text style={[styles.body, muted]}>Frontend &amp; React Native engineer</Text>
          </View>
          <Pressable style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
            <Text style={styles.buttonLabel}>Follow</Text>
          </Pressable>
        </View>
        <Text style={[styles.body, muted]}>
          Yoga lays out the real text while loading, so every line of the skeleton wraps
          exactly where the content will.
        </Text>
        <View style={styles.row}>
          <Text style={[styles.body, styles.grow, text]}>Fills the row</Text>
          <Text style={[styles.body, muted]}>12 min ago</Text>
        </View>
        <Text style={[styles.body, styles.half, muted]}>
          This paragraph is limited to half of the card.
        </Text>
        <Text style={[styles.body, styles.corner, muted]}>Online</Text>
      </View>
    </AutoSkeleton>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 16, padding: 16, gap: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  grow: { flex: 1 },
  half: { width: '50%' },
  corner: { position: 'absolute', right: 16, bottom: 16 },
  avatar: { width: 48, height: 48, borderRadius: 24 },
  title: { fontSize: 16, lineHeight: 24, fontWeight: '700' },
  body: { fontSize: 14, lineHeight: 20 },
  button: {
    backgroundColor: '#2563eb',
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  pressed: { opacity: 0.8 },
  buttonLabel: { color: '#ffffff', fontSize: 13, fontWeight: '600' },
});
