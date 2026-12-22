import { useState } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { CodeSnippet } from './CodeSnippet';
import {
  FRAMEWORKS,
  INSTALL,
  KEEP,
  NATIVE,
  PACKAGE_MANAGERS,
  PRODUCT_CARD,
  SHADCN,
  VANILLA_JS,
  type PackageManager,
  type Snippet,
} from './usage-snippets';

const GUIDES: Record<string, { note: string; snippets: Snippet[] }> = {
  shadcn: {
    note: 'The command adds a component that already uses your color tokens and your own Skeleton.',
    snippets: SHADCN,
  },
  'vanilla-js': {
    note: 'React is not needed. The element only has to contain some sample content to measure.',
    snippets: VANILLA_JS,
  },
  native: {
    note: 'Use Skel.* inside your components. Uniwind classes and StyleSheet both work, without a Babel plugin.',
    snippets: NATIVE,
  },
};

/** The code behind each demo tab. Loaded on demand, because the syntax highlighter is large. */
export default function CodeView({ tab }: { tab: string }) {
  // Kept here, so the choice stays when switching tabs.
  const [manager, setManager] = useState<PackageManager>('pnpm');
  const guide = GUIDES[tab];

  const renderSnippets = (note: string, snippets: Snippet[]) => (
    <div className="min-w-0 space-y-4">
      <p className="text-sm text-muted-foreground">{note}</p>
      {snippets.map((snippet) =>
        'run' in snippet ? (
          <CodeSnippet
            key={snippet.args}
            title="Terminal"
            code={`${PACKAGE_MANAGERS[manager][snippet.run]} ${snippet.args}`}
            isCommand
            actions={<ManagerPicker value={manager} onChange={setManager} />}
          />
        ) : (
          <CodeSnippet key={snippet.title} {...snippet} />
        ),
      )}
    </div>
  );

  if (guide) return renderSnippets(guide.note, guide.snippets);

  return (
    <Tabs defaultValue="react" className="min-w-0 gap-4">
      <TabsList
        aria-label="Framework"
        variant="line"
        className="max-w-full flex-wrap justify-start group-data-horizontal/tabs:h-auto"
      >
        {FRAMEWORKS.map(({ id, label }) => (
          <TabsTrigger key={id} value={id} className="flex-none px-3 py-1">
            {label}
          </TabsTrigger>
        ))}
      </TabsList>
      {FRAMEWORKS.map(({ id, note, files }) => (
        <TabsContent key={id} value={id}>
          {renderSnippets(note, [INSTALL, ...files, PRODUCT_CARD, KEEP])}
        </TabsContent>
      ))}
    </Tabs>
  );
}

interface ManagerPickerProps {
  value: PackageManager;
  onChange: (manager: PackageManager) => void;
}

function ManagerPicker({ value, onChange }: ManagerPickerProps) {
  return (
    <ToggleGroup
      type="single"
      size="sm"
      spacing={0}
      aria-label="Package manager"
      value={value}
      onValueChange={(next) => next && onChange(next as PackageManager)}
    >
      {Object.keys(PACKAGE_MANAGERS).map((name) => (
        <ToggleGroupItem key={name} value={name}>
          {name}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
