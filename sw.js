// Offline-first service worker: after one online load, the booth runs with no Wi-Fi.
const VERSION = 'skyflick-v1';
const ASSETS = [
  './',
  './index.html',
  './leaderboard.html',
  './styles.css',
  './manifest.webmanifest',
  './assets/icon.svg',
  './src/ui/main.js',
  './src/ui/render.js',
  './src/ui/audio.js',
  './src/ui/board-view.js',
  './src/core/config.js',
  './src/core/rng.js',
  './src/core/scoring.js',
  './src/core/initials.js',
  './src/core/leaderboard.js',
  './src/core/game.js',
  './src/core/bot.js'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || fetch(e.request).then((res) => {
      if (res.ok && new URL(e.request.url).origin === self.location.origin) {
        const copy = res.clone();
        caches.open(VERSION).then((c) => c.put(e.request, copy));
      }
      return res;
    }))
  );
});
