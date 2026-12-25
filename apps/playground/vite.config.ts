import { defineConfig } from 'vite';
import babel from '@rolldown/plugin-babel';
import react, { reactCompilerPreset } from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sourceAliases } from '../../source-aliases.ts';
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
      ...sourceAliases,
    ],
  },
}));
