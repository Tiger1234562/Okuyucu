// Saklama katmanı.
//  - Windows uygulaması: Rust tarafı diske yazar (desktop/src-tauri/src/library.rs)
//  - iPhone / tarayıcı: IndexedDB
//  - claude.ai içinde açıksa ayrıca hesaptaki özel alana gider
//   books/{id}: künye + metnin (json) ve özgün PDF'in dosya numarası
//   pos/{id}:   {c, o, p, at, dev}      marks/{id}: vurgular, notlar, yer imleri

let idb;
const open = () => idb ||= new Promise((ok, no) => {
  const r = indexedDB.open('okuyucu', 2);
  r.onupgradeneeded = () => { for (const s of ['meta', 'body', 'file', 'marks', 'stats']) if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s); };
  r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); idb = null; }; r.result.onclose = () => { idb = null; }; ok(r.result); }; r.onerror = () => { idb = null; no(r.error); };
});
const mem = { meta: new Map(), body: new Map(), file: new Map(), marks: new Map(), stats: new Map() }; // IndexedDB yoksa
async function tx(store, mode, fn, again) {
  const db = await open();
  try { return await new Promise((ok, no) => { const t = db.transaction(store, mode), q = fn(t.objectStore(store)); t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => no(t.error || q?.error); }); }
  catch (e) { // iPhone arka plandan dönünce bağlantıyı koparabiliyor: yeniden bağlan, yoksa not ve yer yalnız bellekte kalır
    if (again || !/InvalidState|Unknown|TransactionInactive/.test(e?.name)) throw e;
    try { db.close(); } catch { } idb = null; return tx(store, mode, fn, true);
  }
}
export const T = window.__TAURI__;
export const invoke = T?.core.invoke;
const turn = {}; // aynı kaydın yazıları sırayla: geç kalan eskisi yenisinin üzerine düşmesin
const queue = (s, k, fn) => { const id = s + '/' + k, p = (turn[id] || Promise.resolve()).catch(() => { }).then(fn), end = () => { if (turn[id] === p) delete turn[id]; }; turn[id] = p; p.then(end, end); return p; };
const native = T && {
  get: async (s, k) => { let b = await invoke('db_get', { store: s, key: k }); if (Array.isArray(b)) b = new Uint8Array(b).buffer; return b.byteLength ? s === 'file' ? b : JSON.parse(new TextDecoder().decode(b)) : undefined; },
  all: async s => JSON.parse(new TextDecoder().decode(await invoke('db_all', { store: s }))),
  put: (s, k, v) => { const d = s === 'file' ? new Uint8Array(v) : new TextEncoder().encode(JSON.stringify(v)); return queue(s, k, () => invoke('db_put', d, { headers: { store: s, key: k } })); },
  del: (s, k) => queue(s, k, () => invoke('db_del', { store: s, key: k })),
};
export const local = native || {
  get: (s, k) => tx(s, 'readonly', o => o.get(k)).catch(() => mem[s].get(k)),
  all: s => tx(s, 'readonly', o => o.getAll()).catch(() => [...mem[s].values()]),
  put: (s, k, v) => tx(s, 'readwrite', o => o.put(v, k)).catch(e => { mem[s].set(k, v); if (e?.name === 'QuotaExceededError') throw e; }),
  del: (s, k) => tx(s, 'readwrite', o => o.delete(k)).catch(() => mem[s].delete(k)),
};

/** GitHub anahtarı: Windows'ta Kimlik Bilgileri Yöneticisi'nde, telefonda bu sitenin kendi alanında. */
export const secret = {
  get: async () => { if (T) return invoke('token_get').catch(() => ''); try { return localStorage.getItem('ok.tok') || ''; } catch { return ''; } },
  set: async v => { if (T) return invoke('token_set', { token: v }); try { v ? localStorage.setItem('ok.tok', v) : localStorage.removeItem('ok.tok'); } catch { } },
};

