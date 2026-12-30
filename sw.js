// Service Worker cache-first 100% offline para Terminal Detective: SQL Noir
const CACHE_NAME = 'td-sql-v1-20261229';

const PRECACHE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './assets/icons/icon.svg',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/icons/apple-touch-icon.png',
  './src/main.js',
  './src/styles/tokens.css',
  './src/styles/layout.css',
  './src/engine/dialect-guard.js',
  './src/engine/error-translator.js',
  './src/engine/query-validator.js',
  './src/engine/sql-runner.js',
  './src/state/game-store.js',
  './src/ui/chip-keyboard.js',
  './src/ui/dom.js',
  './src/ui/lesson-view.js',
  './src/ui/map-view.js',
  './src/ui/results-panel.js',
  './src/ui/terminal-view.js',
  './src/data/levels/01-select-from.json',
  './src/data/levels/02-where.json',
  './src/data/levels/03-order-by.json',
  './src/data/levels/04-group-by.json',
  './src/data/levels/05-caso-integrador.json',
  './vendor/sql.js/sql-wasm.js',
  './vendor/sql.js/sql-wasm.wasm',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_ASSETS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    caches.match(request, { ignoreSearch: true }).then((cached) => {
      if (cached) return cached;

      return fetch(request)
        .then((response) => {
          if (response && response.status === 200 && response.type === 'basic') {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => {
          if (request.mode === 'navigate') {
            return caches.match('./index.html');
          }
          return Response.error();
        });
    }),
  );
});
