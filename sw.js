// Okuyucu: uygulama dosyalarını telefonda saklar, internetsiz açılır. Kitaplar burada değil, IndexedDB'de durur.
// VERSION'ı build.mjs dosyaların içeriğinden üretir, elle değiştirme.
const VERSION = 'okuyucu-01120585c7';
const FILES = ["./","index.html","app.js","parse.js","store.js","sync.js","stats.js","text.js","gonder.js","manifest.webmanifest","icon-180.png","icon-192.png","icon-512.png","lib/jszip.min.js","lib/pdf.min.js","lib/pdf.worker.min.js","fonts/atkinson-latin-ext-italic.woff2","fonts/atkinson-latin-ext-normal.woff2","fonts/atkinson-latin-italic.woff2","fonts/atkinson-latin-normal.woff2","fonts/fonts.css","fonts/literata-latin-ext-italic.woff2","fonts/literata-latin-ext-normal.woff2","fonts/literata-latin-italic.woff2","fonts/literata-latin-normal.woff2","fonts/merriweather-latin-ext-italic.woff2","fonts/merriweather-latin-ext-normal.woff2","fonts/merriweather-latin-italic.woff2","fonts/merriweather-latin-normal.woff2","fonts/opensans-latin-ext-italic.woff2","fonts/opensans-latin-ext-normal.woff2","fonts/opensans-latin-italic.woff2","fonts/opensans-latin-normal.woff2"];

self.addEventListener('install', e => e.waitUntil(
  caches.open(VERSION).then(c => c.addAll(FILES.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('okuyucu-') && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // Hep saklanan kopya: anında açılır ve dosyalar birbirinden farklı sürümde kalamaz. Yeni sürümü tarayıcı sw.js değişince indirir.
  const key = e.request.mode === 'navigate' ? './' : e.request;
  e.respondWith(caches.open(VERSION).then(c => c.match(key, { ignoreSearch: true })).then(hit => hit || fetch(e.request)));
});
