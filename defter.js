// Karakter defteri ve seriler: ekrandan bağımsız işler. İsimleri kitabın metninden bulur, seriyi künyeden ya da addan tanır.
import { low } from './text.js';

export const keyOf = s => low(String(s || '')).replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/* ---------- Seriler ---------- */
const NO = '(\\d{1,3}(?:[.,]\\d)?)', KIND = '(?:#|no\\.?|cilt|kitap|book|vol\\.?|volume|band|teil)', num = s => parseFloat(String(s).replace(',', '.'));
const PAREN = new RegExp(`^.+?\\s*[(\\[]\\s*(\\p{L}.*?)[\\s,:-]*${KIND}?\\s*${NO}\\.?\\s*(?:kitap|cilt|book)?\\s*[)\\]]\\s*$`, 'iu');
const WORD = new RegExp(`^(.*?\\p{L}.*?)\\s*[-–—:,]?\\s*(?:${KIND}\\s*${NO}|${NO}\\.\\s*(?:kitap|cilt))\\b\\s*(?:[-–—:].*)?$`, 'iu');
const BARE = new RegExp(`^(.*?\\p{L}.*?)\\s+(\\d{1,2})(?:\\s*[-–—:]\\s*\\p{L}.*)?$`, 'u');
const tidy = s => s.replace(/[\s,:–—-]+$/, '').replace(/^(.*\S)\s+(?:serisi|series|serie|reihe|saga|sage)$/iu, '$1').trim();
/** Kitap adından seri: {s, i, weak}. weak: yalnız sayı var ("Dune 2"); aynı adda başka kitap yoksa seri sayılmaz. */
const memo = f => { const m = new Map(); return t => { if (!m.has(t)) { if (m.size > 3000) m.clear(); m.set(t, f(t)); } return m.get(t); }; }; // kitaplık her çizimde sorar
export function guess(title) {
  const t = String(title || '').trim(); let m;
  if ((m = PAREN.exec(t))) return { s: tidy(m[1]), i: num(m[2]) };
  if ((m = WORD.exec(t))) return { s: tidy(m[1]), i: num(m[2] ?? m[3]) };
  if ((m = BARE.exec(t))) return { s: tidy(m[1]), i: num(m[2]), weak: true };
  return null;
}
const guessM = memo(guess), keyM = memo(keyOf);
/** Bütün kitapların serisi: Map kimlik → {s, i, k}. set: elle verilenler {kimlik: {s, i}}; boş s "seri değil" demektir. */
export function series(books, set = {}) {
  const out = new Map(), weak = [], names = new Map();
  for (const b of books) {
    const e = set[b.id], g = e ? (e.s ? e : null) : b.seri?.s ? b.seri : guessM(b.title); if (!g) continue;
    const x = { s: g.s, i: Number.isFinite(g.i) ? g.i : null, k: keyM(g.s) }; if (!x.k) continue; if (g.weak) weak.push([b, x]); else { out.set(b.id, x); if (!names.has(x.k)) names.set(x.k, x.s); }
  }
  const n = {}; for (const [, x] of weak) n[x.k] = (n[x.k] || 0) + 1;
  const byTitle = new Map(); if (weak.length) for (const o of books) if (!set[o.id] && !out.has(o.id) && !byTitle.has(keyM(o.title))) byTitle.set(keyM(o.title), o); // "Dune" + "Dune 2": ilk kitap numarasız
  for (const [b, x] of weak) { let first = byTitle.get(x.k); if (first === b || out.has(first?.id)) first = null; if (names.has(x.k) || n[x.k] > 1 || first) { out.set(b.id, x); if (first) out.set(first.id, { s: x.s, i: 1, k: x.k }); if (!names.has(x.k)) names.set(x.k, x.s); } }
  for (const x of out.values()) x.s = names.get(x.k) || x.s; // aynı seri tek yazımla görünsün
  return out;
}
export const inOrder = of => (a, b) => (of.get(a.id)?.i ?? 1e6) - (of.get(b.id)?.i ?? 1e6) || a.title.localeCompare(b.title, 'tr', { numeric: true });

