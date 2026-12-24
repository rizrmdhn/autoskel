import type { ElementType, Key } from 'react';
import * as runtime from 'react/jsx-runtime';
import { replaceType } from './replace.js';

export { Fragment } from 'react/jsx-runtime';
export type { JSX } from 'react/jsx-runtime';

export function jsx(type: ElementType, props: unknown, key?: Key) {
  return runtime.jsx(replaceType(type), props, key);
}

export function jsxs(type: ElementType, props: unknown, key?: Key) {
  return runtime.jsxs(replaceType(type), props, key);
}
