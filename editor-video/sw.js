/* Funciona sem internet: busca a versão nova na rede e usa a guardada se não houver conexão. */
const GUARDA = 'editor-video';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(GUARDA);
    try { const r = await fetch(e.request, { cache: 'no-cache' }); if (r.ok) c.put(e.request, r.clone()); return r; }
    catch { return await c.match(e.request, { ignoreSearch: true }) || Response.error(); }
  })());
});
