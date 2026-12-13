import { readFile } from 'node:fs/promises';
import { defineConfig, type Plugin, type PreviewServer, type ViteDevServer } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { withPageMetadata } from './scripts/page-metadata.ts';

const plannerFallback: Plugin = {
  name: 'planner-history-fallback',
  transformIndexHtml(html, context) {
    if (context.server) return withPageMetadata(html, 'workspace');
  },
  configureServer(server) {
    installFallback(server);
    server.middlewares.use(async (request, response, next) => {
      const path = relativeRequestPath(request.url, server.config.base);
      if (request.method !== 'GET' || !/^example\/?(?:\?|$)/.test(path)) return next();
      try {
        const { renderExampleDocument } = await server.ssrLoadModule('/scripts/prerender-entry.ts');
        const template = await readFile(new URL('./index.html', import.meta.url), 'utf8');
        const html = renderExampleDocument(template.replaceAll('%BASE_URL%', server.config.base)
          .replace('</head>', `<link rel="stylesheet" href="${server.config.base}src/style.css"></head>`));
        response.setHeader('Content-Type', 'text/html; charset=utf-8');
        response.end(html);
      } catch (error) {
        next(error);
      }
    });
  },
  configurePreviewServer: installFallback,
};

function relativeRequestPath(url: string | undefined, base: string) {
  return url?.startsWith(base) ? url.slice(base.length) : '';
}

function installFallback(server: ViteDevServer | PreviewServer) {
  server.middlewares.use((request, _response, next) => {
    const path = relativeRequestPath(request.url, server.config.base);
    if (/^programs\/[^/?]+(?:\/[^/?]+)?\/?(?:\?|$)/.test(path)) request.url = server.config.base;
    next();
  });
}

export default defineConfig({
  base: process.env.SEMESTER_BASE_PATH ?? '/',
  plugins: [plannerFallback, svelte()],
  build: { cssCodeSplit: false },
});
