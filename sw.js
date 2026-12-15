const CACHE_NAME = 'bebroken-cache-v10';
const ASSET_VERSION = '10';

const ASSETS = [
  './',
  './index.html',
  `./style.css?v=${ASSET_VERSION}`,
  `./app.js?v=${ASSET_VERSION}`,
  './manifest.json',
  './js/engine.js',
  './js/presets.js',
  './js/storage.js',
  './js/charts.js',
  './js/profile.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const sameOrigin = event.request.url.startsWith(self.location.origin);
  // GitHub Pages renvoie Cache-Control: max-age=600. On revalide toujours
  // les assets locaux pour que le service worker ne serve pas une version
  // périmée après un déploiement.
  const networkRequest = sameOrigin
    ? new Request(event.request, { cache: 'no-cache' })
    : event.request;

  event.respondWith(
    fetch(networkRequest)
      .then((networkResponse) => {
        if (networkResponse && networkResponse.ok && sameOrigin) {
          const copy = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return networkResponse;
      })
      .catch(() => caches.match(event.request))
  );
});
