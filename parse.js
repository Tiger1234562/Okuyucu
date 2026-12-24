// Kitap dosyalarını tek bir iç biçime çevirir:
// {title, author, chapters:[{t,h,n}], toc:[{t,c,g,d}], notes:{id:html}, imgs:{id:dataURL}, cover, pages:[[bölüm,konum]]}
// h: temizlenmiş HTML, n: bölümün metin uzunluğu (konumlar karakter sayısıyla tutulur)

import { zipLib } from './store.js';

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');

/* ---------- HTML temizleyici: yalnız izinli etiketler kalır ---------- */
const OK = new Set('p h1 h2 h3 h4 h5 h6 em i b strong u s small sup sub br hr blockquote ul ol li dl dt dd table thead tbody tr td th figure figcaption img a span div pre code ruby rt rp cite q'.split(' '));
const DROP = new Set('script style head title link meta iframe object embed form input button select textarea audio video canvas template noscript math'.split(' '));
const BOX = new Set('body section article main div blockquote ul ol dl table thead tbody tr figure header footer aside nav'.split(' '));
const DATA = ['id', 'g', 'n', 'i', 'al', 'gap'];

export function clean(root, hook) {
  const out = document.createDocumentFragment();
  const walk = (from, to, pre) => {
    for (const k of from.childNodes) {
      if (k.nodeType === 3 || k.nodeType === 4) {
        const t = pre ? k.data : k.data.replace(/[ \t\r\n\f]+/g, ' ');
        if (!t || (!pre && t === ' ' && BOX.has((from.localName || 'body').toLowerCase()))) continue;
        to.append(document.createTextNode(t));
        continue;
      }
      if (k.nodeType !== 1) continue;
      const name = k.localName.toLowerCase();
      if (DROP.has(name)) continue;
      const got = hook?.(k, name);
      if (got === false) continue;
      if (got?.nodeType) { to.append(got); continue; }
      if (!OK.has(name)) { walk(k, to, pre); continue; }
      const e = document.createElement(name);
      for (const d of DATA) { const v = k.getAttribute('data-' + d); if (v != null) e.setAttribute('data-' + d, v); }
      if (name === 'td' || name === 'th') for (const a of ['colspan', 'rowspan']) if (/^\d{1,3}$/.test(k.getAttribute(a) || '')) e.setAttribute(a, k.getAttribute(a));
      if (name === 'a' && /^https:\/\//.test(k.getAttribute('href') || '')) { e.href = k.getAttribute('href'); e.target = '_blank'; e.rel = 'noopener'; }
      if (/text-align:\s*(center|right)/i.test(k.getAttribute('style') || '')) e.dataset.al = RegExp.$1[0].toLowerCase();
      if (got) for (const a in got) e.setAttribute(a, got[a]);
      to.append(e);
      walk(k, e, pre || name === 'pre');
    }
  };
  walk(root, out, false);
  return out;
}
const toHTML = frag => { const d = document.createElement('div'); d.append(frag); return [d.innerHTML, d.textContent.length]; };
export const parseHTML = h => new DOMParser().parseFromString(h, 'text/html').body;

// Çok uzun bölümler telefonu yavaşlatır; blok sınırından böl.
function pushChapter(book, title, html, len) {
  const MAX = 140000;
  if (len <= MAX) { if (html) book.chapters.push({ t: title, h: html, n: len }); return; }
  let body = parseHTML(html);
  while (body.children.length === 1 && body.firstElementChild.children.length > 1) body = body.firstElementChild;
  let buf = '', n = 0, part = 0;
  const flush = () => { if (buf) book.chapters.push({ t: part++ ? `${title} (${part})` : title, h: buf, n }); buf = ''; n = 0; };
  for (const k of [...body.childNodes]) {
    const L = k.textContent.length;
    if (n && n + L > MAX * .7) flush();
    buf += k.outerHTML ?? esc(k.data); n += L;
  }
  flush();
}

const dataURL = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(r.error); r.readAsDataURL(blob); });

async function shrink(blob, max, q = .8) {
  const bmp = await createImageBitmap(blob);
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = Math.max(1, bmp.width * k | 0); c.height = Math.max(1, bmp.height * k | 0);
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close(); const out = c.toDataURL('image/jpeg', q); c.width = c.height = 0; return out; // resimli kitapta telefonun belleği dolmasın
}

