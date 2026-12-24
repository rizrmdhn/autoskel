import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';

const FILE = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../skills/autoskel/SKILL.md',
);

/** The skill without its frontmatter, which only skill installers read. */
const buildText = () =>
  readFileSync(FILE, 'utf8').replaceAll('\r\n', '\n').replace(/^---\n.*?\n---\n+/s, '');

/** Serves the AI agent skill as `llms.txt`, so there is one text to maintain. */
export function llmsText(): Plugin {
  return {
    name: 'llms-text',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url !== '/llms.txt') return next();
        res.setHeader('Content-Type', 'text/plain; charset=utf-8');
        res.end(buildText());
      });
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'llms.txt', source: buildText() });
    },
  };
}
