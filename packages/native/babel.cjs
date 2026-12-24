'use strict';

const SOURCE = '@rizrmdhn/autoskel-native/jsx';
const PRAGMA = /@jsx(ImportSource|Runtime)?\s/;

/**
 * Compiles the JSX of your app with autoskel's JSX runtime, by adding a `@jsxImportSource` comment
 * to each file. Leaves `node_modules` alone, because React Native itself also has JSX in it, and
 * files that already have such a comment.
 */
module.exports = function autoskelBabelPlugin() {
  return {
    name: 'autoskel',
    // Before any visitor runs, so it does not matter which plugin compiles the JSX.
    pre(file) {
      const filename = file.opts.filename;
      if (!filename || /[\\/]node_modules[\\/]/.test(filename)) return;
      const comments = (file.ast.comments ??= []);
      if (comments.some(({ value }) => PRAGMA.test(`${value} `))) return;
      comments.push({ type: 'CommentBlock', value: `* @jsxImportSource ${SOURCE} ` });
    },
  };
};