/* ---------- EPUB ---------- */
async function epub(buf, say) {
  const zip = await (await zipLib()).loadAsync(buf).catch(() => { throw new Error('Bu EPUB açılamadı, dosya bozuk olabilir.'); });
  const xml = (s, type = 'application/xml') => { const d = new DOMParser().parseFromString(s, type); return d.querySelector('parsererror') ? null : d; };
  const file = p => zip.file(p) || zip.file(decodeURIComponent(p));
  const resolve = (base, href) => {
    const parts = base.split('/').slice(0, -1);
    for (const s of href.split('/')) { if (s === '..') parts.pop(); else if (s && s !== '.') parts.push(s); }
    try { return decodeURIComponent(parts.join('/')); } catch { return parts.join('/'); }
  };
  const all = (d, n) => [...d.getElementsByTagNameNS('*', n)];
  const cont = xml(await zip.file('META-INF/container.xml')?.async('text') || '');
  const opfPath = cont && all(cont, 'rootfile')[0]?.getAttribute('full-path');
  const opf = opfPath && xml(await file(opfPath)?.async('text') || '');
  if (!opf) throw new Error('Bu EPUB bozuk görünüyor, içindekiler dosyası okunamadı.');
  if (zip.file('META-INF/encryption.xml') && /content-key|adept|#aes\d+-cbc/i.test(await zip.file('META-INF/encryption.xml').async('text')) && zip.file('META-INF/rights.xml'))
    throw new Error('Bu EPUB kopya korumalı (DRM), açılamıyor.');

  const book = { title: all(opf, 'title')[0]?.textContent.trim(), author: all(opf, 'creator').map(e => e.textContent.trim()).join(', '), chapters: [], toc: [], notes: {}, imgs: {} };
  const metas = all(opf, 'meta'), val = m => (m?.getAttribute('content') || m?.textContent || '').trim(), col = metas.find(m => m.getAttribute('property') === 'belongs-to-collection' && !metas.some(x => x.getAttribute('refines') === '#' + m.id && x.getAttribute('property') === 'collection-type' && val(x) !== 'series'));
  const ser = val(metas.find(m => m.getAttribute('name') === 'calibre:series')) || val(col), no = parseFloat(val(metas.find(m => m.getAttribute('name') === 'calibre:series_index')) || (col?.id && val(metas.find(m => m.getAttribute('refines') === '#' + col.id && m.getAttribute('property') === 'group-position'))));
  if (ser) book.seri = { s: ser.slice(0, 80), i: Number.isFinite(no) ? no : null };
  const man = {}; for (const i of all(opf, 'item')) man[i.getAttribute('id')] = { p: resolve(opfPath, i.getAttribute('href') || ''), type: i.getAttribute('media-type') || '', prop: i.getAttribute('properties') || '' };
  const spine = all(opf, 'itemref').map(r => man[r.getAttribute('idref')]).filter(Boolean);
  const idx = {}; spine.forEach((s, i) => idx[s.p] ??= i);
  const typeOf = p => Object.values(man).find(m => m.p === p)?.type || 'image/' + ({ jpg: 'jpeg', svg: 'svg+xml' }[p.split('.').pop().toLowerCase()] || p.split('.').pop().toLowerCase());

  const docs = [];
  for (const s of spine) {
    const raw = await file(s.p)?.async('text') || '';
    docs.push(xml(raw, 'application/xhtml+xml') || new DOMParser().parseFromString(raw, 'text/html'));
  }
  const imgIds = {}, todo = [];
  const img = p => { if (!imgIds[p]) { imgIds[p] = 'g' + todo.length; todo.push(p); } return imgIds[p]; };
  const et = e => (e.getAttribute('epub:type') || '') + ' ' + (e.getAttribute('role') || '');
  const target = (base, href) => {
    const [f, frag = ''] = href.split('#');
    const i = f ? idx[resolve(base, f)] : idx[base];
    return i == null ? null : { i, frag };
  };
  const plain = e => toHTML(clean(e, (k, n) => n === 'a' ? (/^[\s\[\]()\d*†‡↩↑←^]*$/.test(k.textContent) ? false : null) : n === 'img' ? false : null));

  for (let i = 0; i < spine.length; i++) {
    say(`Bölümler okunuyor`, i / spine.length);
    const body = docs[i].body || docs[i].getElementsByTagName('body')[0]; if (!body) continue;
    const frag = clean(body, (k, name) => {
      const add = {};
      if (name === 'aside' && /footnote|endnote|rearnote/.test(et(k))) return false;
      if (name === 'img' || name === 'image') {
        const src = k.getAttribute('src') || k.getAttribute('xlink:href') || k.getAttribute('href') || '';
        if (!src || /^(https?|data):/.test(src)) return false;
        const e = document.createElement('img'); e.dataset.i = img(resolve(spine[i].p, src)); return e;
      }
      const id = k.getAttribute('id') || k.getAttribute('name'); if (id) add['data-id'] = i + '-' + id;
      if (name === 'a') {
        const href = k.getAttribute('href') || '', t = href && !/^[a-z]+:/i.test(href) && target(spine[i].p, href);
        if (t) {
          let frag = t.frag; try { frag = decodeURIComponent(frag); } catch { } const el = frag && docs[t.i].getElementById(frag);
          const ref = /noteref/.test(et(k)) || /^\s*[\[(]?(\d{1,3}|[*†‡]+)[\])]?\s*$/.test(k.textContent);
          if (ref && el) {
            const box = el.closest('aside,li,dd') || (/^(p|div|li|aside|dd|section)$/i.test(el.localName) ? el : el.closest('p,div')) || el;
            const [h, n] = plain(box);
            if (n && n < 6000 && !box.contains(k)) { const key = t.i + '-' + t.frag; book.notes[key] = h.replace(/^((?:<[^>]+>)*)[\s.\])}:]+/, '$1'); add['data-n'] = key; }
          }
          if (!add['data-n']) add['data-g'] = t.i + '-' + t.frag;
        }
      }
      return add;
    });
    const mark = document.createElement('span'); mark.dataset.id = i + '-'; frag.prepend(mark);
    const [h, n] = toHTML(frag);
    const head = body.querySelector('h1,h2,h3')?.textContent.replace(/\s+/g, ' ').trim();
    if (n || /<img/.test(h)) pushChapter(book, head || '', h, n);
  }

  // İçindekiler: önce EPUB 3 nav, yoksa NCX
  const nav = Object.values(man).find(m => /\bnav\b/.test(m.prop)), ncx = Object.values(man).find(m => /ncx/.test(m.type));
  const add = (t, base, href, d) => { const g = href && target(base, href); if (t && g) book.toc.push({ t: t.replace(/\s+/g, ' ').trim().slice(0, 200), g: g.i + '-' + g.frag, d }); };
  if (nav && file(nav.p)) {
    const raw = await file(nav.p).async('text'), d = xml(raw, 'application/xhtml+xml') || parseHTML(raw).ownerDocument;
    const el = [...d.getElementsByTagName('nav')].find(n => /toc/.test(et(n))) || d.getElementsByTagName('nav')[0];
    const go = (ol, depth) => { for (const li of ol?.children || []) { const a = [...li.children].find(c => c.localName === 'a'); if (a) add(a.textContent, nav.p, a.getAttribute('href'), depth); go([...li.children].find(c => c.localName === 'ol'), depth + 1); } };
    go(el?.getElementsByTagName('ol')[0], 0);
  }
  if (!book.toc.length && ncx && file(ncx.p)) {
    const d = xml(await file(ncx.p).async('text'));
    const go = (n, depth) => { for (const p of n.children) if (p.localName === 'navPoint') { const c = [...p.children]; add(c.find(e => e.localName === 'navLabel')?.textContent || '', ncx.p, c.find(e => e.localName === 'content')?.getAttribute('src'), depth); go(p, depth + 1); } };
    const m = d && all(d, 'navMap')[0]; if (m) go(m, 0);
  }
  if (!book.chapters.length) throw new Error('Kitapta okunacak bölüm bulunamadı.');
  for (const t of book.toc) { // her başlığın hangi bölümde olduğunu bul
    let c = book.chapters.findIndex(x => x.h.includes(`data-id="${esc(t.g)}"`));
    if (c < 0) c = book.chapters.findIndex(x => x.h.includes(`data-id="${t.g.split('-')[0]}-"`));
    t.c = Math.max(0, c);
    if (!book.chapters[t.c]?.named) { book.chapters[t.c].t = t.t; book.chapters[t.c].named = 1; }
  }
  book.chapters.forEach(c => delete c.named);

  const coverId = all(opf, 'meta').find(m => m.getAttribute('name') === 'cover')?.getAttribute('content');
  const cov = Object.values(man).find(m => /cover-image/.test(m.prop)) || man[coverId] || (todo[0] && /cover|kapak/i.test(todo[0]) && { p: todo[0] });
  try { if (cov && file(cov.p) && /image|undefined/.test(cov.type + '')) book.cover = await shrink(new Blob([await file(cov.p).async('arraybuffer')], { type: typeOf(cov.p) }), 480, .74); } catch { }
  for (let i = 0; i < todo.length; i++) {
    say('Görseller hazırlanıyor', i / todo.length);
    const f = file(todo[i]); if (!f) continue;
    const blob = new Blob([await f.async('arraybuffer')], { type: typeOf(todo[i]) });
    try { book.imgs['g' + i] = blob.size > 250000 && !/svg|gif/.test(blob.type) ? await shrink(blob, 1500, .82) : await dataURL(blob); } catch { }
  }
  return book;
}

