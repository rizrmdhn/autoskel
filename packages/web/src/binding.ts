import { createSkeleton, type CreateSkeletonOptions, type Skeleton } from './vanilla.js';

export interface SkeletonBindingOptions extends CreateSkeletonOptions {
  /** Draw the skeleton in place of the content. */
  loading: boolean;
}

interface Binding {
  skeleton: Skeleton;
  /** Tells whether the options changed. Frameworks pass a new object on every update. */
  key: string;
  /** Read when they are needed, so a new value does not start another skeleton. */
  live: Pick<CreateSkeletonOptions, 'onScan' | 'loadedMessage'>;
}

const bindings = new WeakMap<HTMLElement, Binding>();

/** Starts, stops or updates the skeleton of an element. Call it after the content was updated. */
export function syncSkeleton(
  element: HTMLElement,
  { loading, onScan, loadedMessage, ...options }: SkeletonBindingOptions,
): void {
  let binding = bindings.get(element);
  if (!loading) {
    if (binding) Object.assign(binding.live, { onScan, loadedMessage });
    // Also removes the cloak attribute from the server.
    (binding?.skeleton ?? createSkeleton(element)).stop();
    return;
  }

  const key = JSON.stringify(options);
  if (binding?.key !== key) {
    const live: Binding['live'] = {};
    binding = {
      key,
      live,
      // Takes over from the skeleton with the old options.
      skeleton: createSkeleton(element, {
        ...options,
        onScan: (rects) => live.onScan?.(rects),
        get loadedMessage() {
          return live.loadedMessage;
        },
      }),
    };
    bindings.set(element, binding);
  }
  Object.assign(binding.live, { onScan, loadedMessage });
  binding.skeleton.start();
}

/** For an element that is no longer used. */
export function releaseSkeleton(element: HTMLElement): void {
  const binding = bindings.get(element);
  if (binding) binding.live.loadedMessage = undefined;
  binding?.skeleton.stop();
  bindings.delete(element);
}