export const S = { books: new Map(), marks: new Map(), stats: new Map(), kisi: new Map(), seri: {},  cloud: null, assets: null, state: 'yerel' };
export const dev = /iPhone|iPad|Android/.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform)) ? 'telefon' : 'bilgisayar';
let changed = () => { }, wrote = () => { };
export const onWrite = f => wrote = f; // eşitleme buradan haber alır
export const note = { stat: r => { wrote('yer'); if (S.cloud) { const { id, ...d } = r; S.cloud.doc('stats/' + id).set(d).catch(() => { }); } } };
export const zipLib = () => zipLib.p ||= new Promise((ok, no) => { if (window.JSZip) return ok(window.JSZip); const e = document.createElement('script'); e.src = 'lib/jszip.min.js'; e.onload = () => ok(window.JSZip); e.onerror = () => { zipLib.p = null; no(new Error('Zip okuyucu yüklenemedi.')); }; document.head.append(e); });
const gone = (() => { try { return JSON.parse(localStorage.getItem('ok.del') || '{}'); } catch { return {}; } })(); // silinen notlar, başka cihazdan geri gelmesin
const keepGone = () => { const old = Date.now() - 180 * 864e5; for (const k in gone) if (gone[k] < old) delete gone[k]; try { localStorage.setItem('ok.del', JSON.stringify(gone)); } catch { } };

export async function start(onChange) {
  changed = onChange;
  const [meta, marks, stats] = await Promise.all(['meta', 'marks', 'stats'].map(k => local.all(k)));
  for (const b of meta) { // son yer önce localStorage'a yazılır (anında), künyeye sonra geçer
    try { const p = JSON.parse(localStorage.getItem('ok.p.' + b.id)); if (p?.at > (b.pos?.at || 0)) b.pos = p; } catch { }
    S.books.set(b.id, b);
  }
  for (const m of marks) m.k === 'kisi' ? S.kisi.set(m.id, m) : m.k === 'seri' ? S.seri = m.m || {} : S.marks.set(m.id, m); for (const r of stats) if (r?.id && r.b) S.stats.set(r.id, r);
  changed('ilk');
  navigator.storage?.persist?.().catch(() => { });
  cloudStart().catch(e => console.warn('eşitleme', e));
}

async function cloudStart() {
  if (!window.claude?.use) return;
  S.state = 'bağlanıyor'; changed('durum');
  const [db, assets] = await Promise.all([claude.use('db'), claude.use('assets')]);
  if (!db) { S.state = 'yerel'; changed('durum'); return; }
  S.cloud = db; S.assets = assets;
  const fail = () => { S.state = 'kesildi'; changed('durum'); };
  const timer = setTimeout(() => { if (S.state === 'bağlanıyor') fail(); }, 12000);

  db.collection('books').onSnapshot(async s => {
    const here = new Set();
    for (const d of s.docs) {
      here.add(d.id); const r = d.data(), b = S.books.get(d.id);
      if (!b) S.books.set(d.id, { ...r, id: d.id, synced: true });
      else if (!b.synced || b.title !== r.title || b.author !== r.author || b.asset !== r.asset || (b.shelf || '') !== (r.shelf || '')) Object.assign(b, r, { id: d.id, synced: true });
      else continue;
      await local.put('meta', d.id, S.books.get(d.id));
    }
    if (!s.metadata.fromCache) {
      clearTimeout(timer); S.state = 'eşit';
      for (const b of [...S.books.values()]) if (b.synced && !here.has(b.id)) await drop(b.id); // öbür cihazda silinmiş
      if (S.assets) for (const b of S.books.values()) if (!b.synced && !b.demo && !b.tried) upload(b.id).catch(() => { });
    }
    changed('kitaplar');
  }, fail);

  db.collection('pos').onSnapshot(async s => {
    for (const d of s.docs) {
      const r = d.data(), b = S.books.get(d.id);
      waiting.set(d.id, r);
      if (b && (r.at || 0) > (b.pos?.at || 0)) { b.pos = r; await local.put('meta', b.id, b); changed('yer', b.id); }
    }
    changed('durum');
  }, () => { });

  db.collection('stats').onSnapshot(async s => { const o = {}; for (const d of s.docs) o[d.id] = d.data(); if (await mergeStats(o)) changed('istatistik'); }, () => { });

  db.collection('marks').onSnapshot(async s => {
    const here = new Set();
    for (const d of s.docs) { here.add(d.id); if (S.marks.get(d.id)?.synced === false) continue; const m = { ...d.data(), id: d.id, synced: true }; S.marks.set(d.id, m); await local.put('marks', d.id, m); }
    if (!s.metadata.fromCache) for (const m of [...S.marks.values()]) {
      if (m.synced && !here.has(m.id)) { S.marks.delete(m.id); await local.del('marks', m.id); }
      else if (!m.synced && !S.books.get(m.b)?.demo) sendMark(m);
    }
    changed('notlar');
  }, () => { });
}
let mergeStats = async () => 0; export const useStats = f => mergeStats = f;
const waiting = new Map(); // kitap künyesinden önce gelen yerler
export const posOf = b => { const r = waiting.get(b.id); return r && (r.at || 0) > (b.pos?.at || 0) ? r : b.pos; };