/* ---------- PDF: sayfa düzenini akan metne çevir ---------- */
const joinTags = h => { let p; do { p = h; h = h.replace(/<\/strong>(\s*)<strong>/g, '$1').replace(/<\/em>(\s*)<em>/g, '$1').replace(/<\/em><\/strong>(\s*)<strong><em>/g, '$1'); } while (h !== p); return h; };
let pdfjs;
export async function openPDF(buf) {
  if (!pdfjs) {
    pdfjs = await import('./lib/pdf.min.js');
    pdfjs.GlobalWorkerOptions.workerSrc = new URL('./lib/pdf.worker.min.js', import.meta.url).href;
  }
  try { return await pdfjs.getDocument({ data: new Uint8Array(buf.slice(0)), isEvalSupported: false }).promise; }
  catch (e) { throw new Error(e?.name === 'PasswordException' ? 'Bu PDF şifreli, açılamıyor.' : 'Bu PDF okunamadı. Dosya bozuk olabilir.'); }
}
async function pageImage(doc, n, w, q) {
  const p = await doc.getPage(n), v0 = p.getViewport({ scale: 1 }), vp = p.getViewport({ scale: w / v0.width });
  const c = document.createElement('canvas'); c.width = vp.width | 0; c.height = vp.height | 0;
  await p.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
  const out = c.toDataURL('image/jpeg', q); c.width = c.height = 0; return out;
}

