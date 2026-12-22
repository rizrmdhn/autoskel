import { useEffect, useState } from 'react';
import { Animated, View } from 'react-native';

/** Stands in for `Skeleton` from React Native Reusables, without needing Reanimated. */
function Skeleton({ className = '' }: { className?: string }) {
  const [opacity] = useState(() => new Animated.Value(1));

  useEffect(() => {
    const fade = (toValue: number) =>
      Animated.timing(opacity, { toValue, duration: 1000, useNativeDriver: true });
    const loop = Animated.loop(Animated.sequence([fade(0.5), fade(1)]));
    loop.start();
    return () => loop.stop();
  }, [opacity]);

  return (
    <View className={`overflow-hidden rounded-md ${className}`}>
      <Animated.View style={{ flex: 1, opacity }}>
        <View className="flex-1 bg-violet-200 dark:bg-violet-900" />
      </Animated.View>
    </View>
  );
}

export { Skeleton };
