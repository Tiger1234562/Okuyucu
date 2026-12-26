// Eşitleme (isteğe bağlı): okuma yeri ve notlar, kullanıcının kendi GitHub hesabındaki gizli bir Gist'te birleşir.
// Kitap dosyaları gönderilmez. Kitabın kimliği dosyanın özetidir; aynı dosya iki cihazda da varsa yeri kendiliğinden tutar.
import * as D from './store.js';
import { learn } from './stats.js';

const NAME = 'Okuyucu eşitleme', FILE = 'okuyucu.json', FILE2 = 'defter.json', // kişiler ve seriler ayrı: henüz güncellenmemiş öbür cihaz okuyucu.json'u kendi bildiği alanlarla yeniden yazar
   API = 'https://api.github.com';
const ls = { get(k) { try { return localStorage.getItem(k) || ''; } catch { return ''; } }, set(k, v) { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch { } } };
export const G = { on: false, state: 'kapalı', at: 0, others: [], err: '' };
let token = '', gist = '', last = '', busy = false, again = false, timer, due = 0, changed = () => { };

async function gh(path, opt = {}, tag) {
  const r = await fetch(API + path, { cache: 'no-store', ...opt, headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json', ...(opt.body && { 'Content-Type': 'application/json' }), ...(tag?.v && { 'If-None-Match': tag.v }) } });
  if (r.status === 304) return null;
  if (r.status === 429 || r.status === 403 && (r.headers.get('x-ratelimit-remaining') === '0' || r.headers.has('retry-after') || /rate limit/i.test(await r.text().catch(() => '')))) throw new Error('GitHub kısa süreliğine yavaşlattı, birazdan yeniden denenecek.');
  if (r.status === 401 || r.status === 403) throw Object.assign(new Error('GitHub anahtarı geçersiz ya da gist izni yok.'), { auth: true });
  if (r.status === 404) throw Object.assign(new Error('Eşitleme dosyası bulunamadı.'), { gone: true });
  if (!r.ok) throw new Error('GitHub şu an yanıt vermiyor.');
  if (r.status === 204) return null; const j = await r.json(); if (tag) tag.new = r.headers.get('etag') || ''; return j;
}
async function find() {
  for (let p = 1; p <= 10; p++) { const l = await gh('/gists?per_page=100&page=' + p), g = l.find(x => x.description === NAME && x.files?.[FILE]); if (g) return g.id; if (l.length < 100) break; }
  return (await gh('/gists', { method: 'POST', body: JSON.stringify({ description: NAME, public: false, files: { [FILE]: { content: '{"v":1}' } } }) })).id;
}
const seen = { v: '', id: '', t: null, o: {}, n: 0, off: false }; // son görülen Gist: değişmediyse GitHub 304 der, dosya yeniden inmez
async function keepSeen(j, tag) {
  const l = j.files || {}, t = [];
  for (const n of [FILE, FILE2]) { const f = l[n]; if (f?.truncated) { const r = await fetch(f.raw_url, { cache: 'no-store' }); if (!r.ok) throw new Error('GitHub şu an yanıt vermiyor.'); t.push(await r.text()); } else t.push(f ? f.content : ''); }
  seen.id = gist; seen.t = t; seen.n++; seen.v = seen.off ? '' : tag.new || '';
  seen.o = {}; for (const n in l) if (n !== FILE && n !== FILE2) seen.o[n] = l[n].content;
}
async function pull() {
  const url = '/gists/' + gist, tag = { v: seen.id === gist ? seen.v : '' }; let j;
  try { j = await gh(url, {}, tag); } catch (e) { if (tag.v && e instanceof TypeError) { seen.off = true; seen.v = ''; } throw e; } // tarayıcı koşullu isteğe izin vermediyse bir daha deneme
  if (j) await keepSeen(j, tag);
}
async function read() {
  await pull();
  return seen.t.map(t => { if (!t) return {}; try { return JSON.parse(t) || {}; } catch { seen.v = ''; throw new Error('Eşitleme dosyası bozuk, üzerine yazmadım.'); } });
}
/** Kişiler ve seriler: daha yenisi kalır, silinen kişi silinmiş kalır. */
export function mergeDefter(a, b, del = {}) {
  const out = { v: 1, k: { ...a.k }, s: { ...a.s } };
  for (const p of ['k', 's']) for (const id in b[p]) if (!(out[p][id]?.u >= b[p][id].u)) out[p][id] = b[p][id];
  for (const id in out.k) if (del[id] >= out.k[id].u) delete out.k[id]; return out;
}

/** İki tarafı birleştirir: her yer ve not için daha yeni olan kalır, silinenler silinmiş kalır. */
export function merge(a, b) {
  const out = { v: 1, books: { ...a.books, ...b.books }, pos: { ...a.pos }, marks: { ...a.marks }, del: { ...a.del } };
  for (const k in b.pos) if (!(out.pos[k]?.at >= b.pos[k].at)) out.pos[k] = b.pos[k];
  for (const k in b.marks) if (!(out.marks[k]?.u >= b.marks[k].u)) out.marks[k] = b.marks[k];
  for (const k in b.del) out.del[k] = Math.max(out.del[k] || 0, b.del[k]);
  for (const k in out.del) { if (out.marks[k] && out.marks[k].u > out.del[k]) delete out.del[k]; else delete out.marks[k]; }
  const sum = r => Object.values(r?.b || {}).reduce((x, v) => x + (v?.[0] || 0), 0); out.stats = { ...a.stats }; // okuma süreleri: satırın uzun olanı
  for (const k in b.stats) if (sum(b.stats[k]) > sum(out.stats[k])) out.stats[k] = b.stats[k];
  return out;
}
const sorted = v => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map(k => [k, sorted(v[k])])) : v;
const json = v => JSON.stringify(sorted(v));

export async function sync() {
  if (!G.on || busy) { again = busy; return; }
  if (navigator.onLine === false) { G.state = 'çevrimdışı'; changed(); return; }
  busy = true; clearTimeout(timer); timer = 0; G.state = 'eşitleniyor'; changed();
  try {
    if (!gist) { gist = await find(); ls.set('ok.gist', gist); }
    const [far, far2] = await read(), all = merge(far, D.exportState()), files = {};
    await D.importState(all);
    const def = mergeDefter(far2, D.exportDefter(), all.del); await D.importDefter(def);
    if (json(all) !== json({ v: 1, books: {}, pos: {}, marks: {}, del: {}, stats: {}, ...far })) files[FILE] = { content: JSON.stringify(all) };
    if (json(def) !== json({ v: 1, k: {}, s: {}, ...far2 })) files[FILE2] = { content: JSON.stringify(def) };
    if (Object.keys(files).length) { const tag = {}; seen.v = ''; const j = await gh('/gists/' + gist, { method: 'PATCH', body: JSON.stringify({ files }) }, tag); if (j?.files) await keepSeen(j, tag).catch(() => { }); }
    G.state = 'eşit'; G.at = Date.now(); G.err = ''; for (const id in all.books) learn(id, all.books[id].t);
    G.others = Object.entries(all.books || {}).filter(([id]) => !D.S.books.has(id)).map(([id, b]) => ({ id, ...b, p: all.pos[id]?.p || 0 }));
  } catch (e) {
    if (e.gone) { gist = ''; ls.set('ok.gist', ''); again = !last; last = 'gone'; }
    G.err = e.message; G.state = e instanceof TypeError ? 'çevrimdışı' : 'hata';
  }
  busy = false; changed(); if (again) { again = false; kick(1500); }
}
/* --- cihazların birbirini bulması için aynı Gist'te küçük dosyalar (gonder.js) --- */
/** Gist'teki öbür dosyalar. Son bakıştan beri değişmediyse null; GitHub bunu kotadan saymaz. */
export async function box(tag) {
  if (!gist) return null;
  try { await pull(); } catch (e) { if (e instanceof TypeError) throw e; return null; }
  if (tag.n === seen.n) return null; tag.n = seen.n; const out = {};
  for (const n in seen.o) try { out[n] = JSON.parse(seen.o[n]); } catch { } return out;
}
export async function post(name, v) { // eşitleme aynı anda yazıyorsa GitHub geri çevirebilir: birkaç kez dene
  if (!gist) throw new Error('Eşitleme kapalı.');
  for (let i = 0; ; i++) try { return await gh('/gists/' + gist, { method: 'PATCH', body: JSON.stringify({ files: { [name]: v && { content: JSON.stringify(v) } } }) }); } catch (e) { if (i > 2 || e.auth || !v) throw e; await new Promise(r => setTimeout(r, 700 * (i + 1))); }
}
/* Şifreli kitap parçaları için geçici Gist'ler */
const TEMP = 'Okuyucu geçici parça';
export async function temp(files) { for (let i = 0; ; i++) try { return (await gh('/gists', { method: 'POST', body: JSON.stringify({ description: TEMP, public: false, files }) })).id; } catch (e) { if (i > 1 || e.auth) throw e; await new Promise(r => setTimeout(r, 1500 * (i + 1))); } }
export async function part(id) {
  if (!/^[a-z0-9]+$/i.test(id)) throw new Error('bozuk'); const f = (await gh('/gists/' + id)).files || {}, out = [];
  for (const n of Object.keys(f).sort()) out.push(f[n].truncated ? await (await fetch(f[n].raw_url, { cache: 'no-store' })).text() : f[n].content); return out;
}
export const drop = id => id !== gist && /^[a-z0-9]+$/i.test(id) ? gh('/gists/' + id, { method: 'DELETE' }) : Promise.resolve();
export async function sweep() { for (const g of await gh('/gists?per_page=100')) if (g.description === TEMP && Date.now() - Date.parse(g.created_at) > 36e5) await drop(g.id).catch(() => { }); }
/** Bir şey değişti: az sonra gönder. */
export function kick(ms = 6000) { if (!G.on) return; if (document.hidden) return sync(); const at = Date.now() + ms; if (timer && due <= at) return; clearTimeout(timer); due = at; timer = setTimeout(() => { timer = 0; sync(); }, ms); }

export async function connect(t) {
  token = t.trim(); gist = ''; G.on = true; G.err = '';
  await sync();
  if (G.state !== 'eşit') { const e = G.err; await disconnect(); throw new Error(G.state === 'çevrimdışı' ? 'İnternet bağlantısı yok.' : e); }
  await D.secret.set(token);
}
export async function disconnect() { token = gist = ''; G.on = false; G.state = 'kapalı'; G.others = []; ls.set('ok.gist', ''); clearTimeout(timer); timer = 0; await D.secret.set(''); changed(); }

export async function start(onChange) {
  changed = onChange; token = await D.secret.get(); gist = ls.get('ok.gist'); if (!token) return;
  G.on = true; sync();
}
addEventListener('online', () => sync());
document.addEventListener('visibilitychange', () => { if (!G.on) return; if (document.hidden) { if (timer) sync(); } else if (Date.now() - G.at > 15000) sync(); });
setInterval(() => { if (G.on && !document.hidden && Date.now() - G.at > 50000) sync(); }, 60000);
