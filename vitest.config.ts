import { defineConfig } from 'vitest/config';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sourceAliases } from './source-aliases.ts';

const rootDir = path.dirname(fileURLToPath(import.meta.url));

const { compile } = createRequire(path.resolve(rootDir, 'packages/web/package.json'))(
  'svelte/compiler',
) as typeof import('svelte/compiler');

export default defineConfig({
  plugins: [
    {
      name: 'svelte',
      transform: (code, id) =>
        id.endsWith('.svelte') ? compile(code, { filename: id, generate: 'client' }).js : undefined,
    },
  ],
  resolve: {
    // Otherwise Svelte resolves to its server build.
    conditions: ['browser'],
    alias: sourceAliases,
  },
  test: {
    environment: 'happy-dom',
    globals: true,
    server: { deps: { inline: ['svelte'] } },
    include: ['packages/**/*.test.{ts,tsx}', 'apps/**/*.test.{ts,tsx}', 'tests/**/*.test.{ts,tsx}'],
  },
});