/* ---------- İsimler ---------- */
const SKIP = new Set('pazartesi salı çarşamba perşembe cuma cumartesi pazar ocak şubat mart nisan mayıs haziran temmuz ağustos eylül ekim kasım aralık türkçe ingilizce almanca bay bayan bölüm kısım kitap cilt the and but mister mrs miss monday tuesday wednesday thursday friday saturday sunday january february march april june july august september october november december english'.split(' '));
/** Bir bölümün sayımı. starts: paragraf başları, end: okunan yer (sonrası sayılmaz). */
export function count(text, starts, end = text.length) {
  const t = text.slice(0, end), lo = low(t), up = new Map(), lc = new Map(), two = new Map(); let mid = 0, caps = 0, prev = null;
  const cuts = [...starts].filter(x => x > 0 && x < end).sort((a, b) => a - b); cuts.push(t.length); let from = 0;
  for (const to of cuts) { const part = t.slice(from, to), at = from; from = to; prev = null; // paragraflar metinde boşluksuz birleşir: "KöprüSelvi" tek kelime sanılmasın
  for (const m of part.matchAll(/\p{L}[\p{L}\p{N}]*(?:['’ʼ‘]\p{L}+)?/gu)) {
    let w = m[0], o = at + m.index; const cut = [...w].length > 1 ? w.search(/['’ʼ‘]/) : -1, ap = cut > 0; if (ap) w = w.slice(0, cut); const k = lo.slice(o, o + w.length);
    const cap = w[0] !== lo[o] && /\p{Lu}/u.test(w[0]);
    let p = o - 1; while (p >= 0 && /[\s"'“”‘’«»()\[\]*]/.test(t[p]) && !starts.has(p + 1)) p--; const first = p < 0 || starts.has(p + 1) || /[.!?…:;—–-]/.test(t[p]); // cümle başındaki büyük harf isim olduğunu göstermez
    if (!first) { mid++; if (cap) caps++; }
    if (!cap) { lc.set(k, (lc.get(k) || 0) + 1); prev = null; continue; }
    if (w.length < 3 || w.length > 3 && w === w.toLocaleUpperCase('tr') || SKIP.has(k)) { prev = null; continue; }
    const x = up.get(k) || { ad: w, n: 0, sure: 0, a: o, z: 0 }; x.n++; if (!first || ap) x.sure++; x.z = o; up.set(k, x);
    if (prev && prev.end + 1 === o && t[prev.end] === ' ' && !first) { const q = prev.k + ' ' + k, y = two.get(q) || { ad: prev.ad + ' ' + w, n: 0, a: prev.o, z: 0 }; y.n++; y.z = prev.o; two.set(q, y); }
    prev = ap ? null : { k, ad: w, o, end: o + w.length };
  } }
  return { up, lc, two, mid, caps };
}
/** Bölüm sayımlarından isimler, çok geçenden aza: [{ad, k, n, a: [bölüm, konum], z: [bölüm, konum]}] */
export function names(counts) {
  const up = new Map(), lc = new Map(), two = new Map(); let mid = 0, caps = 0;
  const join = (to, from, c) => { for (const [k, x] of from) { const y = to.get(k); if (y) { y.n += x.n; y.sure += x.sure || 0; y.z = [c, x.z]; } else to.set(k, { ad: x.ad, k, n: x.n, sure: x.sure || 0, a: [c, x.a], z: [c, x.z] }); } };
  counts.forEach((q, c) => { join(up, q.up, c); join(two, q.two, c); for (const [k, n] of q.lc) lc.set(k, (lc.get(k) || 0) + n); mid += q.mid; caps += q.caps; });
  if (mid > 200 && caps / mid > .1) return []; // Almanca gibi bütün isimleri büyük yazan diller: ayırt edilemez, yanlış liste göstermektense boş
  const out = [], eaten = new Set();
  for (const [k, x] of two) { const [a, b] = k.split(' ').map(w => up.get(w)); if (!a || !b || x.n < 3) continue; const A = x.n >= a.n * .6 || (lc.get(a.k) || 0) > a.n, B = x.n >= b.n * .6; if (B) eaten.add(b.k); if (A) { eaten.add(a.k); if (B || (lc.get(b.k) || 0) > b.n * .25) out.push({ ...x, k }); } } // "Birinci Pençe" tek ad, "Talos Valcoran" Talos'un içinde
  for (const [k, x] of up) if (!eaten.has(k) && x.n >= 3 && x.sure >= 2 && x.sure >= x.n * .15 && (lc.get(k) || 0) <= x.n * .25) out.push(x);
  return out.sort((p, q) => q.n - p.n);
}
