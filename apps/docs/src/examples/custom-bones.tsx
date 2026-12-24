import { AutoSkeleton } from '@rizrmdhn/autoskel-web';
import type { ComponentProps } from 'react';

// Outside the component, so bones are not remounted on every render
function GradientBone(props: ComponentProps<'div'>) {
  return (
    <div
      className="bg-linear-to-r from-violet-500/50 to-fuchsia-500/50 motion-safe:animate-pulse"
      {...props}
    />
  );
}

export default function Article({ loading }: { loading: boolean }) {
  return (
    <AutoSkeleton loading={loading} boneComponent={GradientBone}>
      <article className="flex items-start gap-4">
        <div className="grid size-14 shrink-0 place-items-center rounded-xl bg-primary text-xl text-primary-foreground">
          A
        </div>
        <div>
          <h3 className="text-lg font-semibold">Designing better loading states</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            A skeleton that matches the layout keeps the page still, so nothing jumps when the data
            arrives.
          </p>
          <button
            type="button"
            className="mt-3 rounded-md bg-primary px-3 py-1.5 text-sm text-primary-foreground"
          >
            Read article
          </button>
        </div>
      </article>
    </AutoSkeleton>
  );
}
