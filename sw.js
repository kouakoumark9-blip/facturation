/* Service worker Générateur de facture : réseau d'abord, copie locale en secours (usage hors ligne). */
const CACHE = 'nosfacture-v2';
// À l'installation : copie de tous les fichiers de l'application pour qu'elle démarre hors connexion dès la première fois
self.addEventListener('install', e => {
  e.waitUntil((async () => {
    try {
      const html = await (await fetch('index.html', { cache: 'reload' })).text();
      const urls = new Set(['./', 'index.html', 'manifest.webmanifest', 'img/logo-192.png', 'img/logo-512.png']);
      for (const m of html.matchAll(/(?:src|href)="((?:js|css|vendor|img)\/[^"]+)"/g)) urls.add(m[1]);
      const c = await caches.open(CACHE);
      await Promise.all([...urls].map(u => c.add(u).catch(() => { })));
    } catch (err) { }
    self.skipWaiting();
  })());
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin || u.pathname.includes('/api/')) return;
  e.respondWith(
    fetch(r).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(r, copy)); }
      return res;
    }).catch(() => caches.match(r).then(m => m || caches.match('index.html')))
  );
});
