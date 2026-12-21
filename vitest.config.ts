import { defineConfig } from 'vitest/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      '@autoskel/core': path.resolve(rootDir, 'packages/core/src/index.ts'),
      '@autoskel/web': path.resolve(rootDir, 'packages/web/src/index.ts'),
      '@autoskel/native': path.resolve(rootDir, 'packages/native/src/index.ts'),
    },
  },
  test: {
    environment: 'happy-dom',
    globals: true,
    include: ['packages/**/*.test.{ts,tsx}', 'apps/**/*.test.{ts,tsx}', 'tests/**/*.test.{ts,tsx}'],
  },
});
