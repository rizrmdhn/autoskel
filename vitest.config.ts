import { defineConfig } from 'vitest/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  resolve: {
    alias: [
      {
        find: '@rizrmdhn/autoskel-core/utils',
        replacement: path.resolve(rootDir, 'packages/core/src/utils.ts'),
      },
      {
        find: '@rizrmdhn/autoskel-core',
        replacement: path.resolve(rootDir, 'packages/core/src/index.ts'),
      },
      {
        find: '@rizrmdhn/autoskel-web/styles',
        replacement: path.resolve(rootDir, 'packages/web/src/styles.ts'),
      },
      {
        find: '@rizrmdhn/autoskel-web/vanilla',
        replacement: path.resolve(rootDir, 'packages/web/src/vanilla.ts'),
      },
      {
        find: '@rizrmdhn/autoskel-web',
        replacement: path.resolve(rootDir, 'packages/web/src/index.ts'),
      },
      {
        find: '@rizrmdhn/autoskel-native/react-native',
        replacement: path.resolve(rootDir, 'packages/native/src/react-native.ts'),
      },
      {
        find: '@rizrmdhn/autoskel-native',
        replacement: path.resolve(rootDir, 'packages/native/src/index.ts'),
      },
    ],
  },
  test: {
    environment: 'happy-dom',
    globals: true,
    include: ['packages/**/*.test.{ts,tsx}', 'apps/**/*.test.{ts,tsx}', 'tests/**/*.test.{ts,tsx}'],
  },
});
