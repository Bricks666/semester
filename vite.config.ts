import { readFile } from 'node:fs/promises';
import { defineConfig, type Plugin, type PreviewServer, type ViteDevServer } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';

const plannerFallback: Plugin = {
  name: 'planner-history-fallback',
  configureServer(server) {
    installFallback(server);
    server.middlewares.use(async (request, response, next) => {
      if (request.method !== 'GET' || !/^\/example\/?(?:\?|$)/.test(request.url || '')) return next();
      try {
        const { renderExampleDocument } = await server.ssrLoadModule('/scripts/prerender-entry.ts');
        const template = await readFile(new URL('./index.html', import.meta.url), 'utf8');
        const html = renderExampleDocument(template.replace('</head>', '<link rel="stylesheet" href="/src/style.css"></head>'));
        response.setHeader('Content-Type', 'text/html; charset=utf-8');
        response.end(html);
      } catch (error) {
        next(error);
      }
    });
  },
  configurePreviewServer: installFallback,
};

function installFallback(server: ViteDevServer | PreviewServer) {
  server.middlewares.use((request, _response, next) => {
    if (/^\/programs\/[^/?]+(?:\/[^/?]+)?\/?(?:\?|$)/.test(request.url || '' )) request.url = '/';
    next();
  });
}

export default defineConfig({
  plugins: [plannerFallback, svelte()],
  build: { cssCodeSplit: false },
});
