import { memo, type ReactNode } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { createNativeAutoSkeleton } from './index.js';
import { mockRN, type Props } from '../test/mock-rn.js';

afterEach(cleanup);

it('does not render loaded rows again with the list around them', () => {
  const rendered = vi.fn();
  const View = ({ children }: Props) => {
    rendered();
    return <div>{children as ReactNode}</div>;
  };
  const { AutoSkeleton, Skel } = createNativeAutoSkeleton(mockRN({ View }));
  const Row = memo(function Row() {
    return <Skel.View>Name</Skel.View>;
  });
  // An inline function is a new one in every render.
  const ui = (loading: boolean) => (
    <AutoSkeleton loading={loading} renderShimmer={() => null}><Row /></AutoSkeleton>
  );
  const { rerender } = render(ui(false));
  expect(rendered).toHaveBeenCalledOnce();
  rerender(ui(false));
  expect(rendered).toHaveBeenCalledOnce();
});
