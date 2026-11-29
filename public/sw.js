// Service worker. The build stamps the three placeholders below.
//
// - Everything the game needs is stored in one cache named after the build.
// - Every request is answered from that cache, so launches never wait on a
//   network and the game works with none.
// - A new build installs into a new cache and waits. The page tells it when
//   it is safe to take over. The old cache is deleted only after that.
// - This file never reads or writes IndexedDB or localStorage. An update can
//   replace code, never the family's faces, photos, videos or progress.

const BUILD_ID = '__BUILD_ID__';
const CHANNEL = '__CHANNEL__';
const PREFIX = `omft-${CHANNEL}-`;
const CACHE = `${PREFIX}${BUILD_ID}`;
const PRECACHE = '__PRECACHE__';

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      await cache.addAll(PRECACHE.map((url) => new Request(url, { cache: 'reload' })));
    })(),
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'activate-now') self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names.filter((name) => name.startsWith(PREFIX) && name !== CACHE).map((name) => caches.delete(name)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  if (new URL(request.url).origin !== self.location.origin) return;

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      const hit = await cache.match(request, { ignoreSearch: true });
      if (hit) return hit;
      if (request.mode === 'navigate') {
        const page = await cache.match('./');
        if (page) return page;
      }
      return fetch(request);
    })(),
  );
});
