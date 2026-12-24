import type { ElementType, Key } from 'react';
import * as runtime from 'react/jsx-dev-runtime';
import { replaceType } from './replace.js';

export { Fragment } from 'react/jsx-dev-runtime';
export type { JSX } from 'react/jsx-dev-runtime';

export function jsxDEV(
  type: ElementType,
  props: unknown,
  key: Key | undefined,
  isStatic: boolean,
  source?: runtime.JSXSource,
  self?: unknown,
) {
  return runtime.jsxDEV(replaceType(type), props, key, isStatic, source, self);
}
