import path from 'node:path';

const ENTRIES = {
  '@rizrmdhn/autoskel-core/utils': 'core/src/utils.ts',
  '@rizrmdhn/autoskel-core': 'core/src/index.ts',
  '@rizrmdhn/autoskel-web/styles': 'web/src/styles.ts',
  '@rizrmdhn/autoskel-web/vanilla': 'web/src/vanilla.ts',
  '@rizrmdhn/autoskel-web': 'web/src/index.ts',
  '@rizrmdhn/autoskel-native/react-native': 'native/src/react-native.ts',
  '@rizrmdhn/autoskel-native': 'native/src/index.ts',
};

/**
 * Lets the tests and the playground read the package sources, so they need no build.
 * The first match wins, so a package comes after its subpaths.
 */
export const sourceAliases = Object.entries(ENTRIES).map(([find, file]) => ({
  find,
  replacement: path.resolve(import.meta.dirname, 'packages', file),
}));
