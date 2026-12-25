import type { ObjectDirective } from 'vue';
import { releaseSkeleton, syncSkeleton, type SkeletonBindingOptions } from './binding.js';

export { SHADCN_THEME } from './vanilla.js';
export type { SkeletonRect, SkeletonTheme } from './vanilla.js';
/** `true` or `false`, or an object with `loading` and the options of `createSkeleton`. */
export type SkeletonDirectiveValue = boolean | SkeletonBindingOptions;

const toOptions = (value: SkeletonDirectiveValue): SkeletonBindingOptions =>
  typeof value === 'object' && value ? value : { loading: Boolean(value) };

/**
 * ```vue
 * <script setup>
 * import { vSkeleton } from '@rizrmdhn/autoskel-web/vue';
 * </script>
 *
 * <template>
 *   <div v-skeleton="{ loading: isPending }">
 *     <ProfileCard :user="user ?? sampleUser" />
 *   </div>
 * </template>
 * ```
 */
export const vSkeleton: ObjectDirective<HTMLElement, SkeletonDirectiveValue> = {
  mounted: (element, { value }) => syncSkeleton(element, toOptions(value)),
  updated: (element, { value }) => syncSkeleton(element, toOptions(value)),
  unmounted: releaseSkeleton,
  // Lets a CSS rule hide the sample content until the page is hydrated.
  getSSRProps: ({ value }) => (toOptions(value).loading ? { 'data-autoskel-cloak': '' } : {}),
};
