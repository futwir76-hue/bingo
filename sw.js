// Офлайн-кэш для установленной игры (PWA).
// VERSION должен совпадать с js/version.js — новый номер = новый кэш, телефоны получат обновление
// (со второго запуска: первый подтягивает новую версию в фоне). Список FILES — все файлы игры.
const VERSION = '0.4.0';
const CACHE = `bingo-${VERSION}`;
const FILES = [
  './',
  'index.html',
  'css/style.css',
  'manifest.webmanifest',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'icons/apple-touch-icon.png',
  'js/config.js',
  'js/core/bots.js',
  'js/core/cards.js',
  'js/core/drum.js',
  'js/core/economy.js',
  'js/core/events.js',
  'js/core/patterns.js',
  'js/core/prizes.js',
  'js/core/rng.js',
  'js/core/room-session.js',
  'js/core/rooms.js',
  'js/core/round.js',
  'js/core/wallet.js',
  'js/data/bot-names.js',
  'js/main.js',
  'js/ui/avatar.js',
  'js/ui/banner.js',
  'js/ui/board.js',
  'js/ui/cards-view.js',
  'js/ui/dom.js',
  'js/ui/game-screen.js',
  'js/ui/haptics.js',
  'js/ui/hall.js',
  'js/ui/lobby.js',
  'js/ui/results.js',
  'js/ui/rooms-view.js',
  'js/ui/settings.js',
  'js/ui/sfx.js',
  'js/ui/sound.js',
  'js/ui/toast.js',
  'js/version.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('bingo-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Сначала из кэша (игра работает без интернета), иначе из сети.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || fetch(e.request).catch(() => (
      e.request.mode === 'navigate' ? caches.match('index.html') : undefined
    ))),
  );
});
