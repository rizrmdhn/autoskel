import { version, type ElementType } from 'react';
import { bindings } from '../bindings.js';

declare const process: { env: { NODE_ENV?: string } };

if (process.env.NODE_ENV !== 'production' && parseInt(version, 10) < 19) {
  console.warn(
    `[autoskel] The Babel plugin needs React 19, but this app uses ${version}. The \`ref\` of View, Text and the others does not work. Use the Skel components instead. See https://autoskel.rizrmdhn.com/docs/api/react-native#without-skel`,
  );
}

/** `Skel.Text` for `Text`, and so on. Other types stay as they are. */
export function replaceType(type: ElementType): ElementType {
  return typeof type === 'string' ? type : ((bindings.replacements.get(type) as ElementType) ?? type);
}