/* --- kitaplar --- */
export async function addBook(id, book, file) {
  const { chapters, cover, seri } = book;
  const meta = { id, title: book.title, author: book.author || '', kind: book.kind, cover: cover || '', n: chapters.reduce((a, c) => a + c.n, 0), pages: book.pdf || 0, scan: !!book.scan, added: Date.now(), demo: !!book.demo, ...(seri && { seri }) };
  const { cover: _, seri: _s, ...body } = book;
  await local.put('body', id, body); if (file) await local.put('file', id, file);
  S.books.set(id, meta); await local.put('meta', id, meta);
  changed('kitaplar'); wrote();
  if (S.assets && !meta.demo) upload(id).catch(() => { });
  return meta;
}
const busy = new Set();
export async function upload(id) {
  const b = S.books.get(id); if (!b || !S.assets || busy.has(id)) return;
  busy.add(id); b.tried = true; b.err = '';
  try {
    const json = new Blob([JSON.stringify(await local.get('body', id))], { type: 'application/json' });
    if (json.size > 32 * 1048576) throw { message: 'Kitap eşitleme için çok büyük (sınır 32 MB).' };
    b.asset = (await S.assets.upload(json)).id;
    const f = b.kind === 'pdf' && await local.get('file', id);
    if (f && f.byteLength < 32 * 1048576) b.pdfAsset = await S.assets.upload(new Blob([f], { type: 'application/pdf' })).then(r => r.id, () => '');
    const { synced, tried, err, pos, ...doc } = b;
    await S.cloud.doc('books/' + id).set(doc);
    b.synced = true; if (b.pos) await sendPos(b);
    for (const m of S.marks.values()) if (m.b === id && !m.synced) sendMark(m);
  } catch (e) { b.err = e?.message || 'Eşitlenemedi.'; throw e; }
  finally { busy.delete(id); await local.put('meta', id, b); changed('kitaplar'); }
}
const pull = async id => { const r = await fetch('/_blob/' + id); if (!r.ok) throw new Error('Kitap indirilemedi. Bağlantını kontrol edip yeniden dene.'); return r; };
export async function body(id) {
  let d = await local.get('body', id); if (d) return d;
  const b = S.books.get(id); if (!b?.asset) throw new Error('Kitabın içeriği bu cihazda yok.');
  d = await (await pull(b.asset)).json(); await local.put('body', id, d).catch(() => { }); return d;
}
export async function pdfFile(id) {
  let d = await local.get('file', id); if (d) return d;
  const b = S.books.get(id); if (!b?.pdfAsset) throw new Error('Özgün PDF bu cihazda yok, akan metinle okuyabilirsin.');
  d = await (await pull(b.pdfAsset)).arrayBuffer(); await local.put('file', id, d).catch(() => { }); return d;
}
export async function saveMeta(b) {
  await local.put('meta', b.id, b); changed('kitaplar'); wrote();
  if (S.cloud && b.synced) await S.cloud.doc('books/' + b.id).update({ title: b.title, author: b.author, shelf: b.shelf || '' });
}
async function drop(id) {
  S.books.delete(id); clearTimeout(later[id]); try { localStorage.removeItem('ok.p.' + id); } catch { } for (const s of ['meta', 'body', 'file']) await local.del(s, id);
  for (const m of [...S.marks.values()]) if (m.b === id) { S.marks.delete(m.id); await local.del('marks', m.id); }
}
export async function removeBook(id) {
  const b = S.books.get(id), ms = [...S.marks.values()].filter(m => m.b === id && m.synced);
  if (S.cloud && b?.synced) {
    await S.cloud.doc('books/' + id).delete();
    S.cloud.doc('pos/' + id).delete().catch(() => { }); for (const m of ms) S.cloud.doc('marks/' + m.id).delete().catch(() => { });
    for (const a of [b.asset, b.pdfAsset]) if (a) S.assets?.delete(a).catch(() => { });
  }
  await drop(id); changed('kitaplar');
}

