import { Step, Steps } from 'fumadocs-ui/components/steps';
import defaultMdxComponents from 'fumadocs-ui/mdx';
import type { MDXComponents } from 'mdx/types';
import type { ReactNode } from 'react';
import { playgroundUrl } from '@/lib/shared';
import { Example } from './example';

interface PlaygroundLinkProps {
  /** Opens this tab. The ids are in `apps/playground/src/App.tsx`. */
  tab?: 'shadcn' | 'vanilla' | 'vanilla-js' | 'native';
  children: ReactNode;
}

function PlaygroundLink({ tab, children }: PlaygroundLinkProps) {
  return <a href={tab ? `${playgroundUrl}?tab=${tab}` : playgroundUrl}>{children}</a>;
}

export function getMDXComponents(components?: MDXComponents) {
  return {
    ...defaultMdxComponents,
    Example,
    PlaygroundLink,
    Step,
    Steps,
    ...components,
  } satisfies MDXComponents;
}

export const useMDXComponents = getMDXComponents;

declare global {
  type MDXProvidedComponents = ReturnType<typeof getMDXComponents>;
}
