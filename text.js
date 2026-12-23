// Kitap metni üzerinde çalışan, ekrandan bağımsız işler: kelime kökü, geçtiği yerler, cümle bulma, yerinde düzeltme.
export const low = s => s.replace(/İ/g, 'i').toLocaleLowerCase('tr').replace(/[’‘ʼ]/g, "'").replace(/[“”]/g, '"'); // uzunluk değişmez
const L = /[\p{L}\p{N}]/u;
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/* ---------- Kim bu ---------- */
/** Aramada kullanılacak gövde: "Talos’un" → "talos". Kesme yoksa bilinen terimlere, sonra kitaptaki kısa biçimlere bakar. */
export function stem(word, terms = [], freq = null) {
  let w = low(word).replace(/\s+/g, ' ').trim().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}']+$/gu, '');
  w = w.replace(/'[\p{L}]{0,8}$/u, ''); if (!w) return '';
  const t = terms.filter(x => x.length >= 3 && (w === x || (w.startsWith(x) && w.length - x.length <= 7 && x.length >= 4))).sort((a, b) => b.length - a.length)[0]; if (t) return t;
  if (!freq || /\s/.test(w) || w.length < 6) return w;
  let best = w, n = freq.get(w) || 0; for (let k = w.length - 1; k >= Math.max(4, w.length - 5); k--) { const c = freq.get(w.slice(0, k)) || 0; if (c > n * 1.5 && c > 1) { best = w.slice(0, k); n = c; } } return best;
}
/** Kelime sıklıkları (küçük harfle, kesme öncesi). */
export function frequency(texts) { const f = new Map(); for (const t of texts) for (const m of low(t).matchAll(/[\p{L}\p{N}]+/gu)) f.set(m[0], (f.get(m[0]) || 0) + 1); return f; }
/** Metinde geçtiği yerler. Kelime başında aranır; ek alabilir ("servitor" → "servitorlar") ama başka kelimenin içinden çıkmaz. */
export function places(text, base, end = text.length, starts = null) { // starts: paragraf başları; textContent paragrafları boşluksuz birleştirir
  const t = low(text), out = []; if (!base) return out; const free = base.length >= 5;
  for (let i = t.indexOf(base); i >= 0 && i < end; i = t.indexOf(base, i + base.length)) {
    if (i && L.test(t[i - 1]) && !starts?.has(i)) continue;
    let e = i + base.length; if (e < t.length && L.test(t[e]) && !starts?.has(e)) { let k = e; while (k < t.length && L.test(t[k]) && !starts?.has(k)) k++; if (!free || k - e > 7) continue; e = k; } out.push([i, e]);
  }
  return out;
}
/** Paragraf, başlık ve maddelerin metin içindeki başlangıçları. */
export function blocks(root) { const s = new Set([0]); let n = 0; const go = e => { for (const k of e.childNodes) { if (k.nodeType === 3) { n += k.length; continue; } if (k.nodeType !== 1) continue; const b = /^(P|H[1-6]|LI|DIV|BLOCKQUOTE|SECTION|TR|TD|TH|BR|HR|FIGCAPTION|DT|DD|PRE)$/.test(k.tagName); if (b) s.add(n); go(k); if (b) s.add(n); } }; go(root); return s; }
/** o konumunu içeren paragrafın sınırları. */
export function around(starts, o, len) { let a = 0, z = len; for (const p of starts) { if (p <= o && p > a) a = p; if (p > o && p < z) z = p; } return [a, z]; }
/** Dipnotun açıkladığı terim: "<strong>Sancak:</strong> Geminin…" → "sancak". */
export const termOf = html => { const m = /^(?:<p>)?\s*<strong>(.{2,60}?):?\s*<\/strong>/.exec(html || ''); return m ? low(m[1].replace(/<[^>]+>/g, '')).replace(/[:\s]+$/, '').trim() : ''; };
/** Birçok terimi tek geçişte arayan düzenli ifade (uzun olan önce). */
export const anyOf = terms => { const l = [...new Set(terms)].filter(t => t.length >= 4).sort((a, b) => b.length - a.length); return l.length ? new RegExp(`(?<![\\p{L}\\p{N}])(${l.map(esc).join('|')})(?:(?![\\p{L}\\p{N}])|\\p{L}{1,6}(?![\\p{L}\\p{N}]))`, 'gu') : null; };