/** Öbür cihazdan gelen kitap. Okuma yeri ve notlar eşitlemeden gelir. */
export async function receive(m, d, file) {
  const b = { ...only(m, ['id', 'author', 'cover', 'n', 'pages', 'scan', 'shelf', 'seri']), title: String(m.title || 'Adsız'), author: String(m.author || ''), kind: ['pdf', 'epub', 'txt', 'html'].includes(m.kind) ? m.kind : 'txt', added: Date.now() };
  await saveBody(b.id, d); if (file) await local.put('file', b.id, file); S.books.set(b.id, b); await local.put('meta', b.id, b); changed('kitaplar'); wrote(); return b;
}
/** Göndermek için kitabın tamamı. */
export async function whole(id) { const b = S.books.get(id); if (!b || b.demo) return null; const { synced, tried, err, asset, pdfAsset, pos, ...meta } = b; return { meta, body: bare(await body(id)), file: b.kind === 'pdf' ? await pdfFile(id).catch(() => null) : null }; }
const bare = d => ({ ...d, chapters: d.chapters.map(({ x, y, kn, ...c }) => c) }); // arama önbelleği diske yazılmaz
export const saveBody = (id, d) => local.put('body', id, bare(d));
export const keepMark = m => { S.marks.set(m.id, m); return local.put('marks', m.id, m); }; // yalnız bu cihazda, eşitlemeyi uyandırmadan

/* --- okuma yeri: cihaza hemen, hesaba en çok 5 saniyede bir --- */
const wait = {}, sending = {};
const later = {}; // künye (kapakla birlikte) her sayfada değil, duraklayınca yazılır
const keep = (b, now) => { clearTimeout(later[b.id]); const go = () => { later[b.id] = 0; if (S.books.has(b.id)) local.put('meta', b.id, b).catch(() => { }); }; now ? go() : later[b.id] = setTimeout(go, 2500); };
export function savePos(b, pos, now) {
  b.pos = { ...pos, ...(b.pos?.done && pos.done === undefined && { done: 1 }), at: Date.now(), dev };
  try { localStorage.setItem('ok.p.' + b.id, JSON.stringify(b.pos)); } catch { } keep(b, now); wrote(now || 'yer');
  if (!S.cloud || !b.synced) return;
  if (now) { clearTimeout(wait[b.id]); wait[b.id] = 0; sendPos(b); }
  else wait[b.id] ||= setTimeout(() => { wait[b.id] = 0; sendPos(b); }, 5000);
}
export const setDone = (b, on) => { savePos(b, { c: 0, o: 0, p: 0, ...b.pos, done: on ? 1 : 0 }, true); changed('kitaplar'); };
async function sendPos(b) {
  if (sending[b.id]) { sending[b.id] = 2; return; }
  sending[b.id] = 1;
  try { await S.cloud.doc('pos/' + b.id).set({ ...b.pos }); } catch { }
  const again = sending[b.id] === 2; sending[b.id] = 0; if (again) sendPos(b);
}

/* --- notlar --- */
const sendMark = m => { const { id, synced, ...d } = m; return S.cloud.doc('marks/' + id).set(d).then(() => { m.synced = true; return local.put('marks', id, m); }).catch(() => { }); };
export async function saveMark(m) {
  m.id ||= Date.now().toString(36) + Math.random().toString(36).slice(2, 8); m.at ||= Date.now(); m.u = Date.now(); m.synced = false; delete gone[m.id];
  S.marks.set(m.id, m); await local.put('marks', m.id, m); changed('notlar'); wrote();
  if (S.cloud && S.books.get(m.b)?.synced) sendMark(m); return m;
}
export async function delMark(id) {
  const m = S.marks.get(id); S.marks.delete(id); await local.del('marks', id); gone[id] = Date.now(); keepGone(); changed('notlar'); wrote();
  if (S.cloud && m?.synced) S.cloud.doc('marks/' + id).delete().catch(() => { });
}

