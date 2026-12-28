// Offline use. The browser keeps this small program and a copy of all files on the device. After one
// visit with internet, the address opens without internet too: from a bookmark, in a tab, in a flight.
// A browser allows this only for a real https address (or localhost), not for a file and not for a
// page inside another page.

const VERSION = '2026-12-28 19:05:43 UTC';      // the same text as in src/main.js: a new text makes the browser fetch all files again
// The scope is the folder of the app. All pages of one GitHub account share one store, so the name needs it.
const PREFIX = `chessboard ${self.registration.scope} `, STORE = PREFIX + VERSION;

const FILES = [
  './', 'index.html', 'style.css', 'assets/icon-32.png', 'assets/icon-192.png',
  'src/main.js', 'src/scene.js', 'src/pieces.js', 'src/materials.js', 'src/clock.js', 'src/store.js', 'src/sound.js', 'src/sheets.js', 'src/pull.js', 'src/bar.js',
  'vendor/three.module.js', 'vendor/three.core.js', 'vendor/chess.js',
  'assets/barlow-semi-condensed-latin-500-normal.woff2', 'assets/barlow-semi-condensed-latin-600-normal.woff2',
  ...['light', 'plank', 'tap'].flatMap((name) => [0, 1, 2, 3, 4].map((i) => `assets/sounds/${name}-${i}.mp3`)),
  ...['tick', 'tock', 'bell', 'notes'].map((name) => `assets/sounds/${name}.mp3`),
];

// All files or none: if one fails, the browser keeps the old version and tries again at the next visit.
// "reload" goes past the browser's own cache, or a new version could contain an old file.
self.addEventListener('install', (e) => e.waitUntil(
  caches.open(STORE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));

self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys().then((all) => Promise.all(all.filter((k) => k.startsWith(PREFIX) && k !== STORE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));

// The copy on the device comes first. So the app starts equally fast with and without internet, and a
// new version shows at the second opening after its release.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith(caches.open(STORE).then((c) => c.match(e.request, { ignoreSearch: true })).then((hit) => hit ?? fetch(e.request)));
});
