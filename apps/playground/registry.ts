import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = (file: string) => readFileSync(path.join(root, file), 'utf8').replaceAll('\r\n', '\n');

const ITEMS = [
  {
    name: 'auto-skeleton',
    title: 'Auto Skeleton',
    description: 'Skeletons that match your layout, drawn with your Skeleton component.',
    package: 'packages/web',
    dependencies: [],
    registryDependencies: ['skeleton'],
    source: 'apps/playground/src/components/ui/auto-skeleton.tsx',
  },
  {
    name: 'auto-skeleton-native',
    title: 'Auto Skeleton for React Native',
    description: 'For Uniwind projects that use React Native Reusables.',
    package: 'packages/native',
    dependencies: ['uniwind'],
    registryDependencies: ['https://reactnativereusables.com/r/uniwind/skeleton.json'],
    source: 'apps/native-demo/src/components/ui/auto-skeleton.tsx',
  },
];

function buildItem(item: (typeof ITEMS)[number]): string {
  const { name, version } = JSON.parse(read(`${item.package}/package.json`)) as {
    name: string;
    version: string;
  };
  return JSON.stringify(
    {
      $schema: 'https://ui.shadcn.com/schema/registry-item.json',
      name: item.name,
      type: 'registry:ui',
      title: item.title,
      description: item.description,
      dependencies: [`${name}@^${version}`, ...item.dependencies],
      registryDependencies: item.registryDependencies,
      files: [
        { path: 'components/ui/auto-skeleton.tsx', type: 'registry:ui', content: read(item.source) },
      ],
    },
    null,
    2,
  );
}

/** Serves the demos' own `auto-skeleton.tsx` files as shadcn registry items under `r/`. */
export function shadcnRegistry(): Plugin {
  return {
    name: 'shadcn-registry',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const item = ITEMS.find(({ name }) => req.url === `/r/${name}.json`);
        if (!item) return next();
        res.setHeader('Content-Type', 'application/json');
        res.end(buildItem(item));
      });
    },
    generateBundle() {
      for (const item of ITEMS) {
        this.emitFile({ type: 'asset', fileName: `r/${item.name}.json`, source: buildItem(item) });
      }
    },
  };
}
