import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PACKAGES, packPackage, run } from './workspace.mjs';

const tmpDir = mkdtempSync(path.join(os.tmpdir(), 'autoskel-pack-'));

try {
  for (const { name } of PACKAGES) {
    console.log(`\n=== Verifying ${name} ===`);
    const tarball = packPackage(name, tmpDir);

    console.log(`-> publint ${path.basename(tarball)}`);
    run('pnpm', ['exec', 'publint', tarball, '--strict']);

    console.log(`-> attw ${path.basename(tarball)} (--profile esm-only)`);
    run('pnpm', ['exec', 'attw', tarball, '--profile', 'esm-only']);
  }

  console.log('\nAll packages passed publint and attw verification.');
} finally {
  rmSync(tmpDir, { recursive: true, force: true });
}
