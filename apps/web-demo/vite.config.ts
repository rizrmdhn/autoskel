import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig(({ command }) => ({
  base: process.env.VITE_BASE_PATH ?? (command === 'build' ? './' : '/'),
  plugins: [
    react({
      babel: {
        plugins: [['babel-plugin-react-compiler', { target: '19' }]],
      },
    }),
    tailwindcss(),
  ],
  resolve: {
    alias: [
      {
        find: '@rizrmdhn/autoskel-core',
        replacement: path.resolve(dir, '../../packages/core/src/index.ts'),
      },
      {
        find: '@rizrmdhn/autoskel-web/styles',
        replacement: path.resolve(dir, '../../packages/web/src/styles.ts'),
      },
      {
        find: '@rizrmdhn/autoskel-web',
        replacement: path.resolve(dir, '../../packages/web/src/index.ts'),
      },
    ],
  },
}));
