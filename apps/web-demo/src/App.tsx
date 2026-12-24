import { lazy, Suspense, useState } from 'react';
import { CodeIcon, EyeIcon } from 'lucide-react';
import type { SkeletonAnimation, SkeletonRect } from '@rizrmdhn/autoskel-web';
import { cn } from '@/lib/utils';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTab } from '@/hooks/use-tab';
import { getWidthLabel, type PreviewWidth } from './controls/preview-width';
import { PreviewControls } from './controls/PreviewControls';
import { ScanInspector } from './controls/ScanInspector';
import { NativeDemo } from './demos/NativeDemo';
import { ShadcnDemo } from './demos/ShadcnDemo';
import { TailwindDemo } from './demos/TailwindDemo';
import { VanillaCssDemo } from './demos/VanillaCssDemo';
import { VanillaJsDemo } from './demos/VanillaJsDemo';
import { SiteHeader } from './SiteHeader';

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

// Loaded when opened, because the syntax highlighter is large.
const CodeView = lazy(() => import('./code/CodeView'));

export function App() {
  const [loading, setLoading] = useState(true);
  const [animation, setAnimation] = useState<SkeletonAnimation>('shimmer');
  const [colorScheme, setColorScheme] = useColorScheme();
  const [tab, setTab] = useTab(TAB_IDS);
  const [view, setView] = useState<View>('preview');
  const [width, setWidth] = useState<PreviewWidth>('full');
  const [rects, setRects] = useState<SkeletonRect[]>([]);

  // The native demo has its own controls inside its frame.
  const hasControls = view === 'preview' && tab !== 'native';
  const isResized = hasControls && width !== 'full';
  const demoProps = { loading, animation, colorScheme, onScan: setRects };

  return (
    <div className="min-h-screen overflow-x-hidden">
      <SiteHeader colorScheme={colorScheme} onColorSchemeChange={setColorScheme} />
      <Tabs
        value={tab}
        onValueChange={(next) => setTab(next as DemoTab)}
        className="mx-auto max-w-6xl gap-4 px-3 py-5 sm:px-6"
      >
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Playground</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Change the width and animation to see the skeleton follow the layout.
          </p>
        </div>

        <TabsList className="max-w-full flex-wrap justify-start group-data-horizontal/tabs:h-auto">
          {TAB_IDS.map((id) => (
            <TabsTrigger key={id} value={id} className="flex-none px-3 py-1">
              {TAB_LABELS[id]}
            </TabsTrigger>
          ))}
        </TabsList>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-2">
          <ToggleGroup
            type="single"
            variant="outline"
            size="sm"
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
              {tab === 'native' && <NativeDemo colorScheme={colorScheme} />}
            </>
          )}
        </TabsContent>

        {hasControls && loading && <ScanInspector rects={rects} />}
      </Tabs>
    </div>
  );
}