/* --- karakter defteri ve seriler: marks deposunda durur (k: kisi / seri), Gist'te ayrı dosyada gider --- */
export async function saveKisi(p) {
  p = { ...p, id: p.id || Date.now().toString(36) + Math.random().toString(36).slice(2, 8), k: 'kisi', u: Date.now() }; delete gone[p.id];
  S.kisi.set(p.id, p); await local.put('marks', p.id, p); changed('kisi'); wrote(); return p;
}
export async function delKisi(id) { S.kisi.delete(id); await local.del('marks', id); gone[id] = Date.now(); keepGone(); changed('kisi'); wrote(); }
const keepSeri = () => local.put('marks', 'seriler', { id: 'seriler', k: 'seri', m: S.seri });
/** s boşsa "seri değil" demektir; kitap silinse de kalır, kişiler seriyi bulabilsin. */
export async function setSeri(id, s, i) { S.seri[id] = { s, i, u: Date.now() }; await keepSeri(); changed('kitaplar'); wrote(); }
const KISI = ['b', 'ad', 'al', 'n', 's', 'u'];
export const exportDefter = () => ({ v: 1, k: Object.fromEntries([...S.kisi.values()].filter(p => p.b !== 'rehber').map(p => [p.id, only(p, KISI)])), s: { ...S.seri } });
export async function importDefter(far) {
  const hex = /^[a-z0-9]{4,40}$/; let n = 0, m = 0;
  for (const id in far?.k) { const r = far.k[id]; if (!hex.test(id) || !hex.test(r?.b) || !Number.isFinite(r.u) || !r.ad || (S.kisi.get(id)?.u || 0) >= r.u || (gone[id] || 0) >= r.u) continue; const p = { id, k: 'kisi', b: r.b, u: r.u, ad: String(r.ad), al: String(r.al || ''), n: String(r.n || ''), s: String(r.s || '') }; S.kisi.set(id, p); await local.put('marks', id, p); n++; }
  for (const id in far?.s) { const r = far.s[id]; if (!hex.test(id) || !Number.isFinite(r?.u) || (S.seri[id]?.u || 0) >= r.u) continue; S.seri[id] = { s: String(r.s || ''), i: Number.isFinite(r.i) ? r.i : null, u: r.u }; m++; }
  if (m) { await keepSeri(); changed('kitaplar'); } if (n) changed('kisi');
}

/* --- Gist eşitlemesi için özet (sync.js) --- */
const POS = ['c', 'o', 'p', 'at', 'dev', 'pg', 'done'], MARK = ['b', 'c', 's', 'e', 't', 'k', 'n', 'at', 'u', 'pg', 'ct', 'sp'];
const only = (o, ks) => { const r = {}; for (const k of ks) if (o[k] !== undefined && o[k] !== '') r[k] = o[k]; return r; };
export function exportState() {
  const books = {}, pos = {}, marks = {};
  for (const b of S.books.values()) if (!b.demo) { books[b.id] = { t: b.title, a: b.author || '' }; if (b.pos?.at) pos[b.id] = only(b.pos, POS); }
  for (const m of S.marks.values()) if (m.b !== 'rehber') marks[m.id] = { ...only(m, MARK), u: m.u || m.at || 1 };
  const stats = {}; for (const [id, { b, h }] of S.stats) stats[id] = { b, h };
  return { v: 1, books, pos, marks, del: { ...gone }, stats };
}
export async function importState(all) {
  let notes = false; const hex = /^[a-z0-9]{4,40}$/;
  for (const id in all.pos) {
    const r = only(all.pos[id], POS), b = S.books.get(id); if (![r.c, r.o, r.p, r.at].every(Number.isFinite)) continue;
    if (!b) waiting.set(id, r); else if (r.at > (b.pos?.at || 0)) { b.pos = r; await local.put('meta', id, b); changed('yer', id); }
  }
  for (const id in all.marks) {
    const r = all.marks[id], m = S.marks.get(id); if (!hex.test(id) || !hex.test(r?.b) || ![r.c, r.s, r.e].every(Number.isFinite) || m && (m.u || m.at || 1) >= r.u) continue;
    const n = { ...only(r, MARK), t: String(r.t || ''), n: String(r.n || ''), id }; S.marks.set(id, n); await local.put('marks', id, n); notes = true;
  }
  for (const id in all.del) { const m = S.marks.get(id); gone[id] = Math.max(gone[id] || 0, all.del[id]); if (m && (m.u || 1) <= all.del[id]) { S.marks.delete(id); await local.del('marks', id); notes = true; } if (S.kisi.has(id) && S.kisi.get(id).u <= all.del[id]) { S.kisi.delete(id); await local.del('marks', id); notes = true; } }
  keepGone(); if (notes) changed('notlar'); if (await mergeStats(all.stats)) changed('istatistik'); changed('kitaplar');
}

