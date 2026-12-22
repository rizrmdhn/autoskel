import { useLayoutEffect, useRef } from 'react';
import type {
  SkeletonAnimation,
  SkeletonColorScheme,
  SkeletonRect,
} from '@rizrmdhn/autoskel-web/vanilla';
import { showLoading } from './vanilla-js';

interface VanillaJsDemoProps {
  loading: boolean;
  animation: SkeletonAnimation;
  colorScheme: SkeletonColorScheme;
  onScan: (rects: SkeletonRect[]) => void;
}

export function VanillaJsDemo({
  loading,
  animation,
  colorScheme,
  onScan,
}: VanillaJsDemoProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  // React only provides the empty element and the controls above it.
  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const showContent = showLoading(container, { animation, colorScheme, onScan });
    if (!loading) {
      showContent();
      return;
    }
    return showContent;
  }, [loading, animation, colorScheme, onScan]);

  return <div ref={containerRef} className="vc-scope" data-theme={colorScheme} />;
}
