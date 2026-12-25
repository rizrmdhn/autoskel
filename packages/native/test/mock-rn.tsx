import type { ReactNode } from 'react';
import type { RNPrimitives, RNStyle, RNStyleProp } from '../src/types.js';

export type Props = Record<string, unknown>;

/** Like React Native: nothing to flatten gives `undefined`, not `{}`. */
function flatten(style?: RNStyleProp): RNStyle | undefined {
  if (!Array.isArray(style)) return style || undefined;
  return Object.assign({}, ...style.map(flatten)) as RNStyle;
}

type Overrides = Partial<Omit<RNPrimitives, 'Animated'>> & {
  Animated?: Partial<RNPrimitives['Animated']>;
};

/** `react-native` with plain HTML elements. Pass `animation` to see it start and stop. */
export function mockRN(
  { Animated, ...components }: Overrides = {},
  animation = { start() {}, stop() {} },
): RNPrimitives {
  const View = ({ children }: Props) => <div>{children as ReactNode}</div>;
  return {
    View,
    Text: ({ children }: Props) => <span>{children as ReactNode}</span>,
    Image: () => <img alt="" />,
    StyleSheet: { flatten },
    ...components,
    Animated: {
      View: components.View ?? View,
      Value: class {},
      loop: () => animation,
      sequence: () => animation,
      timing: () => animation,
      ...Animated,
    },
  };
}