/* --- yedek: kitaplar, yerler ve notlar tek zip'te --- */
export async function backup(say) {
  const z = new (await zipLib())(), all = [...S.books.values()].filter(b => !b.demo);
  for (let i = 0; i < all.length; i++) {
    const b = all[i], { synced, tried, err, asset, pdfAsset, ...m } = b; say(`${b.title}`, i / all.length);
    z.file(`meta/${b.id}.json`, JSON.stringify(m)); z.file(`body/${b.id}.json`, JSON.stringify(await body(b.id)));
    const f = b.kind === 'pdf' && await pdfFile(b.id).catch(() => null); if (f) z.file(`file/${b.id}.pdf`, f, { compression: 'STORE' });
  }
  z.file('notlar.json', JSON.stringify([...S.marks.values()].map(({ synced, ...m }) => m))); z.file('istatistik.json', JSON.stringify(exportState().stats)); z.file('defter.json', JSON.stringify(exportDefter())); z.file('okuyucu.txt', 'Okuyucu yedeği, sürüm 1');
  say('Sıkıştırılıyor', .95);
  return z.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } });
}
export async function restore(buf, say) {
  const z = await (await zipLib()).loadAsync(buf).catch(() => { throw new Error('Bu dosya açılamadı, yedek dosyası olmayabilir.'); }); if (!z.file('okuyucu.txt')) throw new Error('Bu dosya bir Okuyucu yedeği değil.');
  const ms = z.file(/^meta\/[a-z0-9]{4,40}\.json$/); let n = 0;
  for (const f of ms) {
    const id = f.name.slice(5, -5), m = JSON.parse(await f.async('text')), old = S.books.get(id), b = z.file(`body/${id}.json`); say(m.title, n++ / ms.length); if (!b) continue;
    const pos = old?.pos?.at > (m.pos?.at || 0) ? old.pos : m.pos;
    if (!old) { await local.put('body', id, JSON.parse(await b.async('text'))); const p = z.file(`file/${id}.pdf`); if (p) await local.put('file', id, await p.async('arraybuffer')); }
    const x = { ...m, ...old, id, pos }; S.books.set(id, x); await local.put('meta', id, x);
  }
  const now = Date.now(), alive = (id, r) => { r.u ||= r.at || 1; if (gone[id] >= r.u) { delete gone[id]; r.u = now; } return r; }; // silinmiş not ve kişi yedekten bilerek geri isteniyor: şimdi yazılmış say, yoksa eşitleme yine siler
  const marks = {}; for (const m of JSON.parse(await z.file('notlar.json')?.async('text') || '[]')) marks[m.id] = alive(m.id, { ...m });
  const def = JSON.parse(await z.file('defter.json')?.async('text') || '{}'); for (const id in def.k) alive(id, def.k[id]);
  await importDefter(def);
  await importState({ marks, stats: JSON.parse(await z.file('istatistik.json')?.async('text') || '{}') }); changed('kitaplar'); wrote(); return ms.length;
}
