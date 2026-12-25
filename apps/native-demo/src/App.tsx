import { AutoSkeletonDefaults, type SkeletonAnimation } from '@rizrmdhn/autoskel-native/react-native';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Uniwind, useUniwind } from 'uniwind';
import { ListDemo } from './ListDemo';
import { PackagesDemo } from './PackagesDemo';
import { PlainDemo } from './PlainDemo';
import { StyleSheetDemo } from './StyleSheetDemo';
import { UniwindDemo } from './UniwindDemo';

const ANIMATIONS: ReadonlyArray<{ id: SkeletonAnimation; label: string }> = [
  { id: 'pulse', label: 'Pulse' },
  { id: 'shimmer', label: 'Shimmer' },
  { id: 'none', label: 'Static' },
];

interface ChipProps {
  label: string;
  selected?: boolean;
  onPress: () => void;
}

function Chip({ label, selected = false, onPress }: ChipProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      className={`rounded-lg px-3.5 py-2 ${
        selected ? 'bg-blue-600' : 'bg-slate-200 dark:bg-slate-800'
      }`}
    >
      <Text
        className={`text-sm font-semibold ${
          selected ? 'text-white' : 'text-slate-700 dark:text-slate-200'
        }`}
      >
        {label}
      </Text>
    </Pressable>
  );
}

function SectionTitle({ children }: { children: string }) {
  return (
    <Text className="text-lg font-bold text-slate-900 dark:text-slate-50">{children}</Text>
  );
}

function Demo() {
  const [loading, setLoading] = useState(true);
  const [animation, setAnimation] = useState<SkeletonAnimation>('pulse');
  const [customBones, setCustomBones] = useState(false);
  const insets = useSafeAreaInsets();
  const { theme } = useUniwind();
  const dark = theme === 'dark';
  const demoProps = { loading, dark, customBones };

  return (
    <View className="flex-1 bg-slate-50 dark:bg-slate-950">
      <StatusBar style={dark ? 'light' : 'dark'} />
      <View
        className="gap-3 border-b border-slate-200 px-4 pb-3 dark:border-slate-800"
        style={{ paddingTop: insets.top + 12 }}
      >
        <Text className="text-2xl font-bold text-slate-900 dark:text-slate-50">
          Autoskel Native
        </Text>
        <View className="flex-row flex-wrap gap-2">
          <Chip
            label="Loading"
            selected={loading}
            onPress={() => setLoading((value) => !value)}
          />
          {ANIMATIONS.map(({ id, label }) => (
            <Chip
              key={id}
              label={label}
              selected={animation === id}
              onPress={() => setAnimation(id)}
            />
          ))}
          <Chip
            label="Custom bones"
            selected={customBones}
            onPress={() => setCustomBones((value) => !value)}
          />
          <Chip
            label="Dark"
            selected={dark}
            onPress={() => Uniwind.setTheme(dark ? 'light' : 'dark')}
          />
        </View>
      </View>
      <ScrollView
        showsVerticalScrollIndicator={Platform.OS !== 'web'}
        contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 24, gap: 16 }}
      >
        <AutoSkeletonDefaults
          animation={animation}
          colorScheme={dark ? 'dark' : 'light'}
          fadeDuration={250}
        >
          <SectionTitle>StyleSheet</SectionTitle>
          <StyleSheetDemo {...demoProps} />
          <SectionTitle>Plain components</SectionTitle>
          <PlainDemo {...demoProps} />
          <SectionTitle>Other packages</SectionTitle>
          <PackagesDemo {...demoProps} />
          <SectionTitle>FlashList</SectionTitle>
          <ListDemo {...demoProps} />
          <SectionTitle>Uniwind and Skel components</SectionTitle>
          <UniwindDemo {...demoProps} />
        </AutoSkeletonDefaults>
      </ScrollView>
    </View>
  );
}

export function App() {
  return (
    <SafeAreaProvider>
      <Demo />
    </SafeAreaProvider>
  );
}
