const CACHE = 'semester-shell-v1';
const ASSETS: string[] = /* BUILD_ASSETS */ [];
const worker = globalThis as unknown as ServiceWorkerGlobalScope;
const base = new URL(worker.registration.scope);
const scopedPath = (path: string) => new URL(path.replace(/^\//, ''), base).href;
const shell = scopedPath('index.html');
const scopedCache = base.pathname === '/' ? CACHE : `semester:${base.pathname}:${CACHE}`;
worker.addEventListener('install', event => {
  event.waitUntil(caches.open(scopedCache).then(cache => cache.addAll(ASSETS.map(scopedPath))));
});
worker.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      const prefix = base.pathname === '/' ? 'semester-shell-' : `semester:${base.pathname}:semester-shell-`;
      if (key.startsWith(prefix) && key !== scopedCache) await caches.delete(key);
    }
    await worker.clients.claim();
  })());
});
worker.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== base.origin || !url.pathname.startsWith(base.pathname)) return;
  event.respondWith((async () => {
    const cache = await caches.open(scopedCache);
    const path = url.pathname.slice(base.pathname.length);
    if (request.mode === 'navigate' && (path === '' || path.startsWith('programs/'))) {
      return (await cache.match(shell)) || fetch(request);
    }
    // Module scripts send an Origin header; same-origin build assets are identical either way.
    const cached = await cache.match(request, { ignoreVary: path.startsWith('assets/') }) || (request.mode === 'navigate' && await cache.match(url.pathname.replace(/\/$/, '') + '/index.html'));
    if (cached) return cached;
    return fetch(request);
  })());
});
