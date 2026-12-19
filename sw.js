// Service worker: makes the app open and work without internet.
//  - The app's own files: served from the cache, updated in the background.
//  - Badge images from the wiki: cached the first time they're seen.
//  - Wiki API calls: not handled here; the app caches those itself in IndexedDB.

const VERSION = 'v8';
const SHELL = `shell-${VERSION}`;
const IMAGES = 'wiki-images';
const FILES = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/app.css',
  'icons/icon.svg',
  'icons/icon-192.png',
  'js/age.js',
  'js/app.js',
  'js/config.js',
  'js/db.js',
  'js/game.js',
  'js/parse.js',
  'js/sections.js',
  'js/store.js',
  'js/ui.js',
  'js/wiki.js',
  'js/views/badge.js',
  'js/views/browse.js',
  'js/views/home.js',
  'js/views/install.js',
  'js/views/journey.js',
  'js/views/log.js',
  'js/views/logbook.js',
  'js/views/me.js',
  'js/views/plans.js',
  'js/views/welcome.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith('shell-') && key !== SHELL) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (url.origin === self.location.origin) {
    // The app's own files: fresh from the network when online (so updates
    // arrive straight away), from the cache when offline.
    // Saved wiki pages (snapshot/) get their own cache, kept across app
    // updates, so pages a scout has opened stay available offline.
    const isSnapshot = url.pathname.includes('/snapshot/');
    e.respondWith((async () => {
      const cache = await caches.open(isSnapshot ? 'snapshot-data' : SHELL);
      try {
        // no-cache: always check with the server, so the browser's own HTTP
        // cache can't hand out an old version of the app.
        const res = await fetch(req, { cache: 'no-cache' });
        if (res.ok) cache.put(req, res.clone());
        return res;
      } catch {
        const hit = await cache.match(req, { ignoreSearch: true });
        if (hit || isSnapshot) return hit || Response.error();
        return cache.match('index.html');
      }
    })());
    return;
  }

  if (url.hostname === 'scoutwiki.scouts.org.za' && url.pathname.startsWith('/w/images/')) {
    // cache-first for badge pictures
    e.respondWith((async () => {
      const cache = await caches.open(IMAGES);
      const hit = await cache.match(req);
      if (hit) return hit;
      try {
        const res = await fetch(req);
        if (res.ok || res.type === 'opaque') cache.put(req, res.clone());
        return res;
      } catch {
        return new Response('', { status: 504 });
      }
    })());
  }
});
