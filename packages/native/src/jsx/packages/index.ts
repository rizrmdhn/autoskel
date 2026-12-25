import * as React from 'react';
import { replaceContentType } from '../replace.js';

export function createElement(
  type: React.ElementType,
  props?: React.Attributes | null,
  ...children: React.ReactNode[]
) {
  return React.createElement(replaceContentType(type), props, ...children);
}
