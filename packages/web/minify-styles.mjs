// Runs after `tsc`. Bundlers leave strings alone, so without this every visitor would download the
// comments and whitespace of `SKELETON_CSS`.
import { readFileSync, writeFileSync } from 'node:fs';
import { transform } from 'esbuild';

const file = new URL('./dist/styles.js', import.meta.url);
const source = readFileSync(file, 'utf8');
const [, css] = source.match(/export const SKELETON_CSS = `((?:\\.|[^`\\])*)`\.trim\(\);/) ?? [];
if (!css) throw new Error('SKELETON_CSS was not found in dist/styles.js.');

// `${NAME}` stays, because writing out the long selectors each time would be larger. esbuild sees
// a plain name in its place, and one inside a block becomes a declaration.
const input = css.replace(/\$\{AUTO_COLORS_CSS\}/, '--AUTO_COLORS_CSS:0').replace(/\$\{(\w+)\}/g, '__$1__');
// Only whitespace: the rules have to stay as they are written.
const { code, warnings } = await transform(input, { loader: 'css', minifyWhitespace: true });
if (warnings.length > 0) throw new Error(warnings.map(({ text }) => text).join('\n'));
const output = code
  .trim()
  .replace(/--AUTO_COLORS_CSS: ?0/, '${AUTO_COLORS_CSS}')
  .replace(/__(\w+?)__/g, '${$1}');

const count = (text) => text.match(/\$\{\w+\}/g)?.length;
if (count(output) !== count(css)) throw new Error('A `${NAME}` in SKELETON_CSS was lost.');

// The removed lines go after the string, so the source map still fits the code below it.
const lines = '\n'.repeat(css.split('\n').length - 1);
writeFileSync(file, source.replace(`\`${css}\`.trim();`, () => `\`${output}\`;${lines}`));
