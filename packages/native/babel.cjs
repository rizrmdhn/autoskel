'use strict';

const SOURCE = '@rizrmdhn/autoskel-native/jsx';
const PRAGMA = /@jsx(ImportSource|Runtime)?\s/;
const DOCS = 'https://autoskel.rizrmdhn.com/docs/api/react-native';

/** The JSX runtime of another package, such as NativeWind. Replacing it would remove its styles. */
function findOtherSource(plugins = []) {
  const sources = plugins.map(({ options }) => options?.importSource);
  return sources.find((source) => source && source !== 'react' && source !== SOURCE);
}

/** The part of the path after the last `node_modules`, or `undefined` for a file of the app. */
function getPackagePath(filename) {
  const parts = filename.split(/[\\/]node_modules[\\/]/);
  return parts.length > 1 ? parts.at(-1).replaceAll('\\', '/') : undefined;
}

/**
 * Compiles the JSX of your app with autoskel's JSX runtime, by adding a `@jsxImportSource` comment
 * to each file. Leaves `node_modules` alone, because React Native itself also has JSX in it, except
 * for `packages`, and files that already have such a comment.
 */
module.exports = function autoskelBabelPlugin(_api, { packages = [] } = {}) {
  return {
    name: 'autoskel',
    // Before any visitor runs, so it does not matter which plugin compiles the JSX.
    pre(file) {
      const filename = file.opts.filename;
      if (!filename) return;
      const packagePath = getPackagePath(filename);
      if (packagePath && !packages.some((name) => packagePath.startsWith(`${name}/`))) return;
      const comments = (file.ast.comments ??= []);
      if (comments.some(({ value }) => PRAGMA.test(`${value} `))) return;
      const other = findOtherSource(file.opts.plugins);
      if (other) {
        throw new Error(
          `[autoskel] Your JSX is already compiled for "${other}", and a file can only use one JSX runtime. ` +
            `Remove "@rizrmdhn/autoskel-native/babel" from your Babel config and use the Skel components instead. See ${DOCS}#${other === 'nativewind' ? 'with-nativewind' : 'without-skel'}`,
        );
      }
      comments.push({ type: 'CommentBlock', value: `* @jsxImportSource ${packagePath ? `${SOURCE}/packages` : SOURCE} ` });
    },
  };
};
