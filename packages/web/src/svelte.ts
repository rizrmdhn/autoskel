import type { Attachment } from 'svelte/attachments';
import { releaseSkeleton, syncSkeleton, type SkeletonBindingOptions } from './binding.js';

export { SHADCN_THEME } from './vanilla.js';
export type { SkeletonRect, SkeletonTheme } from './vanilla.js';
/** `loading` and the options of `createSkeleton`. */
export type SkeletonOptions = SkeletonBindingOptions;

/** The attachment that ran last on each element. */
const latest = new WeakMap<HTMLElement, object>();

/**
 * ```svelte
 * <script>
 *   import { skeleton } from '@rizrmdhn/autoskel-web/svelte';
 * </script>
 *
 * <div {@attach skeleton({ loading: isPending })}>
 *   <ProfileCard user={user ?? sampleUser} />
 * </div>
 * ```
 */
export function skeleton(options: SkeletonOptions): Attachment<HTMLElement> {
  return (element) => {
    const run = {};
    latest.set(element, run);
    syncSkeleton(element, options);
    return () => {
      // Svelte runs this before every update too. Then another attachment follows at once.
      queueMicrotask(() => {
        if (latest.get(element) === run) releaseSkeleton(element);
      });
    };
  };
}
