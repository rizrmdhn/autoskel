/** Pure semver helpers for scripts/release.mjs and scripts/publish.mjs. */

export const BUMPS = ['major', 'minor', 'patch'];
export const PRE_IDS = ['alpha', 'beta', 'rc'];

const VERSION_RE = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-(alpha|beta|rc)\.([1-9]\d*))?$/;

/** @returns {{ base: number[], pre: null | { id: string, num: number } }} */
export function parseVersion(version) {
  const match = VERSION_RE.exec(version);
  if (!match) {
    throw new Error(`Invalid version '${version}' (expected x.y.z or x.y.z-alpha|beta|rc.N)`);
  }
  return {
    base: [Number(match[1]), Number(match[2]), Number(match[3])],
    pre: match[4] ? { id: match[4], num: Number(match[5]) } : null,
  };
}

export function formatVersion({ base, pre }) {
  return pre ? `${base.join('.')}-${pre.id}.${pre.num}` : base.join('.');
}

/** Semver precedence: 1.0.0-beta.2 < 1.0.0-beta.10 < 1.0.0-rc.1 < 1.0.0 */
export function compareVersions(a, b) {
  const left = parseVersion(a);
  const right = parseVersion(b);
  for (let i = 0; i < 3; i += 1) {
    if (left.base[i] !== right.base[i]) return left.base[i] - right.base[i];
  }
  if (!left.pre || !right.pre) return Number(!left.pre) - Number(!right.pre);
  return (
    PRE_IDS.indexOf(left.pre.id) - PRE_IDS.indexOf(right.pre.id) || left.pre.num - right.pre.num
  );
}

/** Resolves `minor`, `minor beta`, `beta`, `stable`, or an explicit version. */
export function resolveNextVersion(current, target, preId) {
  const { base, pre } = parseVersion(current);
  if (preId !== undefined && !(BUMPS.includes(target) && PRE_IDS.includes(preId))) {
    throw new Error(`'${target} ${preId}' is not a valid target`);
  }

  let next;
  if (BUMPS.includes(target)) {
    if (pre) {
      throw new Error(
        `${current} is a prerelease. Continue it with alpha|beta|rc, or finish it with 'stable'.`,
      );
    }
    const [major, minor, patch] = base;
    const bumped = {
      major: [major + 1, 0, 0],
      minor: [major, minor + 1, 0],
      patch: [major, minor, patch + 1],
    }[target];
    next = formatVersion({ base: bumped, pre: preId ? { id: preId, num: 1 } : null });
  } else if (PRE_IDS.includes(target)) {
    if (!pre) {
      throw new Error(`${current} is stable. Pick the bump first, e.g. 'minor ${target}'.`);
    }
    const num = pre.id === target ? pre.num + 1 : 1;
    next = formatVersion({ base, pre: { id: target, num } });
  } else if (target === 'stable') {
    if (!pre) throw new Error(`${current} is already stable.`);
    next = formatVersion({ base, pre: null });
  } else {
    next = formatVersion(parseVersion(target));
  }

  if (compareVersions(next, current) < 0) {
    throw new Error(`Refusing to go back from ${current} to ${next}`);
  }
  return next;
}

/** Whether the changelog has a `## x.y.z` heading for this version. Prereleases do not need one. */
export function hasChangelogEntry(changelog, version) {
  if (parseVersion(version).pre) return true;
  return changelog.split(/\r?\n/).some((line) => {
    const [marker, title] = line.split(/\s+/);
    return marker === '##' && title === version;
  });
}

/** Prereleases must not become npm's default install, so they get their own dist-tag. */
export function distTag(version) {
  return parseVersion(version).pre?.id ?? 'latest';
}
