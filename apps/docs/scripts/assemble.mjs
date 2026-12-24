// Adds the playground to the exported docs, so both are deployed as one site.
import { cpSync, existsSync, renameSync, rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const app = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const demo = path.resolve(app, '../playground/dist');
const out = path.join(app, 'out');
const playground = path.join(out, 'playground');

if (!existsSync(path.join(demo, 'index.html'))) {
  throw new Error('apps/playground has no build. Run `pnpm --filter playground build` first.');
}

rmSync(playground, { recursive: true, force: true });
cpSync(demo, playground, { recursive: true });

// Published URLs: people install the registry items and agents read llms.txt from the site root.
for (const name of ['r', 'llms.txt']) {
  rmSync(path.join(out, name), { recursive: true, force: true });
  renameSync(path.join(playground, name), path.join(out, name));
}
