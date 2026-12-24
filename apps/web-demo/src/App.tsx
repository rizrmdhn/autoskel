import { lazy, Suspense, useEffect, useState } from 'react';
import { CodeIcon, EyeIcon } from 'lucide-react';
import type { SkeletonAnimation, SkeletonColorScheme, SkeletonRect } from '@rizrmdhn/autoskel-web';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { useTab } from '@/hooks/use-tab';
import { getWidthLabel, type PreviewWidth } from './controls/preview-width';
import { PreviewControls } from './controls/PreviewControls';
import { ScanInspector } from './controls/ScanInspector';
import { NativeDemo } from './demos/NativeDemo';
import { ShadcnDemo } from './demos/ShadcnDemo';
import { TailwindDemo } from './demos/TailwindDemo';
import { VanillaCssDemo } from './demos/VanillaCssDemo';
import { VanillaJsDemo } from './demos/VanillaJsDemo';

// The docs link to these ids with `?tab=`.
const TAB_IDS = ['tailwind', 'shadcn', 'vanilla', 'vanilla-js', 'native'] as const;

type DemoTab = (typeof TAB_IDS)[number];
type View = 'preview' | 'code';

const TAB_LABELS: Record<DemoTab, string> = {
  tailwind: 'Tailwind CSS',
  shadcn: 'shadcn/ui',
  vanilla: 'Vanilla CSS',
  'vanilla-js': 'Vanilla JS',
  native: 'React Native + Uniwind',
};

// The docs are deployed one level above this app, and have their own dev server.
const DOCS_URL = import.meta.env.DEV ? 'http://localhost:3000/' : '../';

// Loaded when opened, because the syntax highlighter is large.
const CodeView = lazy(() => import('./code/CodeView'));

export function App() {
  const [loading, setLoading] = useState(true);
  const [animation, setAnimation] = useState<SkeletonAnimation>('shimmer');
  const [colorScheme, setColorScheme] = useState<SkeletonColorScheme>('light');
  const [tab, setTab] = useTab(TAB_IDS);
  const [view, setView] = useState<View>('preview');
  const [width, setWidth] = useState<PreviewWidth>('full');
  const [rects, setRects] = useState<SkeletonRect[]>([]);

  const dark = colorScheme === 'dark';

  // The `dark` class goes on <html> so shadcn popovers, which render in a portal, get it too.
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
  }, [dark]);

  // The native demo has its own controls inside its frame.
  const hasControls = view === 'preview' && tab !== 'native';
  const isResized = hasControls && width !== 'full';
  const demoProps = { loading, animation, colorScheme, onScan: setRects };

  return (
    <div className="min-h-screen overflow-x-hidden">
      <Tabs
        value={tab}
        onValueChange={(next) => setTab(next as DemoTab)}
        className="mx-auto max-w-6xl gap-5 px-3 py-5 sm:px-6 sm:py-8"
      >
        <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div className="min-w-0">
            <Badge variant="secondary">@rizrmdhn/autoskel • Hybrid Layout-Preserving</Badge>
            <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
              Auto Skeleton Playground
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Reads layout and responsive breakpoints directly from the Browser DOM / Yoga + Uniwind.
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <Button variant="outline" asChild>
              <a href={DOCS_URL}>Docs</a>
            </Button>
            <Button
              variant="outline"
              onClick={() => setColorScheme((s) => (s === 'light' ? 'dark' : 'light'))}
            >
              {dark ? 'Light Theme' : 'Dark Theme'}
            </Button>
          </div>
        </header>

        <TabsList className="max-w-full flex-wrap justify-start group-data-horizontal/tabs:h-auto">
          {TAB_IDS.map((id) => (
            <TabsTrigger key={id} value={id} className="flex-none px-3 py-1">
              {TAB_LABELS[id]}
            </TabsTrigger>
          ))}
        </TabsList>

        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <ToggleGroup
            type="single"
            variant="outline"
            spacing={0}
            aria-label="View"
            value={view}
            onValueChange={(next) => next && setView(next as View)}
          >
            <ToggleGroupItem value="preview">
              <EyeIcon />
              Preview
            </ToggleGroupItem>
            <ToggleGroupItem value="code">
              <CodeIcon />
              Code
            </ToggleGroupItem>
          </ToggleGroup>

          {hasControls && (
            <PreviewControls
              loading={loading}
              onLoadingChange={setLoading}
              animation={animation}
              onAnimationChange={setAnimation}
              width={width}
              onWidthChange={setWidth}
            />
          )}
        </div>

        {hasControls && <ScanInspector rects={rects} />}

        {/* A container query root, so the width controls trigger the real mobile and tablet layouts. */}
        <TabsContent
          value={tab}
          className={cn(
            '@container mx-auto w-full',
            isResized && 'rounded-2xl border border-dashed p-3 sm:p-4',
          )}
          style={isResized ? { maxWidth: `${width}px` } : undefined}
        >
          {isResized && (
            <div className="mb-3 flex items-center justify-between text-xs font-medium text-muted-foreground">
              <span>Container Preview</span>
              <span className="tabular-nums">{getWidthLabel(width)}</span>
            </div>
          )}

          {view === 'code' ? (
            <Suspense>
              <CodeView tab={tab} />
            </Suspense>
          ) : (
            <>
              {tab === 'tailwind' && <TailwindDemo {...demoProps} />}
              {tab === 'shadcn' && (
                <ShadcnDemo loading={loading} animation={animation} onScan={setRects} />
              )}
              {tab === 'vanilla' && <VanillaCssDemo {...demoProps} />}
              {tab === 'vanilla-js' && <VanillaJsDemo {...demoProps} />}
              {tab === 'native' && <NativeDemo />}
            </>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
