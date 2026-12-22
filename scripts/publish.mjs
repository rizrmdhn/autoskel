// Publishes core, web and native from the release tag on HEAD.
//
// Usage: pnpm run publish:packages [--dry-run]
//
// Packs with pnpm (resolves `workspace:*`) and uploads with npm (handles both
// Trusted Publishing in CI and interactive 2FA locally). Versions already on npm
// are skipped, so a run that failed halfway can simply be repeated.

import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { distTag } from './version.mjs';
import { capture, fail, git, PACKAGES, packPackage, readSharedVersion, run } from './workspace.mjs';

function isPublished(name, version) {
  const result = capture('npm', ['view', `${name}@${version}`, 'version']);
  if (result.ok) return result.stdout !== '';
  if (/\bE404\b/.test(result.stderr)) return false;
  throw new Error(`Could not check ${name}@${version} on npm:\n${result.stderr}`);
}

function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const unknown = args.find((arg) => arg !== '--dry-run');
  if (unknown) throw new Error(`Unknown option: ${unknown}`);

  const version = readSharedVersion();
  if (!dryRun) {
    const tags = git('tag', '--points-at', 'HEAD').split(/\r?\n/);
    if (!tags.includes(`v${version}`)) {
      throw new Error(`HEAD is not tagged v${version}. Run 'pnpm release' first.`);
    }
    if (git('status', '--porcelain')) {
      throw new Error('Working tree is not clean, so the package would not match its tag.');
    }
  }

  run('pnpm', ['run', 'clean']);
  run('pnpm', ['run', 'build:packages']);

  const tmpDir = mkdtempSync(path.join(os.tmpdir(), 'autoskel-publish-'));
  try {
    for (const { name } of PACKAGES) {
      if (isPublished(name, version)) {
        console.log(`\n${name}@${version} is already on npm, skipping.`);
        continue;
      }
      console.log(`\n=== Publishing ${name}@${version} ===`);
      const tarball = packPackage(name, tmpDir);
      run('npm', [
        'publish',
        tarball,
        '--access',
        'public',
        '--tag',
        distTag(version),
        ...(dryRun ? ['--dry-run'] : []),
      ]);
    }
  } finally {
    rmSync(tmpDir, { recursive: true, force: true });
  }
}

try {
  main();
} catch (error) {
  fail(error.message);
}
