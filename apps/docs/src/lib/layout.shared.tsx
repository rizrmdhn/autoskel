import type { BaseLayoutProps } from 'fumadocs-ui/layouts/shared';
import Link from 'next/link';
import webPackage from '../../../../packages/web/package.json';
import { appName, llmsUrl, playgroundUrl, repoUrl } from './shared';

/** Lucide's history icon. */
function HistoryIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
      <path d="M3 3v5h5" />
      <path d="M12 7v5l4 2" />
    </svg>
  );
}

/** Lucide's bot icon. */
function BotIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 8V4H8" />
      <rect width="16" height="12" x="4" y="8" rx="2" />
      <path d="M2 14h2" />
      <path d="M20 14h2" />
      <path d="M15 13v2" />
      <path d="M9 13v2" />
    </svg>
  );
}

export function baseOptions(): BaseLayoutProps {
  return {
    nav: {
      title: appName,
      children: (
        <Link
          href="/docs/changelog"
          aria-label={`Version ${webPackage.version}, see the changelog`}
          className="mx-2 inline-flex items-center self-center rounded-md border px-1.5 py-0.5 text-xs text-fd-muted-foreground transition-colors hover:bg-fd-accent hover:text-fd-accent-foreground"
        >
          v{webPackage.version}
        </Link>
      ),
    },
    githubUrl: repoUrl,
    links: [
      { text: 'Docs', url: '/docs', active: 'nested-url', on: 'nav' },
      { text: 'Playground', url: playgroundUrl, external: true },
      { text: 'Changelog', url: '/docs/changelog', icon: <HistoryIcon /> },
      { text: 'llms.txt', url: llmsUrl, icon: <BotIcon />, external: true },
    ],
  };
}
