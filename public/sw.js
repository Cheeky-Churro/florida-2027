// Service worker minimale: rende l'app consultabile offline dopo la prima apertura.
// Mette in cache solo i file dell'app (stessa origine), non le mappe né il routing.
const CACHE = 'florida2027-v2';
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['./', './index.html'])).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  // Rete prima, cache come riserva: così gli aggiornamenti arrivano appena c'è connessione.
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        // Salva solo risposte valide dell'app: un rinvio al login di Cloudflare Access non deve finire in cache.
        if (res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy));
        }
        return res;
      })
      .catch(() => caches.match(e.request).then((r) => r || caches.match('./index.html'))),
  );
});
