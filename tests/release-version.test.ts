import { describe, expect, it } from 'vitest';
import {
  compareVersions,
  distTag,
  hasChangelogEntry,
  resolveNextVersion,
// @ts-expect-error -- plain JS build script without type declarations
} from '../scripts/version.mjs';

describe('resolveNextVersion', () => {
  it.each([
    ['0.0.0', 'minor', undefined, '0.1.0'],
    ['0.1.2', 'patch', undefined, '0.1.3'],
    ['0.1.2', 'major', undefined, '1.0.0'],
    ['0.1.2', 'minor', 'beta', '0.2.0-beta.1'],
    ['0.2.0-beta.9', 'beta', undefined, '0.2.0-beta.10'],
    ['0.2.0-beta.2', 'rc', undefined, '0.2.0-rc.1'],
    ['0.2.0-rc.1', 'stable', undefined, '0.2.0'],
    ['0.1.0', '0.1.0', undefined, '0.1.0'],
    ['0.1.0', '1.0.0-rc.1', undefined, '1.0.0-rc.1'],
  ])('%s + %s %s -> %s', (current, target, pre, expected) => {
    expect(resolveNextVersion(current, target, pre)).toBe(expected);
  });

  it.each([
    ['0.2.0', '0.1.0', undefined],
    ['0.2.0', '0.2.0-beta.1', undefined],
    ['0.2.0-beta.1', 'alpha', undefined],
    ['0.2.0-beta.1', 'minor', undefined],
    ['0.2.0', 'beta', undefined],
    ['0.2.0', 'stable', undefined],
    ['0.2.0', 'stable', 'beta'],
    ['0.2.0', 'v0.3.0', undefined],
    ['0.2.0', 'typo', undefined],
  ])('rejects %s + %s %s', (current, target, pre) => {
    expect(() => resolveNextVersion(current, target, pre)).toThrow();
  });
});

it('orders prereleases numerically and below the stable version', () => {
  const sorted = ['1.0.0', '1.0.0-rc.1', '1.0.0-beta.10', '1.0.0-beta.2', '0.9.0'].sort(compareVersions);
  expect(sorted).toEqual(['0.9.0', '1.0.0-beta.2', '1.0.0-beta.10', '1.0.0-rc.1', '1.0.0']);
});

it('keeps prereleases off the latest dist-tag', () => {
  expect(distTag('0.2.0')).toBe('latest');
  expect(distTag('0.2.0-beta.1')).toBe('beta');
});

describe('hasChangelogEntry', () => {
  const changelog = '## Unreleased\r\n\r\nSince 0.7.0\r\n\r\n## 0.6.0 [#v0-6-0]\r\n\r\n## 0.5.10\r\n';

  it('finds the heading of a stable version', () => {
    expect(hasChangelogEntry(changelog, '0.6.0')).toBe(true);
    expect(hasChangelogEntry(changelog, '0.5.10')).toBe(true);
  });

  it('ignores other text and versions that only start the same', () => {
    expect(hasChangelogEntry(changelog, '0.7.0')).toBe(false);
    expect(hasChangelogEntry(changelog, '0.5.1')).toBe(false);
  });

  it('does not require one for a prerelease', () => {
    expect(hasChangelogEntry(changelog, '0.7.0-beta.1')).toBe(true);
  });
});
