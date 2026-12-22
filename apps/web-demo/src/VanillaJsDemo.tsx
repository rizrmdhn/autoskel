import { useLayoutEffect, useRef } from 'react';
import { FileCodeIcon } from 'lucide-react';
import type {
  SkeletonAnimation,
  SkeletonColorScheme,
  SkeletonRect,
} from '@rizrmdhn/autoskel-web/vanilla';
import {
  CodeBlock,
  CodeBlockActions,
  CodeBlockContent,
  CodeBlockCopyButton,
  CodeBlockHeader,
  CodeBlockLine,
  CodeBlockTitle,
} from '@/components/ui/code-block';
import { useHighlightedCode } from '@/hooks/use-highlighted-code';
import { showLoading } from './vanilla-js';

const CODE_EXAMPLE = `import { createSkeleton } from '@rizrmdhn/autoskel-web/vanilla';

const profile = document.querySelector('#profile');
const skeleton = createSkeleton(profile);

skeleton.start(); // Draws over the sample content already in #profile

const response = await fetch('/api/profile');
renderProfile(profile, await response.json());

skeleton.stop();`;

interface VanillaJsDemoProps {
  loading: boolean;
  animation: SkeletonAnimation;
  colorScheme: SkeletonColorScheme;
  onScan: (rects: SkeletonRect[]) => void;
}

export default function VanillaJsDemo({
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

  return (
    <div className="space-y-6">
      <div ref={containerRef} className="vc-scope" data-theme={colorScheme} />
      <VanillaJsCode />
    </div>
  );
}

function VanillaJsCode() {
  const lines = useHighlightedCode(CODE_EXAMPLE, 'tsx');

  return (
    <CodeBlock>
      <CodeBlockHeader>
        <CodeBlockTitle>
          <FileCodeIcon />
          profile.js
        </CodeBlockTitle>
        <CodeBlockActions>
          <CodeBlockCopyButton value={CODE_EXAMPLE} />
        </CodeBlockActions>
      </CodeBlockHeader>
      <CodeBlockContent lineNumbers>
        {lines.map((line, index) => (
          <CodeBlockLine key={index}>{line}</CodeBlockLine>
        ))}
      </CodeBlockContent>
    </CodeBlock>
  );
}
