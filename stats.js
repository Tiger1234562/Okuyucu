// Okuma süresi. Yalnız gerçekten okurken sayar:
// süre, bir sonraki hareketle (sayfa, kaydırma, tuş, dokunma) kesinleşir. 5 dakikadan uzun hareketsizlikte
// kitap açık unutulmuş sayılır ve o aradan yalnız 1 dakika yazılır. Ekran gizliyken sayaç durur.
// Kayıt: gün + cihaz başına bir satır {id, day, dev, b: {kitap: [saniye, karakter]}, h: {saat: saniye}}
// Her cihaz yalnız kendi satırlarını yazar; eşitlemede çakışma olmaz.
import { local, S, note as wrote } from './store.js';

const LIMIT = 300, FORGOT = 60;
const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { } };
const me = ls('ok.dev') || (() => { const v = Math.random().toString(36).slice(2, 8).padEnd(6, '0'); ls('ok.dev', v); return v; })();
export const rows = S.stats, names = (() => { try { return JSON.parse(ls('ok.names') || '{}'); } catch { return {}; } })();
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const learn = (id, t) => { if (t && names[id] !== t) { names[id] = t; ls('ok.names', JSON.stringify(names)); } };

let book = null, last = 0, dirty = null, saved = 0;
const total = r => Object.values(r.b).reduce((a, v) => a + v[0], 0);
function add(sec, chars, now) {
  const d = new Date(now), id = `${dayKey(d)}_${me}`; let r = rows.get(id);
  if (!r) { if (dirty) flush(); r = { id, day: dayKey(d), dev: me, b: {}, h: {} }; } else r = { ...r, b: { ...r.b }, h: { ...r.h } };
  const v = r.b[book] || [0, 0]; r.b[book] = [Math.round((v[0] + sec) * 10) / 10, v[1] + chars];
  const h = d.getHours(); r.h[h] = Math.round(((r.h[h] || 0) + sec) * 10) / 10; rows.set(id, r); dirty = r;
}
export function begin(id, title) { if (book) pause(); book = id; learn(id, title); last = Date.now(); }
/** Okur bir şey yaptı. chars: bu arada okunan karakter. */
export function touch(chars = 0) {
  if (!book) return; const now = Date.now(), gap = (now - last) / 1000; if (gap < 1 && !chars) return; last = now;
  add(gap < 0 ? 0 : gap > LIMIT ? FORGOT : gap, chars, now); if (now - saved > 30000) flush();
}
export function pause() { if (!book) return; touch(); book = null; flush(); }
export function flush() { if (!dirty) return; const r = dirty; dirty = null; saved = Date.now(); local.put('stats', r.id, r).catch(() => { }); wrote.stat?.(r); }

/* --- özetler --- */
export function perBook() {
  const o = {}; for (const r of rows.values()) for (const id in r.b) { const x = o[id] ||= { id, s: 0, n: 0, days: new Set(), last: '' }; x.s += r.b[id][0]; x.n += r.b[id][1]; if (r.b[id][0] >= 60) x.days.add(r.day); if (r.day > x.last) x.last = r.day; }
  return o;
}
export const ofBook = id => perBook()[id] || { id, s: 0, n: 0, days: new Set(), last: '' };
export function perDay() { const o = {}; for (const r of rows.values()) { const d = o[r.day] ||= { s: 0, b: {} }; for (const id in r.b) { d.s += r.b[id][0]; d.b[id] = (d.b[id] || 0) + r.b[id][0]; } } return o; }
export function hours() { const h = Array(24).fill(0); for (const r of rows.values()) for (const k in r.h) h[k] += r.h[k]; return h; }
/** Üst üste okunan gün. Bugün henüz okunmadıysa seri dünden sayılır, bozulmuş görünmez. */
export function streak(days = perDay()) { const d = new Date(); let n = 0; if (!(days[dayKey(d)]?.s >= 60)) d.setDate(d.getDate() - 1); while (days[dayKey(d)]?.s >= 60) { n++; d.setDate(d.getDate() - 1); } return n; }
/** Karakter / dakika: önce bu kitaptaki, yeterli veri yoksa genel, o da yoksa ortalama okur hızı. */
export function speed(id) {
  const all = perBook(), ok = x => x && x.s > 600 && x.n > 3000, cap = v => Math.max(300, Math.min(4000, v)); if (ok(all[id])) return cap(all[id].n / all[id].s * 60);
  const t = Object.values(all).reduce((a, x) => ({ s: a.s + x.s, n: a.n + x.n }), { s: 0, n: 0 }); return ok(t) ? cap(t.n / t.s * 60) : 1150;
}
const valid = (id, r) => /^\d{4}-\d\d-\d\d_[a-z0-9]{4,12}$/.test(id) && r && typeof r.b === 'object' && Object.entries(r.b).every(([k, v]) => /^[a-z0-9]{4,40}$/.test(k) && Array.isArray(v) && v.every(Number.isFinite));
/** Başka cihazdan ya da yedekten gelen satırlar: aynı satırın süresi uzun olanı kalır. */
export async function merge(far) {
  let n = 0; for (const id in far || {}) { const r = far[id]; if (!valid(id, r)) continue; const m = rows.get(id); if (m && total(m) >= total(r)) continue; const x = { id, day: id.slice(0, 10), dev: id.slice(11), b: r.b, h: r.h || {} }; rows.set(id, x); await local.put('stats', id, x); n++; }
  return n;
}
export { total };
