// Publishes core, web and native from the release tag on HEAD.
//
// Usage: pnpm run publish:packages [--from <folder>] [--dry-run]
//
//   --from <folder>   publish tarballs made by pack.mjs instead of building.
//                     Needs no installed dependencies, so CI can keep
//                     third-party code out of the job that may publish.
//
// Packs with pnpm (resolves `workspace:*`) and uploads with npm (handles both
// Trusted Publishing in CI and interactive 2FA locally). Versions already on npm
// are skipped, so a run that failed halfway can simply be repeated.

import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { distTag } from './version.mjs';
import {
  capture,
  fail,
  git,
  PACKAGES,
  packPackage,
  readSharedVersion,
  run,
  tarballName,
} from './workspace.mjs';

function isPublished(name, version) {
  const result = capture('npm', ['view', `${name}@${version}`, 'version']);
  if (result.ok) return result.stdout !== '';
  if (/\bE404\b/.test(result.stderr)) return false;
  throw new Error(`Could not check ${name}@${version} on npm:\n${result.stderr}`);
}

function publishAll(version, dryRun, getTarball) {
  for (const { name } of PACKAGES) {
    if (isPublished(name, version)) {
      console.log(`\n${name}@${version} is already on npm, skipping.`);
      continue;
    }
    console.log(`\n=== Publishing ${name}@${version} ===`);
    run('npm', [
      'publish',
      getTarball(name),
      '--access',
      'public',
      '--tag',
      distTag(version),
      ...(dryRun ? ['--dry-run'] : []),
    ]);
  }
}

function main() {
  const { values } = parseArgs({
    options: { from: { type: 'string' }, 'dry-run': { type: 'boolean', default: false } },
  });
  const dryRun = values['dry-run'];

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

  if (values.from !== undefined) {
    const dir = path.resolve(values.from);
    const tarballOf = (name) => path.join(dir, tarballName(name, version));
    // Check all of them first, so a missing one cannot leave a half-done release.
    for (const { name } of PACKAGES) {
      if (!existsSync(tarballOf(name))) throw new Error(`Missing tarball: ${tarballOf(name)}`);
    }
    publishAll(version, dryRun, tarballOf);
    return;
  }

  run('pnpm', ['run', 'clean']);
  run('pnpm', ['run', 'build:packages']);
  const tmpDir = mkdtempSync(path.join(os.tmpdir(), 'autoskel-publish-'));
  try {
    publishAll(version, dryRun, (name) => packPackage(name, tmpDir));
  } finally {
    rmSync(tmpDir, { recursive: true, force: true });
  }
}

try {
  main();
} catch (error) {
  fail(error.message);
}
