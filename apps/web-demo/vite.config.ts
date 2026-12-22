import { defineConfig } from 'vite';
import babel from '@rolldown/plugin-babel';
import react, { reactCompilerPreset } from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { llmsText } from './llms.ts';
import { nativeDemo } from './native-demo.ts';
import { shadcnRegistry } from './registry.ts';

const dir = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig(({ command }) => ({
  base: process.env.VITE_BASE_PATH ?? (command === 'build' ? './' : '/'),
  plugins: [
    react(),
    babel({ presets: [reactCompilerPreset({ target: '19' })] }),
    tailwindcss(),
    shadcnRegistry(),
    nativeDemo(),
    llmsText(),
  ],
  resolve: {
    alias: [
      { find: /^@\//, replacement: `${path.resolve(dir, 'src')}/` },
      {
        find: '@rizrmdhn/autoskel-core/utils',
        replacement: path.resolve(dir, '../../packages/core/src/utils.ts'),
      },
      {
        find: '@rizrmdhn/autoskel-core',
        replacement: path.resolve(dir, '../../packages/core/src/index.ts'),
      },
      {
        find: '@rizrmdhn/autoskel-web/styles',
        replacement: path.resolve(dir, '../../packages/web/src/styles.ts'),
      },
      {
        find: '@rizrmdhn/autoskel-web/vanilla',
        replacement: path.resolve(dir, '../../packages/web/src/vanilla.ts'),
      },
      {
        find: '@rizrmdhn/autoskel-web',
        replacement: path.resolve(dir, '../../packages/web/src/index.ts'),
      },
    ],
  },
}));