async function pdf(buf, say, fname) {
  const doc = await openPDF(buf), N = doc.numPages;
  const info = (await doc.getMetadata().catch(() => null))?.info || {};
  const junk = /untitled|microsoft word|\.(docx?|pdf|indd)$|^\(?anonymous|unspecified/i;
  const book = { title: info.Title && !junk.test(info.Title) ? info.Title.trim() : fname, author: info.Author && !junk.test(info.Author) ? info.Author.trim() : '', chapters: [], toc: [], notes: {}, imgs: {}, pages: [], pdf: N };

  // 1) Satırları topla
  const fonts = {}, sizes = {}, pages = [];
  for (let n = 1; n <= N; n++) {
    if (n % 4 === 1) say(`PDF okunuyor, sayfa ${n} / ${N}`, n / N * .9);
    const pg = await doc.getPage(n), tc = await pg.getTextContent(), [vx, , vX, vY] = pg.view;
    if (tc.items.some(i => i.fontName && !(i.fontName in fonts))) {
      await pg.getOperatorList().catch(() => 0);
      for (const i of tc.items) if (i.fontName && !(i.fontName in fonts)) {
        let f = {}; try { f = pg.commonObjs.get(i.fontName) || {}; } catch { }
        fonts[i.fontName] = { b: f.bold || f.black || /bold|black|heavy|semibold/i.test(f.name || ''), i: f.italic || /ital|obliq/i.test(f.name || '') };
      }
    }
    const lines = []; let L = null;
    for (const it of tc.items) {
      if (!it.str) continue;
      const [a, b, , , x, y] = it.transform, size = Math.hypot(a, b) || it.height || 1, blank = !it.str.trim();
      if (Math.abs(b) > Math.abs(a)) continue; // dikey yazı
      if (L && Math.abs(y - L.y) < .5 * Math.max(size, L.size) && x >= L.x1 - size) {
        const gap = x - L.x1, last = L.runs.at(-1);
        if (blank) { if (last && !/\s$/.test(last.t)) last.t += ' '; L.x1 = Math.max(L.x1, x); continue; }
        if (gap > .18 * size && last && !/\s$/.test(last.t) && !/^\s/.test(it.str)) last.t += ' ';
        if (size > L.size * 1.15) { L.size = size; L.y = y; }
      } else { if (blank) continue; lines.push(L = { y, x0: x, x1: x, size, runs: [], p: n }); }
      const f = fonts[it.fontName] || {};
      L.runs.push({ t: it.str, b: f.b, i: f.i, size, y }); L.x1 = Math.max(L.x1, x + it.width);
      const k = Math.round(size * 2) / 2; sizes[k] = (sizes[k] || 0) + it.str.length;
    }
    for (const l of lines) {
      l.x0 -= vx; l.x1 -= vx;
      for (const r of l.runs) r.sup = r.size < .82 * l.size && r.y > l.y + .12 * l.size;
      l.text = l.runs.map(r => r.t).join('').trim();
      l.b = l.runs.every(r => r.b || r.sup || !r.t.trim());
    }
    pages.push({ lines, W: vX - vx, H: vY, n }); pg.cleanup();
  }
  const total = Object.values(sizes).reduce((a, b) => a + b, 0);
  if (total < N * 40) { // taranmış kitap: metin yok, yalnız özgün sayfa görünümü
    book.scan = true; book.chapters = [{ t: 'Sayfalar', h: '<p>Bu PDF taranmış görsellerden oluşuyor, metni akıtılamıyor. Özgün sayfa görünümünde okuyabilirsin.</p>', n: 0 }];
    book.cover = await pageImage(doc, 1, 360, .76); return book;
  }
  const size = +Object.entries(sizes).sort((a, b) => b[1] - a[1])[0][0];

  // 2) Üst/alt bilgi ve sayfa numaralarını at
  const key = l => Math.round(l.y / 6) + l.text.replace(/\d+/g, '#').toLowerCase(), seen = {}, num = l => /^[-–\s]*(\d{1,4}|[ivxlc]{1,7})[-–\s]*$/.test(l.text);
  const far = (a, b) => !b || Math.abs(a.y - b.y) > size * 1.7 || Math.abs(a.size - b.size) > .8; // gövdeden ayrı duran satır
  const edge = p => { // en üst ve en alt satır; sayfa numarası çıkınca bir sonrakine bak
    const s = [...p.lines].sort((a, b) => b.y - a.y), out = [];
    for (const [q, zone] of [[s, l => l.y > p.H * .88], [[...s].reverse(), l => l.y < p.H * .12]])
      for (let i = 0; i < 2 && q[i] && zone(q[i]); i++) { if (num(q[i])) out.push(q[i]); else { if (far(q[i], q[i + 1])) out.push(q[i]); break; } }
    return out;
  };
  for (const p of pages) for (const k of new Set(edge(p).map(key))) seen[k] = (seen[k] || 0) + 1;
  const minRep = Math.max(3, N * .04);
  for (const p of pages) { const cut = new Set(edge(p).filter(l => num(l) || (seen[key(l)] >= minRep && l.text.length < 90))); p.lines = p.lines.filter(l => !cut.has(l)); }

  // 3) Sayfa altı dipnotları
  const runs = rs => { let h = ''; for (const r of rs) { let t = esc(r.t); if (r.i) t = `<em>${t}</em>`; if (r.b) t = `<strong>${t}</strong>`; h += t; } return joinTags(h); };
  let lastNote = null;
  for (const p of pages) {
    const refs = new Set(p.lines.flatMap(l => l.runs.filter(r => r.sup && /^\s*(\d{1,3}|[*†‡])\s*$/.test(r.t)).map(r => r.t.trim())));
    let k = p.lines.length; while (k && p.lines[k - 1].size < .86 * size) k--;
    const foot = p.lines.slice(k); if (!foot.length || !k) continue;
    const start = l => { const m = /^(\d{1,3}|[*†‡])[\s\u2002.)]*/.exec(l.text); return m && (refs.has(m[1]) ? m[1] : null); };
    if (!foot.some(start)) continue;
    p.lines.length = k; let cur = lastNote;
    for (const l of foot) {
      const s = start(l);
      let html = runs(l.runs.map(r => ({ ...r })));
      if (s) { cur = p.n + '-' + s; html = html.replace(/^((?:<(?:em|strong)>)*)\s*(?:\d{1,3}|[*†‡])[\s\u2002.)]*/, '$1'); book.notes[cur] = html; refs.delete(s); }
      else if (cur) book.notes[cur] += (/-$/.test(book.notes[cur]) ? '' : ' ') + html;
    }
    lastNote = cur;
  }
  for (const k in book.notes) book.notes[k] = '<p>' + book.notes[k].replace(/\s+/g, ' ').trim() + '</p>';

  // 4) Bölümler: PDF'in yer imleri varsa onlar, yoksa başlıklar
  const cuts = []; // {p, y, t, d}
  const walk = async (items, d) => {
    for (const o of items || []) {
      try {
        const dest = typeof o.dest === 'string' ? await doc.getDestination(o.dest) : o.dest;
        if (dest) { const p = typeof dest[0] === 'number' ? dest[0] : await doc.getPageIndex(dest[0]); cuts.push({ p: p + 1, y: dest[1]?.name === 'XYZ' && dest[3] ? dest[3] : 1e9, t: o.title.trim(), d }); }
      } catch { }
      if (d < 2) await walk(o.items, d + 1);
    }
  };
  await walk(await doc.getOutline().catch(() => null), 0);
  const heads = /^(chapter|part|prologue|epilogue|bölüm|kısım|önsöz|sonsöz|giriş|kapitel|teil|prolog|epilog|einleitung)(?=[\s\d:.–-]|$)|^\d+\.\s*(bölüm|kapitel)|^[IVXL]{1,6}$/i;
  if (cuts.length < 2) {
    cuts.length = 0;
    for (const p of pages) for (const l of p.lines) if (l.text.length < 80 && (l.size > 1.12 * size || l.b) && heads.test(l.text)) { if (cuts.at(-1)?.p !== p.n) cuts.push({ p: p.n, y: l.y + l.size, t: l.text, d: 0 }); }
  }
  cuts.sort((a, b) => a.p - b.p || b.y - a.y);
  if (cuts.length < 2) { cuts.length = 0; for (let p = 1; p <= N; p += 20) cuts.push({ p, y: 1e9, t: `Sayfa ${p}–${Math.min(N, p + 19)}`, d: 0 }); }
  if (cuts[0].p > 1) cuts.unshift({ p: 1, y: 1e9, t: 'Başlangıç', d: 0 });

  // 5) Satırları paragraflara bağla
  const hyph = new Set(); for (const p of pages) for (const l of p.lines) for (const m of l.text.matchAll(/[\p{L}]+-[\p{L}]+/gu)) hyph.add(m[0].toLowerCase());
  const med = a => a.sort((x, y) => x - y)[a.length >> 1], leads = [];
  for (const p of pages) for (let i = 1; i < p.lines.length; i++) { const d = p.lines[i - 1].y - p.lines[i].y; if (d > size * .8 && d < size * 2.5) leads.push(d); }
  const lead = med(leads) || size * 1.25;
  // Kenarlar kitap genelinde (tek/çift sayfa farkı için ayrı ayrı)
  const mode = a => { const c = {}; for (const v of a) { const k = Math.round(v / 2) * 2; c[k] = (c[k] || 0) + 1; } return +Object.entries(c).sort((x, y) => y[1] - x[1])[0]?.[0] || 0; };
  const edgeOf = odd => { const ls = pages.filter(p => (p.n & 1) === odd).flatMap(p => p.lines).filter(l => Math.abs(l.size - size) < .6 && l.text.length > 25); return [mode(ls.map(l => l.x0)), mode(ls.map(l => l.x1))]; };
  const E = [edgeOf(0), edgeOf(1)];

  let blocks = [], cur = null, len = 0, chap = null, ci = 0, prev = null;
  const endBlock = () => { if (cur) { blocks.push(cur); cur = null; } };
  const flush = () => {
    endBlock(); if (!chap) return;
    let h = ''; for (const b of blocks) { const at = (b.al ? ` data-al="${b.al}"` : '') + (b.gap ? ' data-gap="1"' : ''); h += `<${b.tag}${at}>${b.h.trimEnd()}</${b.tag}>`; }
    if (h) { book.toc.push(...chap.toc.map(t => ({ ...t, c: book.chapters.length }))); book.chapters.push({ t: chap.t, h: joinTags(h), n: len }); }
    blocks = []; len = 0;
  };
  // Metin uzunluğunu DOM'daki haliyle aynı tutmak için her ekleme tek yerden geçer
  const put = (t, html) => { cur.h += html; cur.x += t; len += t.length; };
  let imgs = 0;
  for (const p of pages) {
    const [left, right] = E[p.n & 1], w = right - left;
    const cutHere = l => { let hit = null; while (ci < cuts.length && (cuts[ci].p < p.n || (cuts[ci].p === p.n && (!l || l.y <= cuts[ci].y)))) { (hit ||= []).push(cuts[ci++]); } return hit; };
    const begin = c => { flush(); chap = { t: c[0].t, toc: c.map(x => ({ t: x.t, d: x.d })) }; prev = null; };
    let marked = false;
    const mark = () => { if (!marked) { marked = true; book.pages.push([book.chapters.length, len]); } };
    if (!p.lines.length || p.lines.reduce((a, l) => a + l.text.length, 0) < 3) {
      const c = cutHere(null); if (c) begin(c);
      mark(); endBlock();
      if (imgs < 40) { imgs++; const id = 'p' + p.n; book.imgs[id] = await pageImage(doc, p.n, 900, .75); blocks.push({ tag: 'figure', h: `<img data-i="${id}">` }); }
      continue;
    }
    for (const l of p.lines) {
      const c = cutHere(l); if (c) begin(c);
      const mid = (l.x0 + l.x1) / 2, big = l.size > 1.1 * size, bodyish = Math.abs(l.size - size) < .12 * size;
      const centered = Math.abs(mid - (left + right) / 2) < Math.max(5, w * .02) && l.x0 > left + w * .06;
      const al = centered ? 'c' : l.x0 > left + w * .3 && Math.abs(l.x1 - right) < size ? 'r' : '';
      const head = (big && l.text.length < 120) || (l.b && centered && l.text.length < 90 && prev === null);
      const dy = prev && prev.p === l.p ? prev.y - l.y : 0;
      const gap = dy > lead * 1.5 && !head;
      const indent = l.x0 > left + size * .55 && l.x0 < left + size * 5 && !al;
      const shortEnd = prev && prev.x1 < right - w * .1;
      const stop = prev && /[.!?…:;”"’')\]»]\d{0,3}$/.test(prev.text);
      const sameHead = cur && head && cur.tag === 'h2' && Math.abs(prev.size - l.size) < 1 && dy < lead * 2.2;
      const fresh = !cur || !prev || (head ? !sameHead : cur.tag === 'h2') || gap || (head ? '' : al) !== (cur.al || '') || Math.abs(prev.size - l.size) > .15 * size
        || (al ? dy > lead * 1.25 : (indent && !(cur.hang && prev.x0 > left + size * .55)) || (shortEnd && stop) || (bodyish && dy > lead * 1.3));
      if (fresh) {
        endBlock(); mark();
        cur = { tag: head ? 'h2' : 'p', al: head ? '' : al, gap: gap && !al, h: '', x: '', hang: indent && prev && Math.abs(prev.x0 - l.x0) < 2 };
      } else if (sameHead) { put('', '<br>'); mark(); }
      else {
        const m = /([\p{L}]+)(-|\u00ad)$/u.exec(cur.x), nx = /^[\p{Ll}]+/u.exec(l.text);
        if (m && nx && !(m[2] === '-' && hyph.has((m[1] + '-' + nx[0]).toLowerCase()))) { // satır sonu tiresini kaldır
          cur.h = cur.h.replace(/(-|\u00ad)((?:<\/(?:em|strong)>)*)$/, '$2'); cur.x = cur.x.slice(0, -1); len--;
        } else if (!m && !/\s$/.test(cur.x)) put(' ', ' ');
        mark();
      }
      l.runs.forEach((r, i) => {
        let t = r.t.replace(/\s+/g, ' ');
        if (!cur.x || /\s$/.test(cur.x)) t = t.trimStart(); if (i === l.runs.length - 1) t = t.trimEnd(); if (!t) return;
        if (r.sup) { const s = t.trim(), id = p.n + '-' + s; put(s, book.notes[id] ? `<a data-n="${esc(id)}">${esc(s)}</a>` : `<sup>${esc(s)}</sup>`); if (/\s$/.test(t)) put(' ', ' '); return; }
        let h = esc(t); if (r.i) h = `<em>${h}</em>`; if (r.b && !head) h = `<strong>${h}</strong>`; put(t, h);
      });
      prev = l;
    }
    mark();
  }
  flush();
  // Bölüm uzunluklarını gerçek metinden doğrula
  for (const c of book.chapters) c.n = parseHTML(c.h).textContent.length;
  book.pages = book.pages.map(([c, o]) => c >= book.chapters.length ? [book.chapters.length - 1, 0] : [c, Math.min(o, book.chapters[c].n)]);
  say('Kapak hazırlanıyor', .97);
  book.cover = await pageImage(doc, 1, 360, .76);
  doc.destroy();
  return book;
}

