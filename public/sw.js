const CACHE_NAME = 'libreria-2ald-v21';
// Tetto per gli asset hashati (/assets/*): oltre, via i piu' vecchi,
// cosi' i deploy successivi non accumulano chunk morti all'infinito.
const MAX_ASSET_ENTRIES = 80;
const PRECACHE_URLS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png'
  // icon-512 fuori dal precache: serve solo all'installazione, il
  // browser la scarica dal manifest quando serve.
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim()).then(dropPushSubscription)
  );
});

// Le notifiche push non esistono piu': chi le aveva attivate con una
// versione precedente viene disiscritto qui, senza dover fare nulla.
async function dropPushSubscription() {
  try {
    const subscription = await self.registration.pushManager?.getSubscription();
    await subscription?.unsubscribe();
  } catch {
    // push non supportate o gia' revocate
  }
}

async function trimAssetCache(cache) {
  const keys = await cache.keys();
  const assets = keys.filter((req) => new URL(req.url).pathname.includes('/assets/'));
  // cache.keys() e' in ordine di inserimento: i primi sono i piu' vecchi.
  const excess = assets.length - MAX_ASSET_ENTRIES;
  if (excess > 0) {
    await Promise.all(assets.slice(0, excess).map((req) => cache.delete(req)));
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate' || request.headers.get('accept')?.includes('text/html')) {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res.ok) {
            // Una sola shell in cache: ?tab= e ?book= servono lo stesso
            // index.html, copiarlo per ogni URL la farebbe solo crescere.
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('./index.html', copy));
          }
          return res;
        })
        .catch(async () => (await caches.match('./index.html')) || caches.match('./'))
    );
    return;
  }

  // Asset hashati Vite (/assets/*): immutabili per nome, cache-first
  // puro (niente revalidazione a ogni visita) con tetto sulle entry.
  if (url.pathname.includes('/assets/')) {
    event.respondWith(
      caches.match(request).then(async (cached) => {
        if (cached) return cached;
        const res = await fetch(request);
        if (res.ok) {
          const copy = res.clone();
          const cache = await caches.open(CACHE_NAME);
          await cache.put(request, copy);
          await trimAssetCache(cache);
        }
        return res;
      })
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      const networkFetch = fetch(request)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return res;
        })
        .catch(() => cached);
      return cached || networkFetch;
    })
  );
});
