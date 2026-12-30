const CACHE_NAME = 'libreria-2ald-v17';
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
    ).then(() => self.clients.claim())
  );
});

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
            // Copia sotto la URL richiesta E sotto ./index.html: offline
            // il fallback trova la shell anche se la navigazione era
            // verso './' o una URL con query (?tab=...).
            const copyForRequest = res.clone();
            const copyForIndex = res.clone();
            caches.open(CACHE_NAME).then((cache) =>
              Promise.all([
                cache.put(request, copyForRequest),
                cache.put('./index.html', copyForIndex),
              ])
            );
          }
          return res;
        })
        .catch(async () => (await caches.match('./')) || caches.match('./index.html'))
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

// --- Notifiche push (Web Push standard / VAPID) ---
// Un solo service worker per scope: cache offline + push. Il server
// mittente gratuito e' il Cloudflare Worker in worker/; payload JSON
// { title, body, tab, bookId, tag } (accettiamo anche il vecchio
// formato { notification, data } per robustezza).
self.addEventListener('push', (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = {};
  }
  const notification = payload.notification || {};
  const data = payload.data || payload || {};
  // Mostra SEMPRE una notifica visibile, anche per payload data-only o
  // malformati: su iOS una push senza notifica visibile puo' far
  // revocare il permesso all'app.
  const title = notification.title || data.title || 'Libreria 2ALD';
  const body = notification.body || data.body || 'Hai un nuovo avviso dalla libreria.';
  const icon =
    notification.icon ||
    data.icon ||
    new URL('./icons/icon-192.png', self.registration.scope).href;
  const badge = new URL('./icons/icon-192.png', self.registration.scope).href;

  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon,
      badge,
      tag: data.tag || (data.bookId ? `libro-${data.bookId}` : undefined),
      data: {
        tab: data.tab || 'catalogo',
        bookId: data.bookId || '',
      },
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const { tab, bookId } = event.notification.data || {};
  // URL costruito dallo scope del SW: funziona anche nella sottocartella
  // di GitHub Pages, nessun dominio hardcoded.
  const target = new URL('./', self.registration.scope);
  if (tab) target.searchParams.set('tab', tab);
  if (bookId) target.searchParams.set('book', bookId);

  event.waitUntil(
    (async () => {
      const clients = await self.clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      });
      const existing = clients.find((client) =>
        client.url.startsWith(self.registration.scope)
      );
      if (existing) {
        await existing.focus();
        existing.postMessage({ type: 'LIBRERIA_NAVIGATE', tab, bookId });
        return;
      }
      await self.clients.openWindow(target.href);
    })()
  );
});
