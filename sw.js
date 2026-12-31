// Game Time – Offline-Betrieb mit MANUELLEN Updates.
// Die App-Dateien liegen in einem festen Cache und werden immer von dort geladen.
// Neue Versionen kommen nur an, wenn man in der App auf „Nach Updates suchen“ → „Jetzt aktualisieren“ tippt.
// VERSION muss zu VERSION in js/app.js passen – bei jedem Update beide erhöhen.
const VERSION = 'sr-v3.5.0';
const APP_CACHE = 'sr-app';
const SHELL = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css', 'css/led.css',
  'js/app.js', 'js/bot.js', 'js/games.js', 'js/net.js', 'js/room.js', 'js/cup.js', 'js/profile.js', 'js/friends.js', 'js/qr.js', 'js/theme.js',
  'js/rules/animals.js', 'js/rules/bowling.js', 'js/rules/carrom.js', 'js/rules/chess.js', 'js/rules/cups.js',
  'js/rules/darts.js', 'js/rules/four.js', 'js/rules/golf.js', 'js/rules/hammer.js', 'js/rules/index.js',
  'js/rules/ludo.js', 'js/rules/mancala.js', 'js/rules/memory.js', 'js/rules/minigolf.js', 'js/rules/pong.js',
  'js/rules/races.js', 'js/rules/ships.js', 'js/rules/checkers.js', 'js/rules/cards.js', 'js/rules/pool.js', 'js/rules/hockey.js', 'js/rules/strokes.js', 'js/rules/ttt.js', 'js/rules/util.js', 'js/views/art.js',
  'js/views/board.js', 'js/views/chess.js', 'js/views/field.js', 'js/views/four.js', 'js/views/kit.js',
  'js/views/race.js', 'js/views/skill.js', 'js/views/tabletop.js', 'js/views/arcade.js', 'js/views/flat.js', 'js/views/teach.js', 'js/peer.js', 'js/push.js', 'js/haptic.js', 'js/group.js', 'js/views/pool.js',
  'js/rules/soccer.js', 'js/rules/boxes.js', 'js/rules/cornhole.js',
  'icons/kreuz-64.png', 'icons/kreuz-192.png', 'icons/kreuz-512.png', 'icons/kreuz-maskable-512.png', 'icons/kreuz-180.png',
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

// Mitteilung vom PC nach einem Update. Aktualisiert wird erst, wenn man darauf tippt und zustimmt.
self.addEventListener('push', e => {
  e.waitUntil((async () => {
    let v = '';
    try { v = (await (await fetch('sw.js?check=' + Date.now(), { cache: 'no-store', signal: AbortSignal.timeout(4000) })).text()).match(/VERSION = 'sr-v([^']+)'/)?.[1] || ''; } catch { /* ohne Nummer */ }
    await self.registration.showNotification('Neues Update für Game Time', { body: `${v ? `Version ${v}` : 'Eine neue Version'} ist da. Tippe hier zum Aktualisieren.`, icon: 'icons/kreuz-192.png', badge: 'icons/kreuz-64.png', tag: 'update', renotify: true, lang: 'de' });
  })());
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil((async () => {
    const [c] = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (!c) return self.clients.openWindow('./?update');
    c.postMessage('update'); return c.focus();
  })());
});
