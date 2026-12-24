import type { DemoProps } from './types';

export function NativeDemo({ colorScheme }: Pick<DemoProps, 'colorScheme'>) {
  return (
    <figure className="mx-auto w-full max-w-[375px]">
      <iframe
        src={`${import.meta.env.BASE_URL}native/?theme=${colorScheme}`}
        title="React Native demo"
        className="h-[720px] w-full rounded-[2.5rem] border-8 border-foreground/80 bg-background"
      />
      <figcaption className="mt-3 text-center text-xs text-muted-foreground">
        The Expo demo, running in your browser through react-native-web. Spacing can differ
        slightly from Android and iOS.
      </figcaption>
    </figure>
  );
}
