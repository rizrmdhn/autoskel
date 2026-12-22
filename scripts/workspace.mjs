import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Publish order: core first, because web and native depend on its exact version. */
export const PACKAGES = ['core', 'web', 'native'].map((dir) => ({
  name: `@rizrmdhn/autoskel-${dir}`,
  manifest: `packages/${dir}/package.json`,
}));

export function fail(message) {
  console.error(`✗ ${message}`);
  process.exit(1);
}

/** pnpm and npm are .cmd files on Windows, which only start through a shell. */
function spawnTool(cmd, args, options) {
  if (process.platform !== 'win32' || cmd === 'git') {
    return spawnSync(cmd, args, { cwd: ROOT, ...options });
  }
  const line = [cmd, ...args].map((arg) => (/[\s&()^]/.test(arg) ? `"${arg}"` : arg)).join(' ');
  return spawnSync(line, { cwd: ROOT, shell: true, ...options });
}

export function run(cmd, args) {
  const result = spawnTool(cmd, args, { stdio: 'inherit' });
  if (result.status !== 0) {
    throw new Error(`${cmd} ${args.join(' ')} failed${result.error ? `: ${result.error.message}` : ''}`);
  }
}

export function capture(cmd, args) {
  const result = spawnTool(cmd, args, { encoding: 'utf8' });
  return {
    ok: result.status === 0,
    stdout: (result.stdout ?? '').trim(),
    stderr: (result.stderr ?? '').trim(),
  };
}

export function git(...args) {
  const result = capture('git', args);
  if (!result.ok) throw new Error(`git ${args.join(' ')} failed:\n${result.stderr}`);
  return result.stdout;
}

export function readManifest(file) {
  return readFileSync(path.join(ROOT, file), 'utf8');
}

/** All packages share one version; anything else means a manual edit went wrong. */
export function readSharedVersion() {
  const versions = PACKAGES.map((pkg) => JSON.parse(readManifest(pkg.manifest)).version);
  if (new Set(versions).size !== 1) {
    throw new Error(
      `Package versions differ: ${PACKAGES.map((pkg, i) => `${pkg.name}@${versions[i]}`).join(', ')}`,
    );
  }
  return versions[0];
}

/** File name pnpm gives a packed package, e.g. `rizrmdhn-autoskel-web-0.1.2.tgz`. */
export function tarballName(name, version) {
  return `${name.replace('@', '').replace('/', '-')}-${version}.tgz`;
}

/** Packs with pnpm, which rewrites `workspace:*` to the real version. Returns the tarball path. */
export function packPackage(name, outDir) {
  mkdirSync(outDir, { recursive: true });
  run('pnpm', ['--filter', name, 'pack', '--pack-destination', outDir]);
  const tarball = path.join(outDir, tarballName(name, readSharedVersion()));
  if (!existsSync(tarball)) throw new Error(`pnpm did not create ${tarball}`);
  return tarball;
}
