import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { cpSync, createReadStream, mkdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

const root = import.meta.dirname;
const repo = resolve(root, '..');
const releases = () => JSON.parse(readFileSync(join(root, 'src/generated/manifest.json'), 'utf8')).releases;

// Publishes the repository's ZIPs at their original relative paths without committing copies.
function repoZips() {
  let outDir;
  return {
    name: 'repo-zips',
    configResolved(c) { outDir = resolve(c.root, c.build.outDir); },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = decodeURIComponent(req.url.split('?')[0]).slice(1);
        const hit = releases().find((r) => r.path === url);
        if (!hit) return next();
        const file = join(repo, hit.path);
        res.writeHead(200, { 'Content-Type': 'application/zip', 'Content-Length': statSync(file).size });
        createReadStream(file).pipe(res);
      });
    },
    closeBundle() {
      for (const r of releases()) {
        mkdirSync(dirname(join(outDir, r.path)), { recursive: true });
        cpSync(join(repo, r.path), join(outDir, r.path));
      }
    },
    // Social crawlers need absolute URLs; the deploy workflow supplies SITE_URL.
    transformIndexHtml(html) {
      const site = (process.env.SITE_URL || '').replace(/\/?$/, '/');
      return html.replaceAll('__SITE_URL__', process.env.SITE_URL ? site : './');
    },
  };
}

export default defineConfig({ base: './', plugins: [react(), repoZips()] });
