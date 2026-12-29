// Offline support: cache the app shell, serve cache first, refresh in background.
// Bump VERSION whenever you deploy changes so phones pick up the new files.
const VERSION = 'v13';
const CACHE = `cube-trainer-${VERSION}`;
const FILES = [
  './', './index.html', './manifest.webmanifest', './css/styles.css',
  './js/app.js', './js/anim.js', './js/scrambler.js', './js/scramble-worker.js',
  './js/vendor/cubejs/cube.js', './js/vendor/cubejs/solve.js', './js/cube.js', './js/cases.js', './js/angles.js', './js/render.js', './js/store.js',
  './js/data/f2l.js', './js/data/oll.js', './js/data/pll.js',
  './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png',
];

self.addEventListener('install', (e) => {
  // cache: 'reload' skips the browser's HTTP cache (GitHub Pages allows 10 min),
  // so a new VERSION never stores stale copies of the old files.
  const fresh = FILES.map((f) => new Request(f, { cache: 'reload' }));
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(fresh)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then((hit) => {
      const fresh = fetch(e.request).then((res) => {
        if (res.ok) caches.open(CACHE).then((c) => c.put(e.request, res.clone()));
        return res;
      }).catch(() => hit);
      return hit ?? fresh;
    }),
  );
});
