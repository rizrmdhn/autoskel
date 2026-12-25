import { createSkeleton, type CreateSkeletonOptions, type Skeleton } from './vanilla.js';

export interface SkeletonBindingOptions extends CreateSkeletonOptions {
  /** Draw the skeleton in place of the content. */
  loading: boolean;
}

interface Binding {
  skeleton: Skeleton;
  /** Tells whether the options changed. Frameworks pass a new object on every update. */
  key: string;
  onScan: CreateSkeletonOptions['onScan'];
}

const bindings = new WeakMap<HTMLElement, Binding>();

/** Starts, stops or updates the skeleton of an element. Call it after the content was updated. */
export function syncSkeleton(
  element: HTMLElement,
  { loading, onScan, ...options }: SkeletonBindingOptions,
): void {
  let binding = bindings.get(element);
  if (!loading) {
    if (binding) binding.onScan = onScan;
    // Also removes the cloak attribute from the server.
    (binding?.skeleton ?? createSkeleton(element)).stop();
    return;
  }

  const key = JSON.stringify(options);
  if (binding?.key !== key) {
    const created: Binding = {
      key,
      onScan,
      // Takes over from the skeleton with the old options.
      skeleton: createSkeleton(element, { ...options, onScan: (rects) => created.onScan?.(rects) }),
    };
    binding = created;
    bindings.set(element, created);
  }
  binding.onScan = onScan;
  binding.skeleton.start();
}

/** For an element that is no longer used. */
export function releaseSkeleton(element: HTMLElement): void {
  bindings.get(element)?.skeleton.stop();
  bindings.delete(element);
}
