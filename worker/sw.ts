const CACHE = 'semester-shell-v1';
const ASSETS: string[] = /* BUILD_ASSETS */ [];
const worker = globalThis as unknown as ServiceWorkerGlobalScope;
worker.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS)));
});
worker.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith('semester-shell-') && key !== CACHE) await caches.delete(key);
    }
    await worker.clients.claim();
  })());
});
worker.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== worker.location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    if (request.mode === 'navigate' && (url.pathname === '/' || url.pathname.startsWith('/programs/'))) {
      return (await cache.match('/index.html')) || fetch(request);
    }
    // Module scripts send an Origin header; same-origin build assets are identical either way.
    const cached = await cache.match(request, { ignoreVary: url.pathname.startsWith('/assets/') }) || (request.mode === 'navigate' && await cache.match(url.pathname.replace(/\/$/, '') + '/index.html'));
    if (cached) return cached;
    return fetch(request);
  })());
});
