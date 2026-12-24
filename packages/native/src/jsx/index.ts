import * as React from 'react';
import { replaceType } from './replace.js';

/** Babel calls this instead of `jsx` for `<View {...props} key="a" />`. */
export function createElement(
  type: React.ElementType,
  props?: React.Attributes | null,
  ...children: React.ReactNode[]
) {
  return React.createElement(replaceType(type), props, ...children);
}
