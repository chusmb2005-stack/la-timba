// Guarda toda la app para que funcione sin internet. Subir VERSION al cambiar archivos.
const VERSION = 'latimba-v3';
const FILES = [
  './', 'index.html', 'manifest.webmanifest',
  'css/tokens.css', 'css/app.css', 'css/mesa.css', 'css/guia.css',
  'js/app.js',
  'js/core/cards.js', 'js/core/clock.js', 'js/core/engine.js', 'js/core/evaluator.js', 'js/core/storage.js',
  'js/core/myhand.js', 'js/core/quiz.js', 'js/core/turnos.js',
  'js/ui/art.js', 'js/ui/dom.js', 'js/ui/fx.js', 'js/ui/rules.js', 'js/ui/setup.js',
  'js/ui/showdown.js', 'js/ui/table.js', 'js/ui/terms.js',
  'js/ui/guide.js', 'js/ui/history.js', 'js/ui/nav.js', 'js/ui/picker.js', 'js/ui/practice.js', 'js/ui/seats.js', 'js/ui/turnos.js',
  'fonts/playfair-display-700.woff2', 'fonts/playfair-display-900.woff2',
  'fonts/source-sans-3-400.woff2', 'fonts/source-sans-3-600.woff2', 'fonts/source-sans-3-700.woff2',
  'icons/icono.svg', 'icons/icono-192.png', 'icons/icono-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(VERSION)
      .then((cache) => cache.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('latimba-') && k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    caches.match(event.request, { ignoreSearch: true }).then((hit) => hit || fetch(event.request)),
  );
});
