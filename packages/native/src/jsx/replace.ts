import { version, type ElementType } from 'react';
import { Image, Text, TextInput } from 'react-native';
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

const CONTENT_TYPES = new Set<unknown>([Image, Text, TextInput]);

/**
 * For the inside of other packages. Their containers stay as they are: a row of a list is often a
 * `Pressable`, which would become one large bone.
 */
export function replaceContentType(type: ElementType): ElementType {
  return CONTENT_TYPES.has(type) || bindings.registered.has(type) ? replaceType(type) : type;
}
