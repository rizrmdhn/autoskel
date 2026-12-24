import { SKELETON_CSS, STYLE_ATTR } from '@rizrmdhn/autoskel-web/styles';
import type { Metadata } from 'next';
import { Provider } from '@/components/provider';
import { appName, siteUrl } from '@/lib/shared';
import './global.css';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: `${appName}: skeletons that match your layout`, template: `%s | ${appName}` },
  description:
    'Loading skeletons for React, vanilla JS and React Native, drawn by measuring your real layout.',
};

export default function Layout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <style
          {...{ [STYLE_ATTR]: 'true' }}
          dangerouslySetInnerHTML={{ __html: SKELETON_CSS }}
        />
      </head>
      <body className="flex min-h-screen flex-col font-sans">
        <Provider>{children}</Provider>
      </body>
    </html>
  );
}
