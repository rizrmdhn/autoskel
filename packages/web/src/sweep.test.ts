import { expect, it } from 'vitest';
import type { SkeletonRect } from '@rizrmdhn/autoskel-core/utils';
import { createSweeps } from './sweep.js';

const bone = (rect: Partial<SkeletonRect>): SkeletonRect => ({
  id: 'bone',
  role: 'block',
  x: 0,
  y: 0,
  width: 40,
  height: 20,
  borderRadius: 0,
  zIndex: 2,
  ...rect,
});

it('cuts one highlight out in the shape of all bones', () => {
  const sweeps = createSweeps([
    bone({ role: 'card' }),
    bone({ x: 10, y: 5, borderRadius: 4 }),
    bone({ borderRadius: '9999px', height: 40 }),
  ]);
  expect(sweeps).toEqual([
    {
      highlightColor: undefined,
      clipPath:
        'path("M14 5h32a4 4 0 0 1 4 4v12a4 4 0 0 1 -4 4h-32a4 4 0 0 1 -4 -4v-12a4 4 0 0 1 4 -4z' +
        'M20 0h0a20 20 0 0 1 20 20v0a20 20 0 0 1 -20 20h0a20 20 0 0 1 -20 -20v0a20 20 0 0 1 20 -20z")',
    },
  ]);
});

it('uses one more for the bones on a colored card', () => {
  const sweeps = createSweeps([bone({}), bone({ highlightColor: 'red' }), bone({}), bone({ highlightColor: 'red' })]);
  expect(sweeps.map(({ highlightColor }) => highlightColor)).toEqual([undefined, 'red']);
  expect(createSweeps([])).toEqual([]);
});
