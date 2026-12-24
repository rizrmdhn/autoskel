import type { BaseLayoutProps } from 'fumadocs-ui/layouts/shared';
import Link from 'next/link';
import webPackage from '../../../../packages/web/package.json';
import { appName, playgroundUrl, repoUrl } from './shared';

export function baseOptions(): BaseLayoutProps {
  return {
    nav: {
      title: appName,
      children: (
        <Link
          href="/docs/changelog"
          aria-label={`Version ${webPackage.version}, see the changelog`}
          className="me-2 inline-flex items-center self-center rounded-md border px-1.5 py-0.5 text-xs text-fd-muted-foreground transition-colors hover:bg-fd-accent hover:text-fd-accent-foreground"
        >
          v{webPackage.version}
        </Link>
      ),
    },
    githubUrl: repoUrl,
    links: [
      { text: 'Docs', url: '/docs', active: 'nested-url', on: 'nav' },
      { text: 'Playground', url: playgroundUrl, external: true },
    ],
  };
}
