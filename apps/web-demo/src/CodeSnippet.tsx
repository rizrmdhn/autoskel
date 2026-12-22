import type { ReactNode } from 'react';
import { FileCodeIcon, TerminalIcon } from 'lucide-react';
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

export interface CodeSnippetProps {
  title: string;
  code: string;
  /** Draws a terminal command instead of a file. */
  isCommand?: boolean;
  /** Shown next to the copy button. */
  actions?: ReactNode;
}

export function CodeSnippet({ title, code, isCommand = false, actions }: CodeSnippetProps) {
  const lines = useHighlightedCode(code, isCommand ? 'text' : 'tsx');

  return (
    <CodeBlock>
      <CodeBlockHeader>
        <CodeBlockTitle>
          {isCommand ? <TerminalIcon /> : <FileCodeIcon />}
          {title}
        </CodeBlockTitle>
        <CodeBlockActions>
          {actions}
          <CodeBlockCopyButton value={code} />
        </CodeBlockActions>
      </CodeBlockHeader>
      <CodeBlockContent lineNumbers={!isCommand}>
        {lines.map((line, index) => (
          <CodeBlockLine key={index}>{line}</CodeBlockLine>
        ))}
      </CodeBlockContent>
    </CodeBlock>
  );
}
