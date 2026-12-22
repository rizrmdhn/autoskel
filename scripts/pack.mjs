// Packs the built packages into one folder, ready for `publish.mjs --from`.
//
// Usage: pnpm run pack:packages <folder>

import path from 'node:path';
import { fail, PACKAGES, packPackage } from './workspace.mjs';

const [outDir, ...extra] = process.argv.slice(2);

try {
  if (!outDir || extra.length > 0) throw new Error('Usage: pnpm run pack:packages <folder>');
  for (const { name } of PACKAGES) packPackage(name, path.resolve(outDir));
} catch (error) {
  fail(error.message);
}
