// Bumps core, web and native to one shared version, commits, tags `vX.Y.Z` and
// pushes. The tag starts .github/workflows/release.yml, which publishes to npm.
//
// Usage: pnpm release <target> [--dry-run] [--no-push] [--any-branch]
//
//   target:
//     major | minor | patch                   next stable version
//     major | minor | patch  alpha|beta|rc    start a prerelease (0.2.0-beta.1)
//     alpha | beta | rc                       continue the current prerelease
//     stable                                  finish the current prerelease
//     x.y.z | x.y.z-beta.N                    explicit version
//
//   --dry-run      print the plan, change nothing
//   --no-push      commit and tag locally only (used for the first release)
//   --any-branch   allow releasing from a branch other than main
//
// See docs/RELEASING.md.

import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { hasChangelogEntry, resolveNextVersion } from './version.mjs';
import { capture, fail, git, PACKAGES, readManifest, readSharedVersion, ROOT, run } from './workspace.mjs';

const USAGE =
  'Usage: pnpm release <major|minor|patch [alpha|beta|rc] | alpha|beta|rc | stable | x.y.z> [--dry-run] [--no-push] [--any-branch]';
const FLAGS = ['--dry-run', '--no-push', '--any-branch'];
const CHANGELOG = 'apps/docs/content/docs/changelog.mdx';

function main() {
  const args = process.argv.slice(2);
  const flags = args.filter((arg) => arg.startsWith('--'));
  const [target, preId, ...extra] = args.filter((arg) => !arg.startsWith('--'));

  const unknown = flags.find((flag) => !FLAGS.includes(flag));
  if (unknown) throw new Error(`Unknown option: ${unknown}\n${USAGE}`);
  if (!target || extra.length > 0) throw new Error(USAGE);

  const dryRun = flags.includes('--dry-run');
  const push = !flags.includes('--no-push');

  const current = readSharedVersion();
  const next = resolveNextVersion(current, target, preId);
  const tag = `v${next}`;

  // A dry run only warns, so the plan still prints.
  const check = (ok, message) => {
    if (ok) return;
    if (!dryRun) throw new Error(message);
    console.warn(`! ${message}`);
  };

  check(!git('status', '--porcelain'), 'Working tree is not clean. Commit or stash first.');

  const branch = git('branch', '--show-current');
  check(branch !== '', 'Not on a branch (detached HEAD).');
  check(
    branch === 'main' || flags.includes('--any-branch'),
    `On branch '${branch}'. Release from 'main' or pass --any-branch.`,
  );

  git('fetch', 'origin', '--tags', '--quiet');
  const behind = capture('git', ['rev-list', '--count', `HEAD..origin/${branch}`]);
  check(!behind.ok || behind.stdout === '0', `Branch '${branch}' is behind origin. Pull first.`);
  check(!git('tag', '--list', tag), `Tag '${tag}' already exists.`);
  check(
    hasChangelogEntry(readFileSync(path.join(ROOT, CHANGELOG), 'utf8'), next),
    `No '## ${next}' heading in ${CHANGELOG}. Rename 'Unreleased' to it and commit first.`,
  );

  console.log(`Release ${current} -> ${next} on '${branch}'`);
  for (const pkg of PACKAGES) console.log(`  ${pkg.name}@${next}`);
  console.log(`  tag: ${tag}${push ? '' : ' (local only)'}`);

  if (dryRun) {
    console.log('Dry run: nothing changed.');
    return;
  }

  if (next !== current) {
    for (const pkg of PACKAGES) {
      // Edit the text, not the parsed JSON, to keep formatting and line endings.
      const text = readManifest(pkg.manifest);
      const updated = text.replace(`"version": "${current}"`, `"version": "${next}"`);
      if (updated === text) throw new Error(`No version field to update in ${pkg.manifest}`);
      writeFileSync(path.join(ROOT, pkg.manifest), updated);
    }
    git('add', ...PACKAGES.map((pkg) => pkg.manifest));
    git('commit', '-m', `build: release ${tag}`);
  }
  git('tag', tag);

  if (push) {
    // Atomic: never leaves a pushed tag without its commit, or the reverse.
    run('git', ['push', '--atomic', 'origin', branch, tag]);
    console.log(`Pushed ${tag}. The Release workflow publishes it to npm.`);
  } else {
    console.log(`Created ${tag} locally. Push it with: git push --atomic origin ${branch} ${tag}`);
  }
}

try {
  main();
} catch (error) {
  fail(error.message);
}