/* ---------- TXT / yapıştırılan metin / HTML ---------- */
const CH = /^(?:#{1,3}\s*)?(?:(?:chapter|ch\.|part|book|volume|prologue|epilogue|interlude|bölüm|kısım|cilt|önsöz|sonsöz|giriş|kapitel|teil|prolog|epilog)(?=[\s\d:.()–-]|$).{0,90}|\d{1,4}\.?\s*(?:bölüm|kısım|kapitel)(?=[\s:.–-]|$).{0,80})$/i;
export function text(src, title) {
  const book = { title, author: '', chapters: [], toc: [], notes: {}, imgs: {} };
  const lines = src.replace(/\r\n?/g, '\n').replace(/\u0000/g, '').split('\n').map(l => l.trim());
  const full = lines.filter(Boolean), blanks = lines.length - full.length;
  // Sabit genişlikte kırılmış metin mi? (satırlar kısa ve birbirine yakın uzunlukta)
  const wrapped = blanks > 2 && full.length > 20 && full.filter(l => l.length > 45 && l.length < 90).length > full.length * .6;
  const paras = []; let buf = '';
  const push = () => { if (buf) paras.push(buf); buf = ''; };
  for (const l of lines) { if (!l) push(); else if (CH.test(l)) { push(); paras.push(l); } else if (wrapped) buf += (buf ? ' ' : '') + l; else { push(); buf = l; } } push();
  let t = '', h = '', n = 0;
  const out = () => { if (n) { const c = book.chapters.length; pushChapter(book, t || title, h, n); if (t) book.toc.push({ t, c, d: 0 }); } h = ''; n = 0; };
  for (const p of paras) {
    if (CH.test(p) || /^#{1,3}\s+\S/.test(p)) { out(); t = p.replace(/^#+\s*/, '').slice(0, 160); h = `<h2>${esc(t)}</h2>`; n = t.length; continue; }
    if (/^([*•~_=\-–—]\s*){3,}$/.test(p)) { h += '<hr>'; continue; }
    h += `<p>${esc(p)}</p>`; n += p.length;
  }
  out();
  if (!book.chapters.length) throw new Error('Dosyada okunacak metin bulunamadı.');
  return book;
}
function decode(buf) {
  const u = new Uint8Array(buf);
  if (u[0] === 0xff && u[1] === 0xfe) return new TextDecoder('utf-16le').decode(buf);
  if (u[0] === 0xfe && u[1] === 0xff) return new TextDecoder('utf-16be').decode(buf);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch { return new TextDecoder('windows-1254').decode(buf); }
}
function html(src, fname) {
  const d = new DOMParser().parseFromString(src, 'text/html');
  const book = { title: d.title?.trim() || fname, author: '', chapters: [], toc: [], notes: {}, imgs: {} };
  const root = document.createElement('div'); root.append(clean(d.body, (k, n) => n === 'img' ? false : null));
  let box = root; while (box.children.length === 1 && box.firstElementChild.children.length) box = box.firstElementChild;
  let t = '', part = document.createDocumentFragment();
  const out = () => { const [h, n] = toHTML(part); if (n) { if (t) book.toc.push({ t, c: book.chapters.length, d: 0 }); pushChapter(book, t || book.title, h, n); } part = document.createDocumentFragment(); };
  for (const k of [...box.childNodes]) { if (/^h[12]$/i.test(k.localName || '')) { out(); t = k.textContent.trim(); } part.append(k); }
  out();
  if (!book.chapters.length) throw new Error('Dosyada okunacak metin bulunamadı.');
  return book;
}

export async function parseFile(name, buf, say = () => { }) {
  const ext = name.split('.').pop().toLowerCase(), base = name.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ').trim();
  const u = new Uint8Array(buf, 0, Math.min(5, buf.byteLength)), sig = String.fromCharCode(...u);
  let b, kind;
  if (sig.startsWith('%PDF') || ext === 'pdf') { kind = 'pdf'; b = await pdf(buf, say, base); }
  else if (ext === 'epub' || (sig.startsWith('PK') && !/docx|cbz|zip/.test(ext))) { kind = 'epub'; b = await epub(buf, say); }
  else if (/^x?html?$/.test(ext)) { kind = 'html'; b = html(decode(buf), base); }
  else if (/^(txt|md|markdown|text|log)$/.test(ext)) { kind = 'txt'; b = text(decode(buf), base); }
  else throw new Error(`.${ext} dosyaları desteklenmiyor. EPUB, PDF, TXT, MD ya da HTML ekleyebilirsin.`);
  if (!b.chapters.length) throw new Error('Kitapta okunacak bölüm bulunamadı.');
  b.title ||= base; b.kind = kind; b.v = 1;
  if (!b.toc.length) b.toc = b.chapters.map((c, i) => ({ t: c.t || `Bölüm ${i + 1}`, c: i, d: 0 }));
  b.chapters.forEach((c, i) => c.t ||= b.toc.filter(t => t.c <= i).at(-1)?.t || b.title);
  return b;
}
