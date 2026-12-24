import type { ElementType } from 'react';
import { bindings } from '../bindings.js';

/** `Skel.Text` for `Text`, and so on. Other types stay as they are. */
export function replaceType(type: ElementType): ElementType {
  return typeof type === 'string' ? type : ((bindings.replacements.get(type) as ElementType) ?? type);
}
