import type { BaseLayoutProps } from 'fumadocs-ui/layouts/shared';
import { appName, playgroundUrl, repoUrl } from './shared';

export function baseOptions(): BaseLayoutProps {
  return {
    nav: { title: appName },
    githubUrl: repoUrl,
    links: [
      { text: 'Docs', url: '/docs', active: 'nested-url', on: 'nav' },
      { text: 'Playground', url: playgroundUrl, external: true },
    ],
  };
}
