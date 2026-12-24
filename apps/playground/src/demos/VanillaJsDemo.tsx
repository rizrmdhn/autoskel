import { useLayoutEffect, useRef } from 'react';
import type { DemoProps } from './types';
import { showLoading } from './vanilla-js';

export function VanillaJsDemo({ loading, animation, colorScheme, onScan }: DemoProps) {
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
