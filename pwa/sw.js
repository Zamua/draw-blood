// The newest game when there is a connection, the last one you had when there is not.
const BOX = 'drawblood';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url); if (q.method !== 'GET' || u.origin !== location.origin || u.pathname.includes('/api/')) return; const key = u.origin + u.pathname;
  e.respondWith((async () => {
    const box = await caches.open(BOX), net = fetch(q, { cache: 'no-cache' }).then(r => { if (r.ok) box.put(key, r.clone()); return r; }); net.catch(() => { });
    const old = await box.match(key); if (!old) return net; const slow = new Promise(r => setTimeout(() => r(old), 6000)); return Promise.race([net.catch(() => old), slow]);
  })());
});