/* ---------- Yerinde düzeltme ---------- */
/** Seçimin içinde bulunduğu cümle(ler). a–z: paragrafın sınırları. */
export function sentence(text, s, e, a = 0, z = text.length) {
  let i = s, j = e; const end = /[.!?…]/, close = /[”"’')\]»\d]/;
  for (let k = s - 1; k >= a; k--) { if (text[k] === ' ' ) { let p = k - 1; while (p >= a && close.test(text[p])) p--; if (p >= a && end.test(text[p]) && !/[a-zçğıöşü]/.test(text[k + 1] || '')) { i = k + 1; break; } } if (k === a) i = a; }
  if (s === a) i = a;
  for (let k = Math.max(s, e - 1); k <= z; k++) { if (k === z) { j = z; break; } if (end.test(text[k])) { let p = k + 1; while (p < z && (end.test(text[p]) || close.test(text[p]))) p++; if (p >= e && (p === z || (text[p] === ' ' && !/[a-zçğıöşü]/.test(text[p + 1] || '')))) { j = p; break; } } }
  return j - i > 1500 ? [s, e] : [i, j];
}
const words = s => s.match(/[\p{L}\p{N}]+|\s+|[^\p{L}\p{N}\s]/gu) || [];
/** Kelime kelime fark: yalnız değişen yerler, böylece aradaki italikler ve dipnot numaraları yerinde kalır. [{s, e, to}] */
export function diff(from, to) {
  let A = words(from), B = words(to), p = 0; while (p < A.length && p < B.length && A[p] === B[p]) p++;
  let q = 0; while (q < A.length - p && q < B.length - p && A[A.length - 1 - q] === B[B.length - 1 - q]) q++;
  const at = A.slice(0, p).join('').length; A = A.slice(p, A.length - q); B = B.slice(p, B.length - q); if (!A.length && !B.length) return [];
  if (A.length * B.length > 250000) return [{ s: at, e: at + A.join('').length, to: B.join('') }];
  const n = A.length, m = B.length, D = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) D[i][j] = A[i] === B[j] ? D[i + 1][j + 1] + 1 : Math.max(D[i + 1][j], D[i][j + 1]);
  const out = []; let i = 0, j = 0, o = at, cur = null;
  while (i < n || j < m) {
    if (i < n && j < m && A[i] === B[j]) { o += A[i].length; i++; j++; cur = null; continue; }
    if (!cur) out.push(cur = { s: o, e: o, to: '' });
    if (j < m && (i >= n || D[i][j + 1] >= D[i + 1][j])) cur.to += B[j++]; else { o += A[i++].length; cur.e = o; }
  }
  return out;
}
/** `from` metninin `near`'a en yakın geçtiği yer; bulunamazsa -1. */
export function nearest(text, from, near) { let best = -1; for (let i = text.indexOf(from); i >= 0; i = text.indexOf(from, i + 1)) { if (best < 0 || Math.abs(i - near) < Math.abs(best - near)) best = i; else break; } return best; }
/** Bölümün DOM'unda from → to. Yazı düğümlerini değiştirir, etiketlere dokunmaz. Değişen yerleri döner, yer bulunamazsa null. */
export function replaceIn(root, from, to, near) {
  const nodes = []; let n = 0; const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); while (w.nextNode()) { nodes.push([n, w.currentNode]); n += w.currentNode.length; }
  const at = nearest(root.textContent, from, near); if (at < 0) return null; const ops = diff(from, to).map(o => ({ s: o.s + at, e: o.e + at, to: o.to }));
  for (const o of [...ops].reverse()) {
    let put = o.to; const hit = nodes.filter(([a, t]) => o.s === o.e ? a < o.s && a + t.length >= o.s || (a === o.s && o.s === 0) : a < o.e && a + t.length > o.s); if (!hit.length && nodes.length) hit.push(nodes[0]);
    const len = new Map(hit.map(([, t]) => [t, t.length]));
    for (const [a, t] of hit) { const x = Math.max(0, o.s - a), y = Math.min(len.get(t), o.e - a); t.data = t.data.slice(0, x) + put + t.data.slice(Math.max(x, y)); put = ''; }
  }
  return { at, ops };
}
/** Eski konumu yenisine taşır. */
export function shift(pos, ops) { let d = 0; for (const o of ops) { if (pos >= o.e) d += o.to.length - (o.e - o.s); else if (pos > o.s) return o.s + d; } return pos + d; }
const plain = s => s.replace(/[\s\d]+/g, '');
/** Düzeltme sonrası kaymış vurguyu metnine göre yerine oturtur. */
export function heal(text, m) {
  if (m.e <= m.s || !m.t || plain(text.slice(m.s, m.e)).startsWith(plain(m.t).slice(0, 40)) ) return m;
  const key = m.t.split(/[\n\d]/)[0].slice(0, 32).trim(); if (key.length < 4) return m; const i = nearest(text, key, m.s); return i < 0 ? m : { ...m, s: i, e: Math.min(text.length, i + m.e - m.s) };
}
