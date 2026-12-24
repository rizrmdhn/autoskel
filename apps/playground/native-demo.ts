import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';

const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../native-demo/dist');

const PLACEHOLDER =
  '<!doctype html><p style="font:14px sans-serif;padding:24px">Run <code>pnpm build:native-web</code> to see this demo.</p>';

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
};

/** Serves the web build of `apps/native-demo` under `native/`, for the React Native tab. */
export function nativeDemo(): Plugin {
  return {
    name: 'native-demo',
    configureServer(server) {
      server.middlewares.use('/native', (req, res, next) => {
        const url = decodeURIComponent((req.url ?? '/').split('?')[0] ?? '/');
        const file = path.join(dist, url === '/' ? 'index.html' : url);
        if (url === '/' && !existsSync(file)) {
          res.setHeader('Content-Type', 'text/html');
          res.end(PLACEHOLDER);
          return;
        }
        if (!file.startsWith(dist + path.sep) || !existsSync(file) || !statSync(file).isFile()) {
          return next();
        }
        res.setHeader('Content-Type', MIME_TYPES[path.extname(file)] ?? 'application/octet-stream');
        res.end(readFileSync(file));
      });
    },
    generateBundle() {
      if (!existsSync(dist)) {
        this.warn('apps/native-demo has no web build. Run pnpm build:native-web first.');
        this.emitFile({ type: 'asset', fileName: 'native/index.html', source: PLACEHOLDER });
        return;
      }
      for (const entry of readdirSync(dist, { recursive: true, withFileTypes: true })) {
        if (!entry.isFile()) continue;
        const file = path.join(entry.parentPath, entry.name);
        const fileName = `native/${path.relative(dist, file).replaceAll(path.sep, '/')}`;
        this.emitFile({ type: 'asset', fileName, source: readFileSync(file) });
      }
    },
  };
}
