const C = 'sentinel3d-v10';
self.addEventListener('install', e => { self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k)))).then(() => clients.claim())
));
// Pages de l'application : réseau d'abord (toujours à jour), cache en secours hors ligne.
// Bibliothèque externe (three.js) : cache d'abord. L'API n'est jamais mise en cache.
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.pathname.startsWith('/api/')) return;
  const put = n => { if (n.ok || n.type === 'opaque') { const k = n.clone(); caches.open(C).then(c => c.put(r, k)); } return n; };
  if (u.origin === location.origin) {
    e.respondWith(fetch(r).then(put).catch(() => caches.match(r).then(x => x || caches.match('/index.html'))));
  } else {
    e.respondWith(caches.match(r).then(x => x || fetch(r).then(put)));
  }
});
