// Spielrunde – Offline-Betrieb mit MANUELLEN Updates.
// Die App-Dateien liegen in einem festen Cache und werden immer von dort geladen.
// Neue Versionen kommen nur an, wenn man in der App auf „Nach Updates suchen“ → „Jetzt aktualisieren“ tippt.
// VERSION muss zu VERSION in js/app.js passen – bei jedem Update beide erhöhen.
const VERSION = 'sr-v1.0.0';
const APP_CACHE = 'sr-app';
const SHELL = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css',
  'js/app.js', 'js/net.js', 'js/room.js', 'js/games/index.js',
  'js/games/chess.js', 'js/games/chess-rules.js', 'js/games/chess-view.js',
  'js/games/four.js', 'js/games/four-rules.js', 'js/games/four-view.js',
  'icons/favicon-64.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png',
];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const cache = await caches.open(APP_CACHE);
    await Promise.all(SHELL.map(async url => {
      if (await cache.match(url)) return;
      try {
        const res = await fetch(new Request(url, { cache: 'reload' }));
        if (res.ok) await cache.put(url, res);
      } catch { /* offline – später */ }
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('sr-') && k !== APP_CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

async function cacheFirst(req) {
  const cache = await caches.open(APP_CACHE);
  const hit = await cache.match(req, { ignoreSearch: true });
  if (hit) return hit;
  try {
    const res = await fetch(req, { cache: 'reload' });
    if (res.ok) cache.put(req, res.clone());
    return res;
  } catch {
    if (req.mode === 'navigate') {
      const index = await cache.match('index.html') || await cache.match('./');
      if (index) return index;
    }
    return Response.error();
  }
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === location.origin) {
    if (url.pathname.endsWith('/sw.js') || url.searchParams.has('check')) return;
    e.respondWith(cacheFirst(req));
    return;
  }
});
