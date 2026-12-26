// Okuyucu: uygulama dosyalarını telefonda saklar, internetsiz açılır. Kitaplar burada değil, IndexedDB'de durur.
// VERSION'ı build.mjs dosyaların içeriğinden üretir, elle değiştirme.
const VERSION = 'okuyucu-269b3b57cd';
const FILES = ["./","index.html","app.js","parse.js","store.js","sync.js","stats.js","text.js","defter.js","gonder.js","manifest.webmanifest","icon-180.png","icon-192.png","icon-512.png","lib/jszip.min.js","lib/pdf.min.js","lib/pdf.worker.min.js","fonts/atkinson-latin-ext-italic.woff2","fonts/atkinson-latin-ext-normal.woff2","fonts/atkinson-latin-italic.woff2","fonts/atkinson-latin-normal.woff2","fonts/fonts.css","fonts/literata-latin-ext-italic.woff2","fonts/literata-latin-ext-normal.woff2","fonts/literata-latin-italic.woff2","fonts/literata-latin-normal.woff2","fonts/merriweather-latin-ext-italic.woff2","fonts/merriweather-latin-ext-normal.woff2","fonts/merriweather-latin-italic.woff2","fonts/merriweather-latin-normal.woff2","fonts/opensans-latin-ext-italic.woff2","fonts/opensans-latin-ext-normal.woff2","fonts/opensans-latin-italic.woff2","fonts/opensans-latin-normal.woff2"];
const HASH = {"./":"61d48e0def0b","index.html":"61d48e0def0b","app.js":"7182e5465de0","parse.js":"d7c551d28e7a","store.js":"fefa3bd2ee22","sync.js":"a442fab4a91f","stats.js":"8fab4cba311c","text.js":"0fd6b4b4b8a5","defter.js":"7c95e9ea9476","gonder.js":"e273f347857f","manifest.webmanifest":"94b0db121ce2","icon-180.png":"978fab2fdf2f","icon-192.png":"1cb7c1e2886c","icon-512.png":"aa9e3a314f94","lib/jszip.min.js":"acc7e41455a8","lib/pdf.min.js":"44ec6f011027","lib/pdf.worker.min.js":"bd88805178a2","fonts/atkinson-latin-ext-italic.woff2":"c0c8da569118","fonts/atkinson-latin-ext-normal.woff2":"7dae0c6c66af","fonts/atkinson-latin-italic.woff2":"4a5037bfaf66","fonts/atkinson-latin-normal.woff2":"18b2a1a39a2f","fonts/fonts.css":"3d25810c455a","fonts/literata-latin-ext-italic.woff2":"ba0e6a12e2f0","fonts/literata-latin-ext-normal.woff2":"46792f7cd10b","fonts/literata-latin-italic.woff2":"ab198d6616c7","fonts/literata-latin-normal.woff2":"9adbeac5b167","fonts/merriweather-latin-ext-italic.woff2":"f11472cb2bef","fonts/merriweather-latin-ext-normal.woff2":"8ca088099784","fonts/merriweather-latin-italic.woff2":"caa1da88ecea","fonts/merriweather-latin-normal.woff2":"4fbe8dd9c23b","fonts/opensans-latin-ext-italic.woff2":"a6fa0e8ac2a6","fonts/opensans-latin-ext-normal.woff2":"d5bab8e28732","fonts/opensans-latin-italic.woff2":"186836b74cea","fonts/opensans-latin-normal.woff2":"d8e4fe0452aa"};

// Değişmeyen dosyalar eski sürümden kopyalanır: küçük bir düzeltme için 3 MB yeniden inmez. İnen her dosyanın özeti
// tutmalı; sunucu bir an eski dosya verirse kurulum yarım kalmaz, eskisi çalışmayı sürdürür ve sonra yeniden denenir.
const hex = async b => [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].slice(0, 6).map(x => x.toString(16).padStart(2, '0')).join('');
async function install() {
  const c = await caches.open(VERSION), olds = [];
  for (const k of await caches.keys()) if (k.startsWith('okuyucu-') && k !== VERSION) { const o = await caches.open(k), h = await o.match('ozet.json').then(r => r?.json()).catch(() => null); if (h) olds.push([o, h]); }
  await Promise.all(FILES.map(async u => {
    for (const [o, h] of olds) if (h[u] === HASH[u]) { const r = await o.match(u); if (r) return c.put(u, r); }
    const r = await fetch(new Request(u, { cache: 'reload' })); if (!r.ok || await hex(await r.clone().arrayBuffer()) !== HASH[u]) throw new Error('eksik ya da eski dosya: ' + u);
    await c.put(u, r);
  }));
  await c.put('ozet.json', new Response(JSON.stringify(HASH))); await self.skipWaiting();
}
self.addEventListener('install', e => e.waitUntil(install()));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('okuyucu-') && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // Hep saklanan kopya: anında açılır ve dosyalar birbirinden farklı sürümde kalamaz. Yeni sürümü tarayıcı sw.js değişince indirir.
  const key = e.request.mode === 'navigate' ? './' : e.request;
  e.respondWith(caches.open(VERSION).then(c => c.match(key, { ignoreSearch: true })).then(hit => hit || fetch(e.request)));
});
