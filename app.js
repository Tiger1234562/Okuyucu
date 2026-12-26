import { parseFile, text, clean, parseHTML, openPDF, esc } from './parse.js';
import * as D from './store.js';
import * as Y from './sync.js';
import * as T from './stats.js';
import * as X from './text.js';
import * as P from './gonder.js';
import * as K from './defter.js';
const low = X.low;

const APP = !!D.T, ART = !APP && !!window.claude?.use; // Windows uygulaması / claude.ai içi; ikisi de değilse web uygulaması (iPhone)
const $ = id => document.getElementById(id), S = D.S;
const ls = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { } } };
const ss = { get(k) { try { return sessionStorage.getItem(k); } catch { } }, set(k, v) { try { v == null ? sessionStorage.removeItem(k) : sessionStorage.setItem(k, v); } catch { } } };

/* ---------- Simgeler ---------- */
const I = {
  back: 'M15 5l-7 7 7 7', prev: 'M17 6l-6 6 6 6M8 6v12', next: 'M7 6l6 6-6 6M16 6v12', add: 'M12 5v14M5 12h14', x: 'M6 6l12 12M18 6L6 18',
  toc: 'M4 6h2M9 6h11M4 12h2M9 12h11M4 18h2M9 18h11', find: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5L20 20', mark: 'M7 4h10v16l-5-4-5 4z',
  moon: 'M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z', sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M18.7 5.3l-1.4 1.4M6.7 17.3l-1.4 1.4',
  dots: 'M12 5.5v.01M12 12v.01M12 18.5v.01', del: 'M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13', inst: 'M12 4v10M8 10.5l4 4 4-4M5 19h14', set: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5', full: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
  book: 'M12 6.5C9.5 4.5 6.5 4.3 3.5 5v13c3-.7 6-.5 8.5 1.5 2.5-2 5.5-2.2 8.5-1.5V5c-3-.7-6-.5-8.5 1.5zM12 6.500V19.500', all: 'M5 4h3v16H5zM10.500 4h3v16h-3zM16 5l3-.8 3.200 15-3 .8z', now: 'M12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17zM12 7.500V12l3 2', ok: 'M5 12.500l4.500 4.500L19 7.5', new: 'M12 4l2.300 5.200 5.700.6-4.300 3.800 1.300 5.600L12 16.300 7 19.200l1.300-5.600L4 9.800l5.700-.6z', note: 'M5 4h14v11l-5 5H5zM14 20v-5h5M8.500 9h7M8.500 12.500h4', shelf: 'M4 5h16M4 5v14M20 5v14M4 12h16M4 19h16M8 8.500v3.500M11 7.500v4.500M9 15v4M14 14.500v4.500', stat: 'M4 20h16M6.5 16.5v-5M12 16.5v-10M17.5 16.5v-7.5', list: 'M4 6h16M4 12h16M4 18h16', grid: 'M4.500 4.500h6v6h-6zM13.500 4.500h6v6h-6zM4.500 13.500h6v6h-6zM13.500 13.500h6v6h-6z', left: 'M14.500 5l-7 7 7 7', right: 'M9.500 5l7 7-7 7',
};
const ico = (n, fill) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"${fill ? ' style="fill:currentColor"' : n === 'dots' ? ' style="stroke-width:3"' : ''}><path d="${I[n]}"/></svg>`;
for (const [id, n] of [['bInstall', 'inst'], ['bSet1', 'set'], ['bFull', 'full'], ['eL', 'left'], ['eR', 'right'], ['bBack', 'back'], ['bMark', 'mark'], ['bFind', 'find'], ['bToc', 'toc'], ['bPrevC', 'prev'], ['bNextC', 'next']]) $(id).innerHTML = ico(n);
$('bAdd').innerHTML = ico('add') + '<span>Kitap ekle</span>'; $('bSet2').innerHTML = ico('set') + 'Ayarlar';
for (const id of ['bLook1', 'bLook2']) $(id).innerHTML = '<span aria-hidden="true" style="font:700 20px/1 Literata,Georgia,serif">Aa</span>';
document.querySelectorAll('[data-x]').forEach(b => { b.innerHTML = ico('x'); b.onclick = () => b.closest('dialog').close(); });
document.querySelectorAll('dialog').forEach(d => d.addEventListener('click', e => { if (e.target === d && d.id !== 'dBusy' && d.matches(':modal')) d.close(); }));
$('dBusy').addEventListener('cancel', e => e.preventDefault());

/* ---------- Düzen: masaüstü mü, telefon mu ---------- */
const desk = () => document.body.classList.contains('desk');
function plan() {
  const on = innerWidth >= 900 && (APP || matchMedia('(pointer:fine)').matches); if (on === desk() && plan.done) return; plan.done = true;
  document.body.classList.toggle('desk', on); $('dToc').close(); if (typeof R !== 'undefined' && R.b) { ui(false); if (on && ls.get('ok.panel', innerWidth > 1080)) openToc(0); }
}
/* ---------- Görünüm ---------- */
const THEMES = [ // ad, zemin, yazı, vurgu, gece mi
  ['Açık gri', '#c6c5c1', '#1c1c1b', '#8c2318'], ['Gri', '#9b9a97', '#0e0e0e', '#6d130b'], ['Krem', '#ece0c8', '#382e22', '#9a3412'], ['Beyaz', '#ffffff', '#1b1b1b', '#a82a1c'],
  ['Koyu gri', '#2a2b2d', '#c6c4bf', '#e58a72', 1], ['Sepya gece', '#2b241c', '#cfbd9f', '#e09a5b', 1], ['Lacivert', '#1c2530', '#bcc7d2', '#e8a07a', 1], ['Siyah', '#000000', '#a3a19d', '#d9775f', 1]];
const FONTS = [['Literata', "Literata,Georgia,serif"], ['Merriweather', "Merriweather,Georgia,serif"], ['Open Sans', "'Open Sans',system-ui,sans-serif"], ['Atkinson', "'Atkinson Hyperlegible Next',system-ui,sans-serif"]];
const phone = () => innerWidth < 760;
const DEF = () => ({ t: matchMedia('(prefers-color-scheme:dark)').matches ? 4 : 0, day: 0, night: 4, bg: '#9b9a97', ink: '#0e0e0e', font: 0, size: phone() ? 19 : 20, line: 1.6, wide: phone() ? 88 : 84, para: 0, al: 0, mode: 'page', dim: 0, warm: 0, auto: 0, awake: 1, terms: 1, recap: 3, rule: 0, ruleN: 1 });
let V = { ...DEF(), ...ls.get('ok.look', {}) };
const lum = h => { const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
const theme = () => { if (V.t >= 0) { const [, bg, ink, acc, night] = THEMES[V.t]; return { bg, ink, acc, night: !!night }; } const night = lum(V.bg) < lum(V.ink); return { bg: V.bg, ink: V.ink, acc: night ? '#e58a72' : '#7d1a10', night }; };

function look(keep = true) {
  const t = theme(), r = document.documentElement.style;
  r.setProperty('--bg', t.bg); r.setProperty('--ink', t.ink); r.setProperty('--acc', t.acc); r.colorScheme = t.night ? 'dark' : 'light';
  document.querySelector('meta[name=theme-color]').content = t.bg;
  if (APP) { const c = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), a = c(t.bg), b = c(t.ink), key = t.bg + t.ink; if (look.bar !== key) { look.bar = key; D.invoke('titlebar', { bg: a.map((v, i) => Math.round(v * .93 + b[i] * .07)), ink: b, night: t.night }); } }
  r.setProperty('--rf', FONTS[V.font][1]); r.setProperty('--rs', V.size + 'px'); r.setProperty('--rl', V.line); r.setProperty('--ra', V.al ? 'justify' : 'start');
  r.setProperty('--pi', V.para ? '0' : '1.3em'); r.setProperty('--pg', V.para ? '.85em' : '0'); r.setProperty('--pbg', t.bg);
  $('dim').style.opacity = V.dim / 100; $('warm').style.opacity = V.warm / 100;
  $('read').classList.toggle('night', t.night); $('read').classList.toggle('scroll', V.mode === 'scroll'); $('read').classList.toggle('orig', V.mode === 'orig');
  $('bNight1').innerHTML = ico(t.night ? 'sun' : 'moon');
  [...$('themes').children].forEach((b, i) => b.setAttribute('aria-pressed', i === V.t));
  $('cBg').value = t.bg; $('cInk').value = t.ink; const k = ratio(t.bg, t.ink);
  $('ratio').textContent = k < 4.5 ? `Kontrast ${k.toFixed(1)}. Yazı zemine karışıyor, uzun okumada gözü yorar.` : k > 15 ? `Kontrast ${k.toFixed(1)}. Çok sert, parlama yapabilir.` : `Kontrast ${k.toFixed(1)}. Rahat okunur.`;
  const press = (box, i) => [...box.children].forEach((b, j) => b.setAttribute('aria-pressed', i === j));
  press($('fonts'), V.font); press($('paras'), V.para); press($('aligns'), V.al); press($('modes'), ['page', 'scroll', 'orig'].indexOf(V.mode)); press($('autos'), V.auto); press($('awakes'), V.awake ? 0 : 1); press($('termsS'), V.terms ? 0 : 1); press($('recaps'), RECAP.indexOf(V.recap)); press($('rules'), V.rule); press($('ruleNs'), V.ruleN - 1); $('ruleNs').hidden = !V.rule;
  for (const [id, k2, f] of RANGES) { const e = $(id); e.value = V[k2]; e.style.setProperty('--f', (e.value - e.min) / (e.max - e.min) * 100 + '%'); e.closest('.f').querySelector('output').textContent = f(V[k2]); }
  ls.set('ok.look', V);
  if (R.b && keep) R.orig() ? drawPages() : layout();
}
const RECAP = [3, 7, 0];
const RANGES = [['rSize', 'size', v => v + ' px'], ['rLine', 'line', v => (+v).toFixed(2)], ['rWide', 'wide', v => '%' + v], ['rDim', 'dim', v => '%' + v], ['rWarm', 'warm', v => '%' + v]];
$('themes').innerHTML = THEMES.map(([n, bg, ink]) => `<button style="background:${bg};color:${ink}">${n}</button>`).join('');
[...$('themes').children].forEach((b, i) => b.onclick = () => setTheme(i));
function setTheme(i) { V.t = i; if (i >= 0) V[THEMES[i][4] ? 'night' : 'day'] = i; look(false); }
const flip = () => setTheme(theme().night ? V.day : V.night);
for (const [id, k] of [['cBg', 'bg'], ['cInk', 'ink']]) $(id).oninput = e => { const t = theme(); if (V.t >= 0) { V.bg = t.bg; V.ink = t.ink; V.t = -1; } V[k] = e.target.value; look(false); };
// Gece/gündüz kendiliğinden: yalnız geçiş anında değiştirir, elle seçtiğin tema bir sonraki geçişe kadar kalır.
const dark = matchMedia('(prefers-color-scheme:dark)'), wantNight = () => V.auto === 1 ? dark.matches : V.auto === 2 ? (h => h >= 20 || h < 7)(new Date().getHours()) : null;
function autoTheme() { const w = wantNight(); if (w === null || w === ls.get('ok.autoLast')) return; ls.set('ok.autoLast', w); if (theme().night !== w) setTheme(w ? V.night : V.day); }
dark.addEventListener('change', autoTheme); setInterval(autoTheme, 60000);
const seg = (box, names, fn, style) => { $(box).innerHTML = names.map((n, i) => `<button${style ? ` style="font-family:${esc(style(i))}"` : ''}>${n}</button>`).join('');[...$(box).children].forEach((b, i) => b.onclick = () => fn(i)); };
seg('fonts', FONTS.map(f => f[0]), i => { V.font = i; look(); }, i => FONTS[i][1]);
seg('paras', ['Girintili', 'Boşluklu'], i => { V.para = i; look(); });
seg('aligns', ['Soldan', 'İki yana'], i => { V.al = i; look(); });
seg('modes', ['Sayfa çevir', 'Kaydır', 'Özgün PDF'], i => setMode(['page', 'scroll', 'orig'][i]));
seg('autos', ['Elle', 'Sistemle', 'Akşam 8, sabah 7'], i => { V.auto = i; ls.set('ok.autoLast', null); look(false); autoTheme(); });
seg('awakes', ['Açık kalsın', 'Kendi kapansın'], i => { V.awake = i ? 0 : 1; look(false); awake(); });
seg('termsS', ['Göster', 'Gizle'], i => { V.terms = i ? 0 : 1; look(false); if (R.b && !R.orig()) chapter(R.c, R.off); });
seg('recaps', ['3 gün sonra', '1 hafta sonra', 'Kapalı'], i => { V.recap = RECAP[i]; look(false); });
seg('rules', ['Kapalı', 'Bant', 'Çizgi', 'Karart'], i => { V.rule = i; look(false); ruler(); });
seg('ruleNs', ['1 satır', '2 satır', '3 satır'], i => { V.ruleN = i + 1; look(false); ruler(); });
let lookT; for (const [id, k] of RANGES) $(id).oninput = e => { V[k] = +e.target.value; clearTimeout(lookT); look(false); if (/size|line|wide/.test(k)) lookT = setTimeout(() => look(), 60); };
$('bReset').onclick = () => { const o = V; V = { ...DEF(), mode: o.mode, want: o.want, text: o.text }; look(); };
$('bNight1').onclick = flip;
const openLook = () => { const d = $('dLook'); if (d.open) return d.close(); $('dNote').close(); d.show(); };
$('bLook1').onclick = $('bLook2').onclick = openLook;
function setMode(m) {
  if (m === 'orig' && R.b?.kind !== 'pdf') { toast(R.b ? 'Özgün sayfa görünümü yalnız PDF kitaplarda var.' : 'Önce bir PDF aç.'); return; }
  const pos = R.b && here(); V.mode = V.want = m; if (m !== 'orig') V.text = m; look(false); if (R.b) show(pos);
}

/* ---------- Bildirim ---------- */
let toastT;
function toast(msg, act, fn, ms = 4500) {
  const t = $('toast'); t.textContent = ''; t.append(Object.assign(document.createElement('span'), { textContent: msg }));
  if (act) t.append(Object.assign(document.createElement('button'), { textContent: act, onclick: () => { t.hidden = true; fn(); } }));
  t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, act ? 9000 : ms);
}

/* ---------- Kitaplık ---------- */
const CLOTH = ['#6e2d27', '#2c4f5c', '#4b4a2c', '#5a3a57', '#7a5424', '#30513e', '#3a3f5e', '#5b463a'];
const hash = s => [...s].reduce((a, c) => (a * 31 + c.codePointAt(0)) >>> 0, 7);
const bytes = d => { if (Uint8Array.fromBase64) return Uint8Array.fromBase64(d); const s = atob(d), u = new Uint8Array(s.length); for (let i = 0; i < u.length; i++) u[i] = s.charCodeAt(i); return u; };
const coverURLs = new Map(); // kapak bir kez çözülür; kitaplık her çizildiğinde megabaytlarca metin taşınmaz
function coverURL(b) { const c = coverURLs.get(b.id); if (c?.k === b.cover) return c.u; if (c) URL.revokeObjectURL(c.u); const [m, d] = b.cover.split(','), u = URL.createObjectURL(new Blob([bytes(d)], { type: m.slice(5).split(';')[0] })); coverURLs.set(b.id, { k: b.cover, u }); return u; }
const put = (id, html) => { const e = $(id); if (e._h !== html) { e._h = html; e.innerHTML = html; } }; // yalnız değiştiyse yaz
const cover = b => /^data:image\/(jpeg|png|webp);base64,/.test(b.cover || '') ? `<img src="${coverURL(b)}" alt="" loading="lazy" decoding="async">` : `<span class="g" style="background:${CLOTH[hash(b.title) % CLOTH.length]}"><b>${esc(b.title)}</b><span>${esc(b.author)}</span></span>`;
const pct = b => { const o = D.posOf(b), p = o?.done ? 1 : o?.p || 0; return p > .995 ? 100 : Math.floor(p * 100); };
const lastAt = b => D.posOf(b)?.at || b.added || 0;
const NAV = [['all', 'Tüm kitaplar', 'all'], ['now', 'Okunuyor', 'now'], ['new', 'Başlanmadı', 'new'], ['ok', 'Bitenler', 'ok'], ['note', 'Notlarım', 'note'], ['stat', 'İstatistik', 'stat']];
let sec = 'all', grp = '', q = '', by = ls.get('ok.sort', 'at'), list = ls.get('ok.list', false);
const inSec = (b, s) => s === 'all' || (s === 'now' ? pct(b) > 0 && pct(b) < 100 : s === 'new' ? !pct(b) : s === 'ok' ? pct(b) === 100 : s === 'r:' + b.shelf);
const when = t => { if (!t) return ''; const d = Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) / 864e5); return d <= 0 ? 'Bugün' : d === 1 ? 'Dün' : d < 7 ? d + ' gün önce' : new Date(t).toLocaleDateString('tr', { day: 'numeric', month: 'short', year: d > 300 ? 'numeric' : undefined }); };
let down = null; // öbür cihazdan inen kitap: {id, msg, on}
const hid = ls.get('ok.hid', {}), hide = id => { hid[id] = 1; ls.set('ok.hid', hid); }; // burada silinen ya da listeden kaldırılan kitaplar
function shelf() {
  const all = [...S.books.values()].sort((a, b) => lastAt(b) - lastAt(a)), cur = all[0], shelves = [...new Set(all.map(b => b.shelf).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'tr')), nn = [...S.marks.values()].filter(m => m.k !== 'ed' && S.books.has(m.b)).length;
  if (sec.startsWith('r:') && !shelves.includes(sec.slice(2))) sec = 'all';
  const of = serOf(), gb = grp ? all.filter(b => of.get(b.id)?.k === grp).sort(K.inOrder(of)) : []; if (gb.length < 2 || sec === 'note' || sec === 'stat') grp = '';
  const item = (k, t, i, n) => `<button data-s="${esc(k)}"${k === sec ? ' aria-current="page"' : ''}>${ico(i)}<span>${esc(t)}</span><small>${n || ''}</small></button>`;
  const html = NAV.map(([k, t, i]) => item(k, t, i, k === 'note' ? nn : k === 'stat' ? 0 : all.filter(b => inSec(b, k)).length)).join('') + (shelves.length ? '<b>Raflar</b>' : '') + shelves.map(x => item('r:' + x, x, 'shelf', all.filter(b => b.shelf === x).length)).join('');
  put('nav', html); $('nav').hidden = !cur && !T.rows.size;
  $('sec').textContent = sec.startsWith('r:') ? sec.slice(2) : NAV.find(n => n[0] === sec)[1];
  const notes = sec === 'note' && cur, stats = sec === 'stat'; $('empty').hidden = !!cur || stats; $('notes').hidden = !notes; $('stats').hidden = !stats; $('shelf').hidden = !cur || notes || stats; $('bar').classList.toggle('bos', !cur || notes || stats); $('now').hidden = !cur || sec !== 'all' || !!q || !!grp; $('grp').hidden = !grp;
  $('bView').innerHTML = ico(list ? 'grid' : 'list'); $('bView').title = list ? 'Kapaklarla göster' : 'Liste olarak göster'; $('bView').setAttribute('aria-label', $('bView').title);
  if (stats) return statPage();
  const far = Y.G.others.filter(o => !hid[o.id] && !S.books.has(o.id)), can = P.able(), oth = $('others'); if (!cur) { if (oth.parentElement !== $('empty')) $('empty').prepend(oth); } else if (oth.nextElementSibling !== $('sync')) $('shelf').insertBefore(oth, $('sync')); // telefon boşken de görünsün
  put('others', far.length ? '<b>Öbür cihazında olup burada olmayanlar</b>' + far.map(o => { const on = down?.id === o.id; return `<div><span>${esc(o.t)}<small>${esc(on ? down.msg : o.p ? `%${Math.floor(o.p * 100)} okundu` : '')}</small></span>${on ? '<button class="btn o" data-stop>Vazgeç</button>' : (can ? `<button class="btn" data-get="${esc(o.id)}"${down ? ' disabled' : ''}>İndir</button>` : '') + `<button class="ib" data-hide="${esc(o.id)}" aria-label="${esc(o.t)} kitabını listeden kaldır">${ico('x')}</button>`}</div>`; }).join('') + `<p>${can ? `Kitap ${D.dev === 'telefon' ? 'bilgisayarından' : 'öbür cihazından'} gelir, orada Okuyucu açık olsun.` : 'Aynı dosyayı buraya da eklersen kaldığın yerden açılır.'}</p>` : '');
  if (!cur) return; if (notes) return allNotes();
  const spent = T.ofBook(cur.id).s, left = cur.n * (1 - (D.posOf(cur)?.p || 0));
  put('now', `<div><button class="cov" data-open="${esc(cur.id)}" aria-label="${esc(cur.title)} kitabını aç">${cover(cur)}</button><div><h2>${esc(cur.title)}</h2><p>${esc(cur.author || KIND[cur.kind] || '')}</p>${of.get(cur.id) ? `<p>${esc(place(of.get(cur.id)))}</p>` : ''}<div class="bar"><i style="width:${pct(cur)}%"></i></div><p>%${pct(cur)}${cur.n && pct(cur) < 100 ? `, kalan yaklaşık ${dur(left, cur.id)}` : ''}</p>${spent >= 60 ? `<p>${fmt(spent)} okudun</p>` : ''}<button class="btn" data-open="${esc(cur.id)}">${pct(cur) === 100 ? 'Aç' : pct(cur) ? 'Devam et' : 'Okumaya başla'}</button>${pct(cur) === 100 && nextOf(cur) ? `<button class="btn o" data-open="${esc(nextOf(cur).id)}">Sıradaki: ${esc(nextOf(cur).title)}</button>` : pct(cur) && pct(cur) < 100 && !cur.scan ? `<button class="btn o" data-recap="${esc(cur.id)}">Nerede kalmıştım?</button>` : ''}</div></div>`);
  $('find').hidden = all.length < 5 && !q; const lq = q.toLocaleLowerCase('tr');
  let l = all.filter(b => inSec(b, sec) && (!lq || (b.title + ' ' + b.author + ' ' + (of.get(b.id)?.s || '')).toLocaleLowerCase('tr').includes(lq)));
  if (by === 'title') l.sort((a, b) => a.title.localeCompare(b.title, 'tr')); if (by === 'added') l.sort((a, b) => b.added - a.added);
  if (grp) { l = gb; const n = gb.filter(b => pct(b) === 100).length, nx = gb.find(b => pct(b) < 100); put('grp', `<button class="btn o" data-grp="">${ico('left')}Bütün kitaplar</button><h2>${esc(of.get(gb[0].id).s)}</h2><p>${gb.length} kitap${n ? `, ${n === gb.length ? 'hepsi' : n + ' tanesi'} bitti` : ''}${nx ? `. Sırada: ${esc(nx.title)}` : ''}</p>`); }
  const size = {}, done = {}; if (!grp && !lq) for (const b of l) { const s = of.get(b.id); if (s) size[s.k] = (size[s.k] || 0) + 1; }
  $('grid').className = list && desk() ? 'list' : '';
  const per = T.perBook();
  put('grid', l.map(b => { const s = of.get(b.id); if (!(size[s?.k] > 1)) return tile(b, s); if (done[s.k]) return ''; done[s.k] = 1; // seri: ilk görüldüğü yerde tek yığın
    const bs = l.filter(x => of.get(x.id)?.k === s.k).sort(K.inOrder(of)), c = bs.find(x => pct(x) > 0 && pct(x) < 100) || bs.find(x => pct(x) < 100) || bs[0], n = bs.filter(x => pct(x) === 100).length;
    return `<div class="bk yig"><button class="cov" data-grp="${esc(s.k)}" aria-label="${esc(s.s)} serisini aç, ${bs.length} kitap">${cover(c)}</button><h3>${esc(s.s)}<small>${esc([c.author, 'Seri'].filter(Boolean).join(', '))}</small></h3><p>${bs.length} kitap${n ? `, ${n} bitti` : ''}</p></div>`; }).join('') || `<p class="none">${q ? 'Bu aramaya uyan kitap yok.' : 'Burada henüz kitap yok.'}</p>`);
  function tile(b, s) { return `<div class="bk"><button class="cov" data-open="${esc(b.id)}" aria-label="${esc(b.title)} kitabını aç">${cover(b)}</button><h3>${esc(b.title)}<small>${esc([b.author, KIND[b.kind], s && place(s), when(D.posOf(b)?.at), per[b.id]?.s >= 60 && fmt(per[b.id].s)].filter(Boolean).join(', '))}</small></h3><p>${grp && s?.i != null ? `${no(s.i)}. kitap, ${pct(b) === 100 ? 'bitti' : pct(b) ? '%' + pct(b) : 'yeni'}` : pct(b) === 100 ? 'Bitti' : pct(b) ? '%' + pct(b) : 'Yeni'}${b.err ? ', eşitlenmedi' : ''}</p><button class="ib" data-more="${esc(b.id)}" aria-label="${esc(b.title)} seçenekleri">${ico('dots')}</button></div>`; }
  $('sync').textContent = ART ? { 'yerel': 'Kitaplar yalnız bu cihazda saklanıyor.', 'bağlanıyor': 'Eşitleniyor…', 'eşit': 'Kitapların, yerin ve notların öbür cihazlarınla eşit.', 'kesildi': 'Şu an eşitlenemiyor. Okumaya devam edebilirsin, bağlantı gelince gönderilir.' }[S.state] : gistText(true);
}
const no = i => String(i).replace('.', ','), serOf = () => K.series([...S.books.values()].filter(b => !b.demo), S.seri), place = s => s.i != null ? `${s.s}, ${no(s.i)}. kitap` : s.s;
function nextOf(b) { const of = serOf(), s = of.get(b.id); if (!s) return null; const bs = [...S.books.values()].filter(x => of.get(x.id)?.k === s.k).sort(K.inOrder(of)); return bs.slice(bs.indexOf(b) + 1).find(x => pct(x) < 100) || null; }
function allNotes() {
  const by = {}; for (const m of S.marks.values()) if (m.k !== 'ed' && S.books.has(m.b)) (by[m.b] ||= []).push(m);
  put('notes', Object.entries(by).map(([id, ms]) => `<h3>${esc(S.books.get(id).title)}</h3>` + ms.sort((a, b) => a.c - b.c || a.s - b.s).map(m => `<button class="li" style="--m:${COL[m.k] || 'var(--acc)'}" data-note="${esc(m.id)}">${esc(m.t.slice(0, 400))}${m.n ? `<small><b>Not:</b> ${esc(m.n)}</small>` : ''}<small>${esc([m.k === 'bm' ? 'Yer imi' : '', m.ct, m.sp && 's. ' + m.sp].filter(Boolean).join(', '))}</small></button>`).join('')).join('') || '<p class="none">Henüz not yok. Okurken bir cümle seçip renk ver, burada toplanır.</p>');
}
/* ---------- İstatistik ---------- */
const fmt = s => s < 60 ? '1 dk’dan az' : s < 3600 ? `${Math.round(s / 60)} dk` : `${Math.floor(Math.round(s / 60) / 60)} sa ${Math.round(s / 60) % 60} dk`;
let span = ls.get('ok.span', 0), pickB = null;
const dayOf = (n, from = new Date()) => { const d = new Date(from); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); return d; };
const monday = d => dayOf(-((d.getDay() + 6) % 7), d);
function buckets(days) { // gün (14), hafta (12) ya da ay (12)
  const now = new Date(), out = [], fill = (label, name, ks) => { const x = { label, name, s: 0, b: {} }; for (const k of ks) { const d = days[k]; if (!d) continue; x.s += d.s; for (const id in d.b) x.b[id] = (x.b[id] || 0) + d.b[id]; } out.push(x); };
  if (span === 0) for (let i = 13; i >= 0; i--) { const d = dayOf(-i); fill(i ? d.toLocaleDateString('tr', { weekday: 'short' }) : 'Bugün', d.toLocaleDateString('tr', { day: 'numeric', month: 'long', weekday: 'long' }), [T.dayKey(d)]); }
  if (span === 1) for (let i = 11; i >= 0; i--) { const d = dayOf(-7 * i, monday(now)); fill(d.toLocaleDateString('tr', { day: 'numeric', month: 'short' }), `${d.toLocaleDateString('tr', { day: 'numeric', month: 'long' })} haftası`, Array.from({ length: 7 }, (_, j) => T.dayKey(dayOf(j, d)))); }
  if (span === 2) for (let i = 11; i >= 0; i--) { const d = new Date(now.getFullYear(), now.getMonth() - i, 1, 12), k = T.dayKey(d).slice(0, 7); fill(d.toLocaleDateString('tr', { month: 'short' }), d.toLocaleDateString('tr', { month: 'long', year: 'numeric' }), Object.keys(days).filter(x => x.startsWith(k))); }
  return out;
}
const titleOf = id => S.books.get(id)?.title || T.names[id] || 'Silinmiş kitap';
const tell = x => `<b>${esc(x.name)}:</b> ${x.s ? fmt(x.s) : 'okuma yok'}` + (x.s ? '. ' + Object.entries(x.b).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id, s]) => `${esc(titleOf(id))} ${fmt(s)}`).join(', ') : '');
function statPage() {
  const days = T.perDay(), books = Object.values(T.perBook()).filter(x => x.s >= 1).sort((a, b) => b.s - a.s), all = books.reduce((a, x) => a + x.s, 0);
  if (!all) return put('stats', '<h3>Henüz veri yok</h3><p class="none" style="padding:0">Bir kitap aç ve oku. Hangi kitapta ne kadar vakit geçirdiğin burada birikir. Kitap açık unutulursa ya da ekran kapanırsa süre sayılmaz.</p>');
  const now = new Date(), wk = Array.from({ length: 7 }, (_, j) => days[T.dayKey(dayOf(j, monday(now)))]?.s || 0).reduce((a, b) => a + b, 0), sk = T.streak(days), nDays = Object.values(days).filter(d => d.s >= 60).length;
  const bs = buckets(days), top = Math.max(...bs.map(x => x.s), 1), sel = pickB != null && bs[pickB] ? pickB : bs.length - 1, max = books[0].s, H = T.hours(), hs = H.reduce((a, b) => a + b, 0);
  let bh = 0; for (let i = 0; i < 24; i++) if (H[i] + H[(i + 1) % 24] > H[bh] + H[(bh + 1) % 24]) bh = i;
  const fact = (v, t) => `<div><b>${v}</b><span>${t}</span></div>`;
  put('stats', `<div class="facts">${fact(fmt(all), 'toplam')}${fact(wk ? fmt(wk) : '0 dk', 'bu hafta')}${fact(days[T.dayKey()]?.s ? fmt(days[T.dayKey()].s) : '0 dk', 'bugün')}${fact(sk + ' gün', 'üst üste')}</div>
  <h3>Kitap başına süre</h3><div class="per">${books.map(x => { const b = S.books.get(x.id), n = Math.max(1, x.days.size); return `<button class="pb"${b ? ` data-open="${esc(x.id)}"` : ' disabled'}><span class="cov">${cover(b || { id: x.id, title: titleOf(x.id), author: '' })}</span><span class="t"><b>${esc(titleOf(x.id))}</b><span class="hb"><i style="width:${Math.max(1, x.s / max * 100)}%"></i></span><small>${n} günde, günde ortalama ${fmt(x.s / n)}. Son okuma: ${when(x.last + 'T12:00')}${b ? pct(b) === 100 ? '. Bitti' : `. %${pct(b)}` : '. Kitaplıkta değil'}</small></span><strong>${fmt(x.s)}</strong></button>`; }).join('')}</div>
  <div class="hd"><h3>Zaman içinde</h3><div class="seg" id="spans">${['Gün', 'Hafta', 'Ay'].map((t, i) => `<button data-span="${i}" aria-pressed="${i === span}">${t}</button>`).join('')}</div></div>
  <div class="cols" role="group" aria-label="Okuma süresi grafiği, en yüksek ${fmt(top)}"><em>${fmt(top)}</em>${bs.map((x, i) => `<button data-b="${i}" aria-pressed="${i === sel}" aria-label="${esc(x.name)}, ${x.s ? fmt(x.s) : 'okuma yok'}"><span><i style="height:${x.s ? Math.max(2, x.s / top * 100) : 0}%"></i></span><small>${esc(x.label)}</small></button>`).join('')}</div>
  <p id="told" aria-live="polite">${tell(bs[sel])}</p>
  ${hs > 3600 ? `<p>En çok <b>${String(bh).padStart(2, '0')}.00–${String((bh + 2) % 24).padStart(2, '0')}.00</b> arasında okuyorsun. ${nDays > 1 ? `Okuduğun günlerde ortalama ${fmt(all / nDays)}.` : ''}</p>` : ''}
  <p class="soft">Süre yalnız sayfa çevirip kaydırdıkça sayılır. Kitap 5 dakikadan uzun hareketsiz kalırsa durur.</p>`);
  statPage.bs = bs;
}
$('stats').addEventListener('click', e => { const s = e.target.closest('[data-span]'), b = e.target.closest('[data-b]'); if (s) { span = +s.dataset.span; pickB = null; ls.set('ok.span', span); statPage(); } if (b) { pickB = +b.dataset.b; $('stats').querySelectorAll('[data-b]').forEach(x => x.setAttribute('aria-pressed', x === b)); $('told').innerHTML = tell(statPage.bs[pickB]); $('stats')._h = null; } });
$('stats').addEventListener('pointerover', e => { const b = e.pointerType === 'mouse' && e.target.closest('[data-b]'); if (b) $('told').innerHTML = tell(statPage.bs[b.dataset.b]); });
$('stats').addEventListener('pointerout', e => { if (e.pointerType === 'mouse' && e.target.closest('.cols') && !e.relatedTarget?.closest?.('.cols')) $('told').innerHTML = tell(statPage.bs[pickB ?? statPage.bs.length - 1]); });

$('nav').onclick = e => { const b = e.target.closest('[data-s]'); if (!b) return; sec = b.dataset.s; grp = ''; shelf(); $('body').scrollTop = 0; $('nav').querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' }); };
$('notes').onclick = async e => { const b = e.target.closest('[data-note]'), m = b && S.marks.get(b.dataset.note); if (!m) return; await openBook(m.b); jump({ c: m.c, o: m.s }); };
$('bView').onclick = () => { list = !list; ls.set('ok.list', list); shelf(); };
for (const id of ['q', 'q2']) $(id).oninput = e => { q = e.target.value.trim(); if (sec === 'note' || sec === 'stat') sec = 'all'; shelf(); };
for (const id of ['sort', 'sort2']) { $(id).value = by; $(id).onchange = e => { by = e.target.value; ls.set('ok.sort', by); $('sort').value = $('sort2').value = by; shelf(); }; }
const KIND = { pdf: 'PDF', epub: 'EPUB', txt: 'Metin', html: 'HTML' };
const dur = (ch, id) => { const m = Math.max(1, Math.round(ch / T.speed(id))); return m < 60 ? m + ' dk' : `${Math.floor(m / 60)} sa ${m % 60} dk`; };
$('lib').addEventListener('click', e => { const o = e.target.closest('[data-open]'), m = e.target.closest('[data-more]'), h = e.target.closest('[data-hide]'), r = e.target.closest('[data-recap]'), y = e.target.closest('[data-grp]'); if (r) return openBook(r.dataset.recap, true); if (y) { grp = y.dataset.grp; shelf(); if (grp) $('body').scrollTop = 0; return; } if (h) { hide(h.dataset.hide); shelf(); } const g = e.target.closest('[data-get]'); if (g) fetchBook(g.dataset.get); if (e.target.closest('[data-stop]') && down) { down.on = true; down.msg = 'Durduruluyor…'; shelf(); } if (o) openBook(o.dataset.open); if (m) details(m.dataset.more); });

let edit;
function details(id) {
  const b = edit = S.books.get(id); $('kT').value = b.title; $('kA').value = b.author || ''; $('kS').value = b.shelf || ''; const of = serOf(), s = of.get(id); $('kR').value = s?.s || ''; $('kN').value = s?.i ?? ''; $('serL').innerHTML = [...new Set([...of.values()].map(x => x.s))].map(x => `<option value="${esc(x)}">`).join(''); $('shelves').innerHTML = [...new Set([...S.books.values()].map(x => x.shelf).filter(Boolean))].map(x => `<option value="${esc(x)}">`).join('');
  $('kI').textContent = `${KIND[b.kind] || ''}${b.pages ? ', ' + b.pages + ' sayfa' : ''}${b.n ? ', okuması yaklaşık ' + dur(b.n, b.id) : ''}. ` + (T.ofBook(id).s >= 60 ? `Bu kitapta ${fmt(T.ofBook(id).s)} okudun. ` : '') + (ART ? b.synced ? 'Öbür cihazlarında da açılır.' : b.err || (S.assets ? 'Henüz eşitlenmedi.' : 'Yalnız bu cihazda.') : 'Dosyası bu cihazda duruyor.');
  $('kDone').textContent = pct(b) === 100 ? 'Bitmedi yap' : 'Bitti yap'; $('kUp').hidden = b.synced || !S.assets || b.demo; const k = $('kDel'); k.textContent = 'Kitabı sil'; k.className = 'btn o'; $('dBook').showModal();
}
$('bookForm').onsubmit = async e => { e.preventDefault(); edit.title = $('kT').value.trim() || edit.title; edit.author = $('kA').value.trim(); edit.shelf = $('kS').value.trim().slice(0, 60); $('dBook').close();
  const s = $('kR').value.trim().slice(0, 80), i = $('kN').value === '' ? null : +$('kN').value, o = serOf().get(edit.id); if (s !== (o?.s || '') || s && i !== (o?.i ?? null)) await D.setSeri(edit.id, s, s ? i : null); await D.saveMeta(edit).catch(() => toast('Ad bu cihazda değişti ama eşitlenemedi.')); };
$('kDone').onclick = () => { const on = pct(edit) !== 100, o = D.posOf(edit); if (!on && o?.p > .995) edit.pos = { ...o, p: .99 }; D.setDone(edit, on); $('dBook').close(); toast(on ? 'Bitenlere taşındı.' : 'Okunanlara geri alındı.'); };
$('kUp').onclick = async () => { $('dBook').close(); toast('Eşitleniyor…'); await D.upload(edit.id).then(() => toast('Eşitlendi.'), er => toast(er.message || 'Eşitlenemedi.')); };
$('kDel').onclick = async e => {
  const k = e.currentTarget; if (!k.classList.contains('r')) { k.className = 'btn r'; k.textContent = edit.synced ? 'Evet, her cihazdan sil' : Y.G.on ? 'Evet, bu cihazdan sil' : 'Evet, notlarıyla sil'; return; }
  $('dBook').close(); hide(edit.id); if (!Y.G.on) { const of = serOf(), k = of.get(edit.id)?.k; if (!k || [...of].filter(([, x]) => x.k === k).length < 2) for (const p of [...S.kisi.values()]) if (p.b === edit.id) await D.delKisi(p.id); } // seride başka kitap varsa kişiler kalır
  await D.removeBook(edit.id).then(() => toast('Kitap silindi.'), () => toast('Silinemedi. Bağlantını kontrol edip yeniden dene.'));
};

/* ---------- Kitap ekleme ---------- */
const pick = () => $('file').click();
$('bAdd').onclick = $('ePaste').onclick = () => $('dAdd').showModal(); $('eAdd').onclick = pick; $('aFile').onclick = () => { $('dAdd').close(); pick(); };
$('file').onchange = e => { add([...e.target.files]); e.target.value = ''; };
const say = (msg, p) => { $('dBusy').querySelector('p').textContent = msg; if (p != null) $('dBusy').querySelector('i').style.width = p * 100 + '%'; };
const digest = async buf => { try { return [...new Uint8Array(await crypto.subtle.digest('SHA-256', buf))].slice(0, 12).map(x => x.toString(16).padStart(2, '0')).join(''); } catch { return Date.now().toString(36); } };
async function add(files) {
  let last, bad = []; if (!files.length) return;
  for (const f of files) {
    $('hBusy').textContent = files.length > 1 ? `Hazırlanıyor: ${f.name}` : 'Kitap hazırlanıyor'; say('Dosya okunuyor', 0); if (!$('dBusy').open) $('dBusy').showModal();
    try {
      const buf = await f.arrayBuffer(), id = await digest(buf);
      if (S.books.has(id)) { last = S.books.get(id); if (files.length === 1) toast('Bu kitap zaten kitaplığında.'); continue; }
      const book = await parseFile(f.name, buf, say); say('Kaydediliyor', 1);
      last = await D.addBook(id, book, book.kind === 'pdf' ? buf : null);
    } catch (er) { console.warn(er); bad.push(files.length > 1 ? `${f.name}: ${er.message}` : er.message); }
  }
  $('dBusy').close();
  if (bad.length) toast(bad.join(' '), null, null, 9000);
  if (files.length === 1 && last) openBook(last.id);
}
$('pasteForm').onsubmit = async e => {
  e.preventDefault(); const t = $('pX').value; if (!t.trim()) return;
  try {
    const name = $('pT').value.trim() || t.trim().split('\n')[0].slice(0, 70), book = text(t, name); book.kind = 'txt'; if (!book.toc.length) book.toc = [{ t: name, c: 0, d: 0 }];
    const id = await digest(new TextEncoder().encode(name + t)); $('dAdd').close(); $('pX').value = $('pT').value = ''; ss.set('ok.draft', null);
    if (!S.books.has(id)) await D.addBook(id, book); openBook(id);
  } catch (er) { toast(er.message); }
};
$('pX').value = ss.get('ok.draft') || ''; $('pX').addEventListener('input', () => ss.set('ok.draft', $('pX').value));
let dragN = 0;
addEventListener('dragenter', e => { if ([...e.dataTransfer?.types || []].includes('Files')) { dragN++; $('drop').hidden = false; } });
addEventListener('dragleave', () => { if (--dragN <= 0) { dragN = 0; $('drop').hidden = true; } });
addEventListener('dragover', e => e.preventDefault());
addEventListener('drop', e => { e.preventDefault(); dragN = 0; $('drop').hidden = true; add([...e.dataTransfer.files]); });

const DEMO = {
  title: 'Okuyucu nasıl kullanılır', author: 'Kısa rehber', kind: 'txt', demo: true, imgs: {}, notes: { a: '<p>İşte böyle. Boş bir yere dokununca kapanır, okuduğun yer kaymaz.</p>' }, chapters: [
    { t: 'Sayfalar arasında', h: '<h2>Sayfalar arasında</h2><p>Ekranın sağına dokun, sonraki sayfaya geçersin. Soluna dokunursan geri dönersin. Parmağını kaydırmak da olur, bilgisayarda ok tuşları ve boşluk tuşu aynı işi yapar.</p><p>Ortaya dokununca üstte ve altta düğmeler çıkar. Alttaki çubukla kitabın istediğin yerine atlarsın, <strong>Sayfaya git</strong> ile de PDF’in kendi sayfa numarasına.</p><p>Bir kelimenin yanında küçük bir numara görürsen ona dokun<a data-n="a">1</a>, dipnot altta açılır.</p>' },
    { t: 'Gözünü yormadan', h: '<h2>Gözünü yormadan</h2><p><strong>Aa</strong> düğmesinde sekiz hazır tema var. Hiçbiri olmazsa zemin ve yazı rengini kendin seç. Altındaki satır, seçtiğin renklerin rahat okunup okunmadığını söyler.</p><p>Yazı tipi, boyutu, satır aralığı ve satır genişliği de orada. Gece okuyorsan ekranı karart ya da sıcak ışığı aç.</p><p>Bu ayarlar cihaza özeldir: Telefonda büyük, bilgisayarda küçük yazı kullanabilirsin.</p>' },
    { t: 'Altını çizmek', h: '<h2>Altını çizmek</h2><p>Bir cümleyi seç. Açılan çubuktan renk ver, not yaz, kopyala ya da çevir. Hepsi listenin <strong>Notlarım</strong> bölümünde toplanır.</p><p>Büyüteç bütün kitapta arar. Yer imi düğmesi bulunduğun sayfayı işaretler.</p>' }]
};
DEMO.chapters.forEach((c, i) => c.n = parseHTML(c.h).textContent.length); DEMO.toc = DEMO.chapters.map((c, i) => ({ t: c.t, c: i, d: 0 }));
$('eDemo').onclick = async () => { await D.addBook('rehber', structuredClone(DEMO)); openBook('rehber'); };

/* ---------- Okuma ---------- */
const view = $('view'), flow = $('flow'), pagesEl = $('pages');
const stageW = () => $('stage').clientWidth;
const R = { b: null, d: null, c: 0, pg: 0, pages: 1, adv: 1, nodes: [], len: 0, orig: () => V.mode === 'orig' && R.b?.kind === 'pdf' };
const marksOf = b => [...S.marks.values()].filter(m => m.b === b.id && m.k !== 'ed').sort((x, y) => x.c - y.c || x.s - y.s);

async function openBook(id, ask) {
  const b = S.books.get(id); if (!b) return; const run = openBook.n = (openBook.n || 0) + 1; if (R.b) { store(true); T.pause(); pdfOff(); R.b = R.d = null; }
  try {
    const t = setTimeout(() => { if ($('dBusy').open) return; $('hBusy').textContent = 'Kitap açılıyor'; say('İndiriliyor', .4); $('dBusy').showModal(); }, 500);
    if (S.books.get(id).pos !== D.posOf(b)) b.pos = D.posOf(b); let d; try { d = await D.body(id); } finally { clearTimeout(t); $('dBusy').close(); }
    await syncEdits(b, d); if (run !== openBook.n) return; // bu arada başka kitaba dokunuldu
    R.b = b; R.d = d; R.pdf = null; R.terms = null; R.freq = null; R.mine = null; R.kisi = null; unsent = false; R.sum = [0]; for (const c of d.chapters) R.sum.push(R.sum.at(-1) + c.n); R.all = R.sum.at(-1) || 1;
    $('read').hidden = false; $('lib').inert = true; $('tT').textContent = b.title; ss.set('ok.open', id); if (APP) D.invoke('set_title', { title: b.title });
    V.want ||= V.mode; if (V.want !== 'orig') V.text = V.want; const want = V.want; V.mode = b.scan ? 'orig' : want === 'orig' && b.kind !== 'pdf' ? V.text || 'page' : want; // bir kitabın zorunlu görünümü seçimini değiştirmez
    look(false); if (desk() && ls.get('ok.panel', innerWidth > 1080)) openToc(0); const p = D.posOf(b) || { c: 0, o: 0 }, gap = p.at ? (Date.now() - p.at) / 864e5 : 0; R.seen = p.at || 0;
    await show({ c: Math.min(p.c, d.chapters.length - 1), o: p.o, pg: p.pg });
    setTimeout(() => { if (R.d === d && !d.scan) { terms(); if (V.terms && !R.orig()) { markTerms(); index(); } } }, 350);
    R.mine = posKey(here()); R.abs = null; R.absAt = Date.now(); T.begin(id, b.title); awake(); if (!p.at) D.savePos(b, { ...here(), p: prog() });
    ui(false); view.focus({ preventScroll: true });
    if (!b.scan && !b.demo && (ask || V.recap && gap >= V.recap && !p.done && R.sum[here().c] + (here().o || 0) > 2500)) recap(gap);
    if (!ls.get('ok.hint')) { ls.set('ok.hint', 1); toast(desk() ? 'Ok tuşları ya da tekerlek sayfa çevirir. F11 tam ekran yapar.' : V.mode === 'page' ? 'Kenarlara dokun: sayfa çevir. Ortaya dokun: menü.' : 'Ortaya dokun: menü.', null, null, 6500); }
  } catch (er) { console.warn(er); if (run !== openBook.n) return; close(); toast(er.message || 'Kitap açılamadı.'); }
}
function close() { if (R.b && R.d) store(true); clearTimeout(fT); clearTimeout(R.sk); clearTimeout(R.fl); R.sk0 = null; search.n = (search.n || 0) + 1; if ($('toast').querySelector('button')) $('toast').hidden = true; // bekleyen arama ve kaydırma kapanan kitaba dokunmasın
  T.pause(); R.b = R.d = null; awake(); full(false); if (APP) D.invoke('set_title', { title: 'Okuyucu' }); $('dToc').close(); pdfOff(); $('read').hidden = true; $('lib').inert = false; $('sel').hidden = true; $('dLook').close(); $('dNote').close(); $('dRecap').close(); flow.textContent = ''; ss.set('ok.open', null); shelf(); }
$('bBack').onclick = close;
async function full(on) { // odak modu: yalnız metin
  const now = $('read').classList.contains('focus'), to = on ?? !now; if (to === now) return; $('read').classList.toggle('focus', to); $('dLook').close();
  if (APP) await D.invoke('fullscreen', { on: to }); else if (to) await document.documentElement.requestFullscreen?.().catch(() => { }); else if (document.fullscreenElement) await document.exitFullscreen().catch(() => { });
}
$('bFull').onclick = () => full(); document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && !APP) full(false); });
$('eL').onclick = e => { e.stopPropagation(); turn(-1); }; $('eR').onclick = e => { e.stopPropagation(); turn(1); };
const ui = on => { if (desk()) { $('read').classList.remove('ui'); return; } $('read').classList.toggle('ui', on ?? !$('read').classList.contains('ui')); if (!$('read').classList.contains('ui')) $('dLook').close(); };

async function show(pos) { // pos: {c, o}
  if (R.orig()) { $('box').style.width = '100%'; view.hidden = true; pagesEl.hidden = false; try { return await origOpen(pos.pg || pageAt(pos.c, pos.o)); } catch (er) { if (R.b?.scan || !R.b) throw er; console.warn(er); toast(er.message); V.mode = V.text || 'page'; look(false); } } // özgün dosya yoksa akan metinle aç
  pdfOff(); view.hidden = false; pagesEl.hidden = true; chapter(pos.c, pos.o);
}
function chapter(c, o = 0, end) {
  R.c = c; const ch = R.d.chapters[c], frag = clean(parseHTML(ch.h));
  for (const i of frag.querySelectorAll('img')) { const u = R.d.imgs[i.dataset.i]; if (/^data:image\//.test(u || '')) { i.src = u; i.alt = ''; i.onload = () => relay(); } else i.remove(); }
  flow.textContent = ''; flow.append(frag); if (R.terms && V.terms) markTerms(); paint(); if (V.mode === 'scroll') flow.append(nextBox());
  $('dNote').close(); layout(end ? R.len : o, end); 
}
let relayT; const relay = () => { clearTimeout(relayT); relayT = setTimeout(() => R.b && !R.orig() && layout(), 80); };
function index() { const L = R.nodes = []; let n = 0; const stop = flow.querySelector(':scope>#next'), w = document.createTreeWalker(flow, NodeFilter.SHOW_TEXT); while (w.nextNode()) { const t = w.currentNode; if (stop?.contains(t)) break; if (!t.length) continue; L.push([n, t]); n += t.length; } R.len = n; }
/* ---------- Bilinen terimler ---------- */
const TX = c => R.d.chapters[c].x ??= parseHTML(R.d.chapters[c].h).textContent;
const BX = c => R.d.chapters[c].y ??= X.blocks(parseHTML(R.d.chapters[c].h)); // paragraf başları
function terms() { // dipnotların açıkladığı terimler ve ilk açıklandıkları yer
  if (R.terms) return R.terms; const out = [];
  R.d.chapters.forEach((ch, c) => { if (!ch.h.includes('data-n=')) return; const root = parseHTML(ch.h), w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), t = root.textContent; let n = 0;
    while (w.nextNode()) { const a = w.currentNode.parentElement.closest('a[data-n]'), id = a?.dataset.n; if (id && R.d.notes[id]) { const k = X.termOf(R.d.notes[id]); out.push({ id, c, o: n, l: w.currentNode.length, t: k || X.stem(t.slice(0, n).match(/[\p{L}\p{N}’']+[^\p{L}\p{N}]*$/u)?.[0] || ''), sure: !!k }); } n += w.currentNode.length; } });
  R.rx = X.anyOf(out.filter(x => x.sure).map(x => x.t)); return R.terms = out;
}
const before = (x, c, o) => x.c < c || (x.c === c && x.o < o);
function markTerms() { // her terim bölümde bir kez, yalnız dipnotu daha önce geçmişse
  if (!R.rx) return; const seen = new Set(); let n = 0; const list = [], w = document.createTreeWalker(flow, NodeFilter.SHOW_TEXT); while (w.nextNode()) { list.push([n, w.currentNode]); n += w.currentNode.length; }
  for (const [n0, t] of list) { if (t.parentElement.closest('a,h1,h2,h3,[data-w],#next')) continue; const hits = [];
    for (const m of low(t.data).matchAll(R.rx)) { if (seen.has(m[1])) continue; const x = R.terms.find(x => x.sure && x.t === m[1]); if (!x || !before(x, R.c, n0 + m.index)) continue; seen.add(m[1]); hits.push([m.index, m[0].length, x.id]); }
    for (const [i, l, id] of hits.reverse()) { const k = t.splitText(i); k.splitText(l); const e = document.createElement('span'); e.dataset.w = id; k.before(e); e.append(k); } }
}
const nodeAt = o => { let a = 0, z = R.nodes.length - 1; while (a < z) { const m = (a + z + 1) >> 1; R.nodes[m][0] <= o ? a = m : z = m - 1; } return R.nodes[a]; };
function range(s, e) { const r = document.createRange(), a = nodeAt(Math.min(s, R.len)), z = nodeAt(Math.max(s, e - 1)); if (!a) return null; r.setStart(a[1], Math.min(s - a[0], a[1].length)); r.setEnd(z[1], Math.min(Math.max(e - z[0], 0), z[1].length)); return r; }
function rectAt(o) { // o'daki harfin kutusu; boşluğa denk gelirse önce ileri, sonra geri bakar
  const at = i => { const [n, t] = nodeAt(i), r = document.createRange(); r.setStart(t, i - n); r.setEnd(t, Math.min(t.length, i - n + 1)); const q = r.getClientRects()[0]; return q && (q.width || q.height) ? q : null; };
  if (!R.nodes.length) return null; for (let i = o; i < Math.min(R.len, o + 400); i++) { const q = at(i); if (q) return q; } for (let i = Math.min(o, R.len) - 1; i >= Math.max(0, o - 400); i--) { const q = at(i); if (q) return q; } return null;
}

function layout(o, end) {
  if (!R.b || R.orig()) return; const keep = o ?? R.off ?? 0;
  const W0 = stageW(), wide = Math.min(W0 * V.wide / 100, W0 - (desk() ? 128 : 28));
  if (V.mode === 'scroll') {
    $('box').style.width = '100%'; flow.style.cssText = `width:${Math.min(wide, V.size * 38)}px`; flow.style.setProperty('--vh', view.clientHeight + 'px'); index();
    const r = keep > 0 && rectAt(Math.min(keep, R.len - 1)); view.scrollTop = end ? view.scrollHeight : r ? view.scrollTop + r.top - view.getBoundingClientRect().top - 60 : 0;
    R.off = keep; tick(); return;
  }
  const two = W0 >= 860 && wide > V.size * 39, gap = two ? 72 : 48, W = Math.floor(Math.min(wide, two ? V.size * 78 : V.size * 36) / 2) * 2;
  $('box').style.width = W + 'px'; const cw = two ? (W - gap) / 2 : W;
  flow.style.cssText = `column-width:${cw}px;column-gap:${gap}px`; flow.style.setProperty('--vh', view.clientHeight + 'px');
  R.adv = W + gap; R.two = two; rl.key = ''; index();
  flow.querySelector(':scope>i.pad')?.remove(); view.scrollLeft = 0; const last = flow.scrollWidth; // eski işaret kalırsa boş sayfalar sayılır
  R.pages = Math.max(1, Math.ceil((last - 2) / R.adv));
  const pad = document.createElement('i'); pad.className = 'pad'; pad.style.cssText = `position:absolute;top:0;height:1px;width:1px;left:${R.pages * R.adv - gap - 1}px`; flow.append(pad);
  const r = keep > 0 && rectAt(Math.min(keep, R.len - 1));
  go(end ? R.pages - 1 : r ? Math.floor((r.left - view.getBoundingClientRect().left + 1) / R.adv) : 0, false, keep);
}
let anim;
function go(p, smooth, keep) {
  if (anim) { cancelAnimationFrame(anim); anim = 0; }
  p = Math.max(0, Math.min(R.pages - 1, p)); R.pg = p; const to = p * R.adv, from = view.scrollLeft;
  if (smooth && !matchMedia('(prefers-reduced-motion:reduce)').matches) { const t0 = performance.now(); const f = t => { const k = Math.min(1, (t - t0) / 190), e = 1 - (1 - k) ** 3; view.scrollLeft = from + (to - from) * e; anim = k < 1 ? requestAnimationFrame(f) : 0; }; anim = requestAnimationFrame(f); }
  else view.scrollLeft = to;
  R.off = keep ?? firstOn(p); tick();
}
function firstOn(p) { // sayfanın ilk karakteri (ikili arama)
  if (!p || !R.len) return 0; const x0 = view.getBoundingClientRect().left; let a = 0, z = R.len - 1; const sl = view.scrollLeft;
  while (a < z) { const m = (a + z) >> 1, r = rectAt(m); r && Math.floor((r.left - x0 + sl + 1) / R.adv) < p ? a = m + 1 : z = m; } return a;
}
const firstY = () => { const y0 = view.getBoundingClientRect().top + 56; let a = 0, z = Math.max(0, R.len - 1); while (a < z) { const m = (a + z) >> 1, r = rectAt(m); r && r.bottom < y0 ? a = m + 1 : z = m; } return a; };
const here = () => R.orig() ? { ...offOf(R.op || 1), pg: R.op } : { c: R.c, o: R.off || 0 };
const pageAt = (c, o) => { const P = R.d.pages; if (!P?.length) return 0; let a = 0, z = P.length - 1; while (a < z) { const m = (a + z + 1) >> 1; P[m][0] < c || (P[m][0] === c && P[m][1] <= o) ? a = m : z = m - 1; } return a + 1; };
const offOf = pg => { const p = R.d.pages?.[pg - 1]; return p ? { c: p[0], o: p[1] } : { c: 0, o: 0 }; };

function turn(d) {
  $('sel').hidden = true; $('dNote').close();
  if (R.orig()) { pagesEl.scrollBy({ top: d * pagesEl.clientHeight * .9, behavior: 'smooth' }); return; }
  if (V.mode === 'scroll') { const m = view.scrollHeight - view.clientHeight - 4; if (d > 0 && view.scrollTop >= m) jumpC(1); else if (d < 0 && view.scrollTop <= 4) R.c && chapter(R.c - 1, 0, true); else view.scrollBy({ top: d * view.clientHeight * .88, behavior: 'smooth' }); return; }
  const p = R.pg + d;
  if (p < 0) { if (R.c) chapter(R.c - 1, 0, true); } else if (p >= R.pages) { if (R.c < R.d.chapters.length - 1) chapter(R.c + 1); else { T.touch(); T.flush(); const s = T.ofBook(R.b.id).s; const nx = nextOf(R.b); toast(s >= 60 ? `Kitap bitti. Toplam ${fmt(s)} okudun.` : 'Kitabın sonu.', nx && `Sıradaki: ${nx.title}`, () => openBook(nx.id)); ui(true); } } else go(p, true);
}
function jumpC(d) { if (R.orig()) { const c = offOf(R.op).c + d, k = (R.d.pages || []).findIndex(p => p[0] === c); if (k >= 0) origGo(k + 1); return; } const c = R.c + d; if (c >= 0 && c < R.d.chapters.length) chapter(c); }
$('bPrevC').onclick = () => jumpC(-1); $('bNextC').onclick = () => jumpC(1);
function nextBox() { const n = document.createElement('div'); n.id = 'next'; const c = R.d.chapters[R.c + 1]; if (R.c) n.append(Object.assign(document.createElement('button'), { className: 'btn o', textContent: 'Önceki bölüm', onclick: () => jumpC(-1) })); if (c) n.append(Object.assign(document.createElement('button'), { className: 'btn', textContent: 'Sonraki bölüm', onclick: () => jumpC(1) })); return n; }

const prog = () => { const p = here(); if (R.orig()) return R.b.pages > 1 ? (R.op - 1) / (R.b.pages - 1) : 1; if (R.c === R.d.chapters.length - 1 && (V.mode === 'scroll' ? view.scrollTop + view.clientHeight > view.scrollHeight - 8 : R.pg === R.pages - 1)) return 1; return Math.min(1, (R.sum[p.c] + p.o) / R.all); };
function tick() { // alt bilgi, çubuk, kayıt
  if (!R.b) return; const p = here(), k = prog(), ch = R.d.chapters[p.c], pg = R.orig() ? R.op : pageAt(p.c, p.o);
  const f = $('foot').children; f[0].textContent = ch.t; f[1].textContent = (pg ? `s. ${pg}  ·  ` : '') + `%${Math.floor(k * 100)}`;
  $('tC').textContent = ch.t; const s = $('seek'); if (document.activeElement !== s || !s.matches(':active')) s.value = k * 1000; s.style.setProperty('--f', s.value / 10 + '%');
  $('bGo').textContent = pg ? `Sayfa ${pg} / ${R.b.pages}` : `Bölümde ${R.pg + 1} / ${R.pages}`;
  $('zL').textContent = R.b.scan ? '' : `Bölümün bitmesine ${dur(Math.max(0, ch.n - p.o), R.b.id)}`;
  const on = marksOf(R.b).some(m => m.k === 'bm' && onPage(m)); $('bMark').innerHTML = ico('mark', on); $('bMark').setAttribute('aria-pressed', on);
  if (desk() && $('dToc').open && (tabNow === 3 || tabNow === 0 && tick.c !== p.c)) openToc(tabNow); tick.c = p.c; ruler(true);
  store();
}
let unsent = false;
const posKey = p => p.c + '.' + p.o + '.' + (p.pg || '');
function store(now) { // yalnız okur burada ilerlediyse yaz: açık duran pencere öbür cihazdaki daha yeni yeri ezmesin
  if (!R.b || R.mine == null) return; const p = here(), k = posKey(p);
  const abs = (R.sum[p.c] || 0) + p.o; if (R.abs != null && R.abs !== abs) { const d = abs - R.abs, sec = (Date.now() - R.absAt) / 1000; T.touch(d > 0 && d < 9000 && d / Math.max(.1, sec) < 80 ? d : 0); R.absAt = Date.now(); } else R.absAt ??= Date.now(); R.abs = abs; // çok hızlı geçilen sayfa hıza katılmaz
  if (k === R.mine) { if (now && unsent) { unsent = false; const o = R.b.pos; if (o && posKey(o) === k) D.savePos(R.b, { c: o.c, o: o.o, p: o.p, ...(o.pg && { pg: o.pg }) }, true); } return; }
  R.mine = k; unsent = !now; R.seen = Date.now(); D.savePos(R.b, { ...p, p: prog() }, now);
}
addEventListener('visibilitychange', () => { if (!R.b) return; if (document.hidden) { store(true); T.pause(); } else { T.begin(R.b.id, R.b.title); awake(); } });
addEventListener('pagehide', () => { if (R.b) { store(true); T.pause(); } });
for (const t of ['pointerdown', 'keydown', 'wheel']) addEventListener(t, () => { if (R.b) { T.touch(); awake(); } }, { passive: true });
/* Okurken ekran kapanmasın; 5 dakika dokunulmazsa bırak, pil bitmesin */
let lock, lockT, lockW; async function awake() {
  clearTimeout(lockT); if (!R.b || !V.awake || document.hidden) { lock?.release?.().catch(() => { }); lock = null; return; }
  lockT = setTimeout(() => { lock?.release?.().catch(() => { }); lock = null; }, 300000);
  if (lockW || lock && !lock.released) return; lockW = true; // aynı anda iki istek olursa biri hiç bırakılmaz, ekran açık kalır
  try { lock = await navigator.wakeLock?.request('screen'); if (!R.b || document.hidden) { lock?.release().catch(() => { }); lock = null; } } catch { lock = null; } lockW = false;
}
$('seek').oninput = e => { e.target.style.setProperty('--f', e.target.value / 10 + '%'); clearTimeout(R.sk); R.sk0 ||= here(); R.sk = setTimeout(() => { const from = R.sk0; R.sk0 = null; leap(() => { const k = e.target.value / 1000; if (R.orig()) return origGo(1 + Math.round(k * (R.b.pages - 1))); const t = k * R.all; let c = R.sum.findIndex(s => s > t) - 1; if (c < 0) c = R.d.chapters.length - 1; const o = Math.round(t - R.sum[c]); c === R.c ? layout(o) : chapter(c, o); }, from); }, 90); };
let scT; view.addEventListener('scroll', () => { if (!R.b || R.orig()) return; clearTimeout(scT); if (V.mode === 'page') { scT = setTimeout(() => { if (!tp?.drag && !anim && !picked() && Math.abs(view.scrollLeft - R.pg * R.adv) > 1) view.scrollLeft = R.pg * R.adv; }, 260); return; } scT = setTimeout(() => { R.off = firstY(); tick(); }, 140); }, { passive: true });

/* Uzak bir yere atlayınca kaldığın yere dönüş */
let backTo = null; const placeName = p => { const g = p.pg || pageAt(p.c, p.o); return g ? `s. ${g}` : `%${Math.floor((R.sum[p.c] + p.o) / R.all * 100)}`; };
function leap(fn, from = here()) { const live = !$('toast').hidden && backTo?.id === R.b.id; if (!live) backTo = { ...from, id: R.b.id }; fn(); const o = backTo; toast('Yerin değişti.', `${placeName(o)} konumuna dön`, () => { if (R.b?.id === o.id) jump(o); }); }

/* Sayfaya git */
$('bGo').onclick = () => { const n = R.b.pages && R.d.pages?.length || R.b.pages; $('goL').textContent = n ? `Sayfa numarası (1–${R.b.pages})` : 'Kitabın yüzdesi (0–100)'; $('goN').max = n ? R.b.pages : 100; $('goN').min = n ? 1 : 0; $('goN').value = ''; $('dGo').showModal(); };
$('goForm').onsubmit = e => { e.preventDefault(); const v = $('goN').value; if (v === '') return; $('dGo').close(); const n = +v; if (R.b.pages) { const g = Math.max(1, Math.min(R.b.pages, n)); leap(() => R.orig() ? origGo(g) : jump(offOf(g))); } else { const s = $('seek'); s.value = n * 10; s.oninput({ target: s }); } };
function jump(p, flash) {
  if (R.orig()) origGo(pageAt(p.c, p.o)); else if (p.c === R.c) layout(p.o); else chapter(p.c, p.o);
  if (flash && !R.orig()) { wrap(p.o, p.o + flash, { k: 'hit' }); index(); clearTimeout(R.fl); R.fl = setTimeout(() => { flow.querySelectorAll('mark[data-k=hit]').forEach(unwrap); index(); }, 2600); }
}

/* ---------- Okuma cetveli ---------- */
let rl = { i: 0, n: [], key: '' };
function lines() { // görünen sayfanın satırları, sütun sütun
  const b = view.getBoundingClientRect(), a = V.mode === 'scroll' ? firstY() : firstOn(R.pg), z = V.mode === 'scroll' ? Math.min(R.len, a + 6000) : pageEnd(), out = [];
  for (const [n, t] of R.nodes) { if (n + t.length <= a) continue; if (n >= z) break; if (t.parentElement.closest('a[data-n],sup')) continue; const q = document.createRange(); q.setStart(t, Math.max(0, a - n)); q.setEnd(t, Math.min(t.length, z - n));
    for (const x of q.getClientRects()) { if (x.width < 2 || x.left < b.left - 4 || x.left > b.right || x.bottom > b.bottom + 4 || x.top < b.top - 4) continue; const col = R.two && x.left > b.left + b.width / 2 ? 1 : 0, l = out.findLast(l => l.col === col && Math.abs((l.t + l.b) / 2 - (x.top + x.bottom) / 2) < V.size * .7); if (l) { l.t = Math.min(l.t, x.top); l.b = Math.max(l.b, x.bottom); l.x = Math.min(l.x, x.left); } else out.push({ col, t: x.top, b: x.bottom, x: x.left }); } }
  return out.sort((p, q) => p.col - q.col || p.t - q.t);
}
function ruler(auto) {
  const e = $('rule'); if (!R.b || !V.rule || R.orig()) { e.hidden = true; return; } if (V.rule) ls.set('ok.rule', V.rule);
  if (V.mode === 'scroll') { const h = V.size * V.line * V.ruleN, B = $('box').getBoundingClientRect(); e.className = 'k' + V.rule; e.style.cssText = `left:0;right:0;top:${B.height * .38}px;height:${h}px`; e.hidden = false; return; }
  const key = [R.c, R.pg, R.adv, V.size, V.line, V.font, V.para, $('stage').clientHeight].join(); clearTimeout(rl.w); const draw = () => {
    if (key !== rl.key) { rl.n = lines(); rl.i = rl.back ? Math.max(0, rl.n.length - V.ruleN) : 0; rl.back = false; rl.key = key; } if (!rl.n.length) { e.hidden = true; return; }
    rl.i = Math.max(0, Math.min(rl.n.length - 1, rl.i)); const a = rl.n[rl.i]; let k = rl.i; while (k < rl.n.length - 1 && k < rl.i + V.ruleN - 1 && rl.n[k + 1].col === a.col) k++; const B = $('box').getBoundingClientRect(), w = R.two ? (B.width - 72) / 2 : B.width, pad = 5;
    e.className = 'k' + V.rule; e.style.cssText = `left:${a.col ? w + 72 - 8 : -8}px;width:${w + 16}px;top:${a.t - B.top - pad}px;height:${rl.n[k].b - a.t + pad * 2}px`; e.hidden = false; };
  if (auto && key !== rl.key) { e.hidden = true; rl.w = setTimeout(() => { if (R.b) draw(); }, 215); } else draw();
}
function ruleStep(d) { const to = rl.i + d; if (!rl.n.length || to < 0 || to >= rl.n.length) { rl.back = d < 0; turn(d); return; } rl.i = to; ruler(); T.touch(); }
$('box').addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' || !V.rule || V.mode !== 'page' || R.orig() || !rl.n.length || e.buttons) return; const b = view.getBoundingClientRect(), col = R.two && e.clientX > b.left + b.width / 2 ? 1 : 0; let k = -1, m = 1e9; rl.n.forEach((l, i) => { if (l.col !== col) return; const g = Math.abs((l.t + l.b) / 2 - e.clientY); if (g < m) { m = g; k = i; } }); if (k >= 0 && k !== rl.i) { rl.i = k; ruler(); } });

/* Sol kenarda yukarı aşağı: parlaklık */
const eB = $('eB'); let br = null;
eB.addEventListener('touchstart', e => { br = { y: e.touches[0].clientY, x: e.touches[0].clientX, d: V.dim, on: false }; }, { passive: true });
eB.addEventListener('touchmove', e => { if (!br) return; const t = e.touches[0], dy = t.clientY - br.y; if (!br.on) { if (Math.abs(dy) < 14 || Math.abs(dy) < Math.abs(t.clientX - br.x) * 1.5) return; br.on = true; if (tp) tp.moved = tp.no = true; } V.dim = Math.round(Math.max(0, Math.min(80, br.d + dy / $('stage').clientHeight * 130))); $('dim').style.opacity = V.dim / 100; toast(`Parlaklık %${100 - V.dim}`, null, null, 900); }, { passive: true });
eB.addEventListener('touchend', () => { if (br?.on) look(false); br = null; }, { passive: true });

/* Dokunma, kaydırma, klavye */
let tp; const picked = () => { const s = getSelection(); return s && !s.isCollapsed && flow.contains(s.anchorNode); };
$('box').parentElement.addEventListener('pointerdown', e => { if (e.target.closest('dialog,.chrome')) { tp = null; return; } tp = { x: e.clientX, y: e.clientY, t: e.timeStamp, sel: picked() || !$('sel').hidden, id: e.pointerId }; });
// Sayfa parmağı izler; yarıda bırakırsan geri döner
const swiping = e => tp && V.mode === 'page' && !R.orig() && e.touches.length <= 1 && !e.target.closest('.chrome,dialog') && !picked();
$('read').addEventListener('touchmove', e => {
  if (!swiping(e)) return; const t = e.touches[0], dx = t.clientX - tp.x, dy = t.clientY - tp.y;
  if (tp.rule != null) { const k = Math.round((dy - tp.rule) / (V.size * V.line)); if (k) { tp.rule += k * V.size * V.line; ruleStep(Math.sign(k) * Math.min(Math.abs(k), 3)); } return; }
  if (!tp.drag) { if (tp.no || Math.hypot(dx, dy) < 9) return; if (V.rule && Math.abs(dy) > Math.abs(dx) * 1.3 && e.timeStamp - tp.t < 450 && !e.target.closest('#eB')) { tp.rule = dy; tp.moved = true; return; } if (Math.abs(dx) < Math.abs(dy) * 1.3 || e.timeStamp - tp.t > 450) { tp.no = true; return; } tp.drag = true; tp.moved = true; if (anim) { cancelAnimationFrame(anim); anim = 0; } $('sel').hidden = true; }
  const edge = dx > 0 && !R.pg || dx < 0 && R.pg === R.pages - 1; view.scrollLeft = R.pg * R.adv - dx * (edge ? .25 : 1); tp.dx = dx;
}, { passive: true });
$('read').addEventListener('touchend', e => { if (!tp?.drag) return; tp.drag = false; const v = Math.abs(tp.dx) / Math.max(1, e.timeStamp - tp.t); if (Math.abs(tp.dx) > R.adv * .28 || (Math.abs(tp.dx) > 34 && v > .28)) turn(tp.dx < 0 ? 1 : -1); else go(R.pg, true, R.off); }, { passive: true });
$('read').addEventListener('touchcancel', () => { if (tp?.drag) { tp.drag = false; go(R.pg, true, R.off); } }, { passive: true });
$('read').addEventListener('click', e => {
  if (e.target.closest('.chrome,dialog,#next,.edge')) return; const a = e.target.closest('#flow a'), m = e.target.closest('mark[data-m]');
  if (a?.dataset.n) return note(a.dataset.n); if (a?.dataset.g) return link(a.dataset.g); if (a) return;
  if (picked() || tp?.sel || tp?.moved) { if (!picked()) $('sel').hidden = true; return; }
  if (m) return editMark(m.dataset.m); const w = e.target.closest('[data-w]'); if (w) return who(w.textContent);
  if ($('dNote').open) return $('dNote').close(); if ($('dLook').open) return $('dLook').close();
  if (desk()) return; const x = e.clientX / innerWidth; if (V.mode === 'page' && x < .28) turn(-1); else if (V.mode === 'page' && x > .72) turn(1); else ui();
});
let wh = 0, wl = 0, wd = 0; $('read').addEventListener('wheel', e => {
  if (e.ctrlKey) { e.preventDefault(); if (e.timeStamp - wh > 90 && !R.orig()) { wh = e.timeStamp; resize(e.deltaY < 0 ? 1 : -1); } return; }
  if (V.mode !== 'page' || R.orig() || e.target.closest('dialog')) return; const d = Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX, a = Math.abs(d), run = e.timeStamp - wl < 90; // run: dokunmatik yüzeyin süzülmesi
  const more = a > wd * 1.6; wl = e.timeStamp; wd = a; if (a < 8 || e.timeStamp - wh < 240 || (run && !more && a < 90)) return; wh = e.timeStamp; turn(d > 0 ? 1 : -1);
}, { passive: false });
const resize = d => { V.size = Math.max(13, Math.min(34, V.size + d)); look(); toast(`Yazı boyutu ${V.size} px`, null, null, 1200); };
let cur; $('read').addEventListener('pointermove', () => { $('read').style.cursor = ''; clearTimeout(cur); cur = setTimeout(() => { if ($('read').classList.contains('focus')) $('read').style.cursor = 'none'; }, 1800); });
addEventListener('keydown', e => {
  if (!R.b || document.querySelector('dialog:modal') || /input|textarea|select/i.test(e.target.localName) && e.target.type !== 'range') return;
  const k = e.key; if (k === 'F11') { e.preventDefault(); return full(); } if ((e.ctrlKey || e.metaKey) && k.toLowerCase() === 'f') { e.preventDefault(); return openFind(); } if ((e.ctrlKey || e.metaKey) && /^[+=-]$/.test(k)) { e.preventDefault(); return resize(k === '-' ? -1 : 1); } if (e.ctrlKey || e.metaKey || e.altKey) return;
  const on = e.target.closest?.('button'); if (on && (k === ' ' || k === 'Enter')) return; if (e.target.type === 'range' && /Arrow|Home|End|Page/.test(k)) return;
  const f = { ArrowRight: () => turn(1), PageDown: () => turn(1), ' ': () => turn(e.shiftKey ? -1 : 1), ArrowLeft: () => turn(-1), PageUp: () => turn(-1), Home: () => jump({ c: here().c, o: 0 }), Escape: () => $('read').classList.contains('focus') ? full(false) : $('dNote').open ? $('dNote').close() : $('dLook').open ? $('dLook').close() : !$('sel').hidden ? getSelection().removeAllRanges() : desk() || $('read').classList.contains('ui') ? close() : ui(true), f: openFind, t: () => desk() && $('dToc').open ? panelOff() : openToc(0), h: () => openToc(3), k: () => openToc(4), c: () => { V.rule = V.rule ? 0 : ls.get('ok.rule', 1); look(false); ruler(); toast(V.rule ? 'Okuma cetveli açık.' : 'Okuma cetveli kapalı.', null, null, 1400); }, a: () => { ui(true); openLook(); }, b: bookmark, n: flip, End: () => chapter(here().c, 0, true), '+': () => resize(1), '-': () => resize(-1) };
  if (V.mode !== 'page' || R.orig()) { f.ArrowDown = null; } else { f.ArrowDown = () => V.rule ? ruleStep(1) : turn(1); f.ArrowUp = () => V.rule ? ruleStep(-1) : turn(-1); }
  const h = f[k] || f[k.toLowerCase()]; if (h) { e.preventDefault(); h(); }
});
let rsT, rsW = 0; new ResizeObserver(() => { const k = $('stage').clientWidth + 'x' + $('stage').clientHeight; if (k === rsW || !R.b) return; rsW = k; clearTimeout(rsT); rsT = setTimeout(() => { if (!R.b) return; R.orig() ? drawPages(true) : layout(); }, 90); }).observe($('stage'));
addEventListener('resize', plan);
addEventListener('keydown', e => { // kitaplıkta
  if (R.b || document.querySelector('dialog:modal')) return; const c = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
  if (c && k === 'o') { e.preventDefault(); pick(); } else if (c && k === 'f' && desk()) { e.preventDefault(); $('q').select(); } else if (k === 'escape' && grp) { grp = ''; shelf(); }
});
addEventListener('paste', e => { // kitaplıkta uzun bir metin yapıştırılırsa kitap yap
  if (R.b || document.querySelector('dialog:modal') || /input|textarea/i.test(e.target.localName)) return; const f = [...e.clipboardData.files], t = e.clipboardData.getData('text/plain');
  if (f.length) add(f); else if (t.trim().length > 200) { $('pX').value = t; ss.set('ok.draft', t); $('dAdd').showModal(); $('pT').focus(); }
});
document.fonts?.addEventListener?.('loadingdone', relay);

/* Dipnot ve iç bağlantılar */
const quote = (c, a, z) => { let t = TX(c).slice(a, z); for (const x of [...terms()].reverse()) if (x.c === c && x.o >= a && x.o + x.l <= z) t = t.slice(0, x.o - a) + t.slice(x.o - a + x.l); return air(t); }; // dipnot rakamları olmadan
const noteUp = () => { $('toast').hidden = true; if (!$('dNote').open) $('dNote').show(); document.activeElement?.closest('#dNote') && document.activeElement.blur(); $('dNote').scrollTop = 0; };
const pageEnd = () => V.mode === 'scroll' ? Math.min(R.len, R.off + 1800) : R.pg + 1 < R.pages ? firstOn(R.pg + 1) : R.len;
/** Kim bu, neydi bu? Yalnız okuduğun yere kadar bakar. */
function who(word) {
  const all = terms(), people = cast(), known = [...all.filter(x => x.t).map(x => x.t), ...people.flatMap(keysOf)]; let base = X.stem(word, known); if (!known.includes(base) && !/['’]/.test(word)) base = X.stem(word, known, R.freq ||= X.frequency(R.d.chapters.flatMap((_, c) => { const t = TX(c), p = [...BX(c)]; return p.map((a, i) => t.slice(a, p[i + 1])); })));
  if (base.length < 2) return toast('Bir isim ya da kelime seç.'); const kp = people.find(p => keysOf(p).includes(base)), bases = kp ? keysOf(kp) : [base], end = pageEnd(), hits = [];
  for (let c = 0; c <= R.c; c++) { let h = []; for (const x of bases) h.push(...X.places(TX(c), x, c === R.c ? end : undefined, BX(c))); if (bases.length > 1) h = h.sort((p, q) => p[0] - q[0] || q[1] - p[1]).filter((x, i, l) => !i || x[0] >= l[i - 1][1]); for (const [a, z] of h) hits.push([c, a, z]); }
  const ns = [...new Set(all.filter(x => x.t === base && before(x, R.c, end)).map(x => R.d.notes[x.id]))].slice(0, 2), box = $('dNote').firstElementChild; box.textContent = '';
  const el = (t, p) => Object.assign(document.createElement(t), p), first = hits[0], show = kp ? kp.ad : first ? TX(first[0]).slice(first[1], first[1] + base.length) : word.trim();
  const hd = el('div', { className: 'kh' }), kb = el('button', { className: 'btn o', textContent: kp ? 'Notu düzenle' : 'Deftere ekle', onclick: () => { $('dNote').close(); openKisi(kp || { ad: show }); } }); hd.append(el('h2', { textContent: show }), kb); box.append(hd);
  if (kp) { if (kp.n) box.append(el('p', { className: 'kn', textContent: kp.n })); if (kp.b !== R.b.id && S.books.has(kp.b)) box.append(el('p', { className: 'say', textContent: `${S.books.get(kp.b).title} kitabında eklemişsin.` })); } for (const h of ns) { const f = document.createElement('div'); f.append(clean(parseHTML(h))); box.append(f); }
  const old = hits.filter(([c, a]) => c < R.c || a < (R.off || 0)), pg = (c, o) => { const g = pageAt(c, o); return g ? 's. ' + g : R.d.chapters[c].t; };
  box.append(el('p', { className: 'say', textContent: !hits.length ? 'Buraya kadar geçmiyor.' : !old.length ? 'İlk kez bu sayfada geçiyor.' : `Buraya kadar ${hits.length} kez geçti, ilki ${pg(first[0], first[1])}. Sonrası gösterilmiyor.` }));
  const list = document.createElement('div'); list.className = 'say'; const row = ([c, a, z]) => { const t = TX(c); let [i, j] = X.sentence(t, a, z, ...X.around(BX(c), a, t.length)); if (j - i > 260) { i = Math.max(i, a - 110); j = Math.min(j, z + 130); } const b = el('button', { className: 'li' }); b.innerHTML = `${esc(quote(c, i, a))}<em class="h">${esc(t.slice(a, z))}</em>${esc(quote(c, z, j))}<small>${esc(pg(c, a))}</small>`; b.onclick = () => { $('dNote').close(); leap(() => jump({ c, o: a }, z - a)); }; return b; };
  const pick = old.length > 8 ? [...old.slice(0, 2), null, ...old.slice(-5)] : old; for (const x of pick) list.append(x ? row(x) : (() => { const b = el('button', { className: 'li more', textContent: `Aradaki ${old.length - 7} yeri de göster` }); b.onclick = () => b.replaceWith(...old.slice(2, -5).slice(0, 200).map(row)); return b; })());
  box.append(list); noteUp();
}
/* ---------- Karakter defteri ---------- */
const keysOf = p => [...new Set([p.ad, ...(p.al || '').split(',')].map(x => low(x).replace(/\s+/g, ' ').trim()).filter(x => x.length > 1))];
/** Bu kitapta görünen kişiler: burada eklenenler ve aynı serinin öbür kitaplarından gelenler. */
function cast() {
  const of = serOf(), key = id => of.get(id)?.k || (S.seri[id]?.s ? K.keyOf(S.seri[id].s) : ''), me = key(R.b.id);
  return [...S.kisi.values()].filter(p => p.b === R.b.id || me && (key(p.b) === me || p.s && K.keyOf(p.s) === me)).sort((a, b) => a.ad.localeCompare(b.ad, 'tr'));
}
/** Okuduğun yere kadar geçen isimler. Bölüm sayımları saklanır, yalnız içinde bulunulan bölüm yeniden sayılır. */
async function people() {
  const d = R.d, p = here(), end = R.orig() ? p.o : pageEnd(), key = p.c + '.' + end; if (R.kisi?.key === key) return R.kisi.l; const cs = [];
  for (let c = 0; c <= p.c; c++) { const ch = d.chapters[c]; cs.push(c === p.c ? K.count(TX(c), BX(c), end) : ch.kn?.n === ch.n ? ch.kn.q : (ch.kn = { n: ch.n, q: K.count(TX(c), BX(c)) }).q); if (c % 4 === 3) { await new Promise(r => setTimeout(r)); if (R.d !== d) return []; } }
  const l = K.names(cs); R.kisi = { key, l }; return l;
}
let kp; function openKisi(p) {
  kp = p; $('hKisi').textContent = p.id ? 'Kişiyi düzenle' : 'Kişi ekle'; $('pAd').value = p.ad || ''; $('pAl').value = p.al || ''; $('pN').value = p.n || ''; $('pDel').hidden = !p.id;
  const s = serOf().get(R.b.id); $('pI').textContent = s ? `${s.s} serisinin bütün kitaplarında görünür.` : 'Kitaba seri verirsen öbür kitaplarında da görünür.'; $('dKisi').showModal(); if (p.ad) $('pN').focus(); else $('pAd').focus();
}
$('kisiForm').onsubmit = async e => { e.preventDefault(); const ad = $('pAd').value.trim().slice(0, 80); if (!ad) return $('pAd').focus(); $('dKisi').close(); await D.saveKisi({ b: R.b.id, s: serOf().get(kp.b || R.b.id)?.s || '', ...kp, ad, al: $('pAl').value.trim().slice(0, 200), n: $('pN').value.trim().slice(0, 2000) }); toast(kp.id ? 'Kaydedildi.' : `${ad} deftere eklendi.`, null, null, 1800); };
$('pDel').onclick = async () => { const p = kp; $('dKisi').close(); await D.delKisi(p.id); toast(`${p.ad} silindi.`, 'Geri al', () => D.saveKisi(p)); };
async function castTab() {
  const L = $('tocList'), b = R.b, mine = cast(), draw = l => {
    const has = new Set(mine.flatMap(keysOf)), of = k => l?.find(x => x.k === k), at = x => { const g = pageAt(...x.z); return `${x.n} kez, en son ${g ? 's. ' + g : R.d.chapters[x.z[0]].t}`; }, more = (l || []).filter(x => !has.has(x.k)).slice(0, 30);
    L.innerHTML = (mine.length ? mine.map(p => { const x = keysOf(p).map(of).find(Boolean); return `<div class="nt ki"><button class="li" data-who="${esc(p.ad)}"><b>${esc(p.ad)}</b>${p.n ? `<span>${esc(p.n.slice(0, 220))}</span>` : ''}<small>${esc([x ? at(x) : l && 'Buraya kadar geçmedi', p.b !== b.id && S.books.get(p.b)?.title].filter(Boolean).join(', '))}</small></button><button class="ib" data-kisi="${esc(p.id)}" aria-label="${esc(p.ad)} notunu düzenle">${ico('dots')}</button></div>`; }).join('') : '<p class="none">Karakterlere kısa notlar düş: kim, kimin tarafında, nerede tanıştın. Metinde adını seçip “Kim bu?” deyince notun çıkar.</p>')
      + '<div class="in"><button class="btn o" id="kNew">Kişi ekle</button></div>' + (more.length ? '<h3 class="sub">Buraya kadar geçen isimler</h3>' + more.map(x => `<div class="nt ki"><button class="li" data-who="${esc(x.ad)}"><b>${esc(x.ad)}</b><small>${esc(at(x))}</small></button><button class="ib" data-add="${esc(x.ad)}" aria-label="${esc(x.ad)} adını deftere ekle">${ico('add')}</button></div>`).join('') : '');
    $('kNew').onclick = () => openKisi({}); };
  draw(R.kisi?.l); const l = await people(); if (R.b === b && tabNow === 4 && $('dToc').open) draw(l);
}
/* ---------- Nerede kalmıştım? Yalnız kitabın kendi metni, yalnız okunan yere kadar ---------- */
const ago = g => g < 1 ? 'Bugün' : g < 2 ? 'Dün' : g < 14 ? `${Math.floor(g)} gün önce` : g < 60 ? `${Math.floor(g / 7)} hafta önce` : g < 730 ? `${Math.floor(g / 30.4)} ay önce` : `${Math.floor(g / 365)} yıl önce`;
/** c/o'dan geriye en çok n harf, cümle başından; bölüm başındaysa öncekinin sonu. */
function lately(c, o, n) { while (c > 0 && o < 80) { c--; o = R.d.chapters[c].n; } const t = TX(c), bs = [...BX(c)].filter(x => x < o).sort((a, b) => a - b), out = []; let from = Math.max(0, o - n); const p = bs.find(x => x >= from && o - x > n * .4); if (p != null) from = p; else if (from) from = X.sentence(t, from, from + 1, ...X.around(BX(c), from, t.length))[0]; const cuts = [from, ...bs.filter(x => x > from), o]; for (let i = 0; i < cuts.length - 1; i++) { const s = quote(c, cuts[i], cuts[i + 1]).trim(); if (s) out.push(s); } return { c, from, l: out }; }
async function recap(gap) {
  const b = R.b, p = here(), box = $('rcB'), pg = (c, o) => { const g = pageAt(c, o); return g ? 's. ' + g : ''; }, abs = (c, o) => R.sum[c] + o, me = abs(p.c, p.o), last = lately(p.c, p.o, 620), ms = marksOf(b).filter(m => m.k !== 'bm' && abs(m.c, m.s) <= me).sort((x, y) => (y.at || 0) - (x.at || 0)).slice(0, 3);
  $('rcI').textContent = [gap ? ago(gap) + ' bıraktın' : '', `%${Math.floor(prog() * 100)}`, pg(p.c, p.o), R.d.chapters[p.c].t].filter(Boolean).join(' · ');
  box.innerHTML = (last.l.length ? `<h3>Son okuduğun satırlar</h3><div class="say2">${last.l.map(x => `<p>${esc(x)}</p>`).join('')}</div>` : '') + '<div id="rcK"></div>' + (ms.length ? `<h3>Son altını çizdiklerin</h3>${ms.map(m => `<button class="li" data-m="${esc(m.id)}" style="--m:${COL[m.k]}">${esc(m.t.slice(0, 220))}${m.n ? `<small><b>Not:</b> ${esc(m.n)}</small>` : ''}</button>`).join('')}` : '');
  if (!$('dRecap').open) $('dRecap').showModal(); $('dRecap').scrollTop = 0; $('rcGo').focus({ preventScroll: true });
  const l = await people(); if (R.b !== b || !$('dRecap').open) return; const mine = cast(), near = [];
  for (const x of l) { const at = abs(...x.z); if (at < me - 16000) continue; let n = 0; for (let c = Math.max(0, p.c - 2); c <= p.c; c++) { const from = Math.max(0, me - 16000 - R.sum[c]), to = c === p.c ? p.o : R.d.chapters[c].n; if (from < to) n += X.places(TX(c), x.k, to, BX(c)).filter(([a]) => a >= from).length; } if (n) near.push([n, x]); }
  const rows = near.sort((a, b) => b[0] - a[0]).slice(0, 5).map(([, x]) => { const k = mine.find(q => keysOf(q).includes(x.k)); let [c, o] = x.z; if (abs(c, o) > me) { const h = X.places(TX(p.c), x.k, p.o, BX(p.c)).at(-1); if (h) { c = p.c; o = h[0]; } } let t = k?.n; if (!t) { const T0 = TX(c); let [i, j] = X.sentence(T0, o, o + x.ad.length, ...X.around(BX(c), o, T0.length)); if (j - i > 170) { i = Math.max(i, o - 60); j = Math.min(j, o + 110); } t = quote(c, i, j).trim(); } return `<button class="li" data-who="${esc(x.ad)}"><b>${esc(x.ad)}</b><span${k?.n ? '' : ' class="q"'}>${esc(t)}</span></button>`; });
  $('rcK').innerHTML = rows.length ? '<h3>Bu sıralar sahnede olanlar</h3>' + rows.join('') : '';
}
$('rcGo').onclick = () => $('dRecap').close(); $('rcB').onclick = e => { const w = e.target.closest('[data-who]'), m = e.target.closest('[data-m]'); if (w) { $('dRecap').close(); who(w.dataset.who); } if (m) { const x = S.marks.get(m.dataset.m); $('dRecap').close(); if (x) leap(() => jump({ c: x.c, o: x.s })); } };
function note(id) { const h = R.d.notes[id]; if (!h) return; const box = $('dNote').firstElementChild; box.textContent = ''; box.append(clean(parseHTML(h))); noteUp(); }
function link(g) { const has = (c, q) => c.h.includes(`data-id="${esc(q)}"`); let q = g, c = R.d.chapters.findIndex(x => has(x, g)); if (c < 0) { q = g.split('-')[0] + '-'; c = R.d.chapters.findIndex(x => has(x, q)); } if (c < 0) return; const back = here(); if (c !== R.c) chapter(c); const el = [...flow.querySelectorAll('[data-id]')].find(e => e.dataset.id === q); if (el) { const r = document.createRange(); r.selectNodeContents(flow); r.setEndBefore(el); layout(Math.min(r.toString().length, R.len)); } return back; }
flow.addEventListener('click', e => { const a = e.target.closest('a[data-g]'); if (a) { const b = here(); setTimeout(() => toast('Bağlantıya gittin.', 'Geri dön', () => jump(b))); } }, true);

/* ---------- Vurgular ---------- */
const unwrap = m => { const p = m.parentNode; while (m.firstChild) p.insertBefore(m.firstChild, m); m.remove(); p.normalize(); };
function wrap(s, e, m) {
  for (const [n, t] of R.nodes.slice()) { const a = Math.max(s, n), z = Math.min(e, n + t.length); if (a >= z || !t.parentNode) continue; let x = t; if (a > n) x = x.splitText(a - n); if (z - a < x.length) x.splitText(z - a); const k = document.createElement('mark'); k.dataset.k = m.k; if (m.id) k.dataset.m = m.id; if (m.n) k.dataset.note = 1; x.before(k); k.append(x); }
}
function paint() { // sondan başa: öndeki düğümler yerinde kalır, dizin bir kez kurulur
  flow.querySelectorAll('mark').forEach(unwrap); index(); let next = Infinity;
  const txt = R.d.chapters[R.c].fixed ? flow.textContent : ''; for (let m of marksOf(R.b).filter(m => m.c === R.c && m.k !== 'bm').reverse()) { if (txt) { const h = X.heal(txt, m); if (h !== m) D.keepMark(m = h); } if (m.e > next) index(); wrap(m.s, m.e, m); next = m.s; } index();
}
function selRange() { const s = getSelection(); if (!picked()) return null; const r = s.getRangeAt(0), q = document.createRange(); q.selectNodeContents(flow); q.setEnd(r.startContainer, r.startOffset); const a = q.toString().length, t = r.toString(), l = t.length - t.trimStart().length; if (!t.trim()) return null; const f = r.cloneContents(); f.querySelectorAll('a[data-n]').forEach(x => x.remove()); return { c: R.c, s: a + l, e: a + l + t.trim().length, t: [...f.childNodes].map(x => x.textContent).join(f.querySelector('p') ? '\n' : '').trim() || t.trim() }; } // dipnot numaraları alıntıya girmez
const COL = { y: '#e2b714', g: '#4f9d5b', b: '#4a8bd0', p: '#d0588a' }, CN = { y: 'Sarı', g: 'Yeşil', b: 'Mavi', p: 'Pembe' };
$('sel').innerHTML = Object.entries(COL).map(([k, c]) => `<button data-k="${k}" aria-label="${CN[k]} vurgula"><i style="background:${c}"></i></button>`).join('') + '<button data-a="n">Not</button><button data-a="c">Kopyala</button><b></b><button data-a="w">Kim bu?</button><a target="_blank" rel="noopener">Çevir</a><button data-a="f">Düzelt</button>';
let sel, selT; document.addEventListener('selectionchange', () => { clearTimeout(selT); selT = setTimeout(() => {
  const was = sel; sel = R.b && !R.orig() ? selRange() : null; const box = $('sel'); if (!sel) { if (!box.contains(document.activeElement)) box.hidden = true; sel = box.hidden ? null : was; return; }
  box.querySelector('a').href = 'https://translate.google.com/?sl=auto&tl=tr&op=translate&text=' + encodeURIComponent(sel.t.slice(0, 1800)); box.hidden = false;
  const r = getSelection().getRangeAt(0).getBoundingClientRect(), w = box.offsetWidth, bh = box.offsetHeight, touch = matchMedia('(pointer:coarse)').matches;
  box.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px';
  box.style.top = touch ? (r.bottom + bh + 26 < innerHeight - 30 ? Math.max(r.bottom + 14, 60) : Math.max(8, r.top - bh - 62)) + 'px' : (r.top > bh + 18 ? r.top - bh - 10 : Math.min(innerHeight - bh - 10, r.bottom + 10)) + 'px';
}, 180); });
$('sel').addEventListener('pointerdown', e => { if (!e.target.closest('a')) e.preventDefault(); });
$('sel').onclick = async e => {
  const b = e.target.closest('button'); if (!b || !sel) return; const s = sel, off = () => { getSelection().removeAllRanges(); $('sel').hidden = true; };
  if (b.dataset.a === 'w') { off(); return who(s.t.slice(0, 80)); } if (b.dataset.a === 'f') { off(); return openFix(s); }
  if (b.dataset.a === 'c') { await navigator.clipboard.writeText(s.t).then(() => toast('Kopyalandı.'), () => toast('Kopyalanamadı.')); return off(); }
  const m = await D.saveMark({ ...spot(s.c, s.s), b: R.b.id, c: s.c, s: s.s, e: s.e, t: s.t.slice(0, 1500), k: b.dataset.k || 'y', n: '' }); off(); repaint(); if (b.dataset.a === 'n') editMark(m.id);
};
const spot = (c, o) => ({ ct: R.d.chapters[c]?.t || '', sp: R.orig() ? R.op : pageAt(c, o) }); // not listesinde görünecek yer
/* ---------- Yerinde düzeltme ---------- */
const UP = '⁰¹²³⁴⁵⁶⁷⁸⁹'; let fix; // düzenlerken dipnot numaraları üst simge görünür, kaydederken geri çevrilir
const digits = t => t.replace(/(?<=[\p{L}.,;:!?’”"])\d{1,3}(?!\d)/gu, x => x.replace(/\d/g, d => UP[d]));
function openFix(s) {
  const n0 = nodeAt(s.s)[1], box = n0.parentElement.closest('p,h1,h2,h3,h4,h5,h6,li,td,blockquote') || flow, ins = R.nodes.filter(([, t]) => box.contains(t)); if (!ins.length) return;
  const a = ins[0][0], z = ins.at(-1)[0] + ins.at(-1)[1].length, full = flow.textContent, [i, j] = X.sentence(full, Math.max(a, s.s), Math.min(z, s.e), a, z); let view = full.slice(i, j);
  for (const [n, t] of [...ins].reverse()) if (t.parentElement.closest('a[data-n]') && n >= i && n + t.length <= j) view = view.slice(0, n - i) + t.data.replace(/\d/g, d => UP[d]) + view.slice(n - i + t.length);
  fix = { c: R.c, s: i, a, from: full.slice(i, j) }; $('fOld').textContent = view; $('fNew').value = view; $('fRef').hidden = !/[⁰-⁹¹²³]/.test(view); $('dFix').showModal(); $('fNew').focus();
}
$('fixForm').onsubmit = async e => {
  e.preventDefault(); let { from, s, c, a } = fix, to = $('fNew').value.replace(/\s+/g, ' ').trim().replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g, d => UP.indexOf(d)); $('dFix').close(); if (to === from) return;
  if (!to) { const k = Math.max(a, s - 12), pre = flow.textContent.slice(k, s); if (!pre.trim()) return toast('Paragrafın tamamı silinemez.'); from = pre + from; to = pre.trimEnd(); s = k; }
  const m = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 8), b: R.b.id, c, s, e: s + from.length, t: from, n: to, k: 'ed', ...spot(c, s) };
  S.marks.set(m.id, m); await editsNow(); await D.saveMark(m); toast('Düzeltildi.', 'Geri al', () => undoFix(m.id));
};
async function undoFix(id) { await D.delMark(id); await editsNow(); toast('Eski hali geri geldi.'); if ($('dToc').open && tabNow === 1) openToc(1); }
/** Kayıtlı düzeltmeleri kitabın metnine işler, silinenleri geri alır. Başka cihazdan gelenler de buradan geçer. */
async function syncEdits(b, d) {
  const want = new Map([...S.marks.values()].filter(m => m.b === b.id && m.k === 'ed').map(m => [m.id, m])), done = d.applied || []; if (!want.size && !done.length) return null; const moved = {}; let dirty = false;
  const put = (c, from, to, near) => { const ch = d.chapters[c]; if (!ch) return null; const root = parseHTML(ch.h), x = X.replaceIn(root, from, to, near); if (!x) return null; ch.h = root.innerHTML; ch.x = root.textContent; ch.y = null; ch.n = ch.x.length; ch.fixed = 1; (moved[c] ||= []).push(x.ops); if (d.pages) for (const p of d.pages) if (p[0] === c) p[1] = X.shift(p[1], x.ops); dirty = true; return x; };
  for (const a of [...done].reverse()) if (want.get(a.id)?.n !== a.b) { if (a.ok) put(a.c, a.b, a.a, a.s); done.splice(done.indexOf(a), 1); dirty = true; }
  for (const m of [...want.values()].sort((x, y) => (x.at || 0) - (y.at || 0))) if (!done.some(a => a.id === m.id)) { const x = put(m.c, m.t, m.n, m.s); done.push({ id: m.id, c: m.c, s: x ? x.at : m.s, a: m.t, b: m.n, ok: !!x }); dirty = true; }
  if (!dirty) return null; d.applied = done; await D.saveBody(b.id, d); return moved;
}
async function editsNow() { // açık kitapta: yeri ve vurguları kaydırarak yeniden çiz
  if (!R.b) return; const moved = await syncEdits(R.b, R.d); if (!moved) return; R.sum = [0]; for (const c of R.d.chapters) R.sum.push(R.sum.at(-1) + c.n); R.all = R.sum.at(-1) || 1; R.terms = null; R.freq = null; terms();
  const go2 = (c, o) => (moved[c] || []).reduce((v, ops) => X.shift(v, ops), o); for (const m of marksOf(R.b)) if (moved[m.c]) { const s = go2(m.c, m.s), e = go2(m.c, m.e); if (s !== m.s || e !== m.e) D.keepMark({ ...m, s, e }); }
  if (!R.orig()) chapter(R.c, go2(R.c, R.off || 0));
}
function repaint() { if (!R.b || R.orig()) return; const o = R.off; paint(); R.off = o; tick(); }
let em; function editMark(id) { em = S.marks.get(id); if (!em) return; $('mCol').hidden = em.k === 'bm'; $('mCol').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === em.k)); $('mText').textContent = em.t.length > 400 ? em.t.slice(0, 400) + '…' : em.t; $('mNote').value = em.n || ''; $('mDel').textContent = em.k === 'bm' ? 'Yer imini sil' : 'Vurguyu sil'; $('dMark').showModal(); }
$('mCol').innerHTML = Object.entries(COL).map(([k, c]) => `<button type="button" data-k="${k}" aria-label="${CN[k]}"><i style="background:${c}"></i></button>`).join(''); $('mCol').onclick = e => { const b = e.target.closest('button'); if (b) $('mCol').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); };
$('markForm').onsubmit = async e => { e.preventDefault(); $('dMark').close(); await D.saveMark({ ...em, k: em.k === 'bm' ? 'bm' : $('mCol').querySelector('[aria-pressed=true]')?.dataset.k || em.k, n: $('mNote').value.trim() }); repaint(); };
$('mDel').onclick = async () => { const m = em; $('dMark').close(); await D.delMark(m.id); repaint(); toast(m.k === 'bm' ? 'Yer imi silindi.' : 'Vurgu silindi.', 'Geri al', async () => { await D.saveMark({ ...m }); repaint(); }); };
function onPage(m) { if (R.orig()) return m.pg ? m.pg === R.op : pageAt(m.c, m.s) === R.op; if (m.c !== R.c) return false; if (V.mode === 'scroll') return Math.abs(m.s - R.off) < 300; const a = R.off, z = R.pg + 1 < R.pages ? firstOn(R.pg + 1) : R.len + 1; return m.s >= a && m.s < z; }
async function bookmark() { const m = marksOf(R.b).find(x => x.k === 'bm' && onPage(x)); if (m) await D.delMark(m.id); else { const p = here(), t = R.orig() ? `Sayfa ${R.op}` : flow.textContent.slice(p.o, p.o + 140).trim(); await D.saveMark({ ...spot(p.c, p.o), b: R.b.id, c: p.c, s: p.o, e: p.o, t, k: 'bm', n: '', ...(p.pg && { pg: p.pg }) }); } tick(); toast(m ? 'Yer imi kaldırıldı.' : 'Yer imi eklendi.', null, null, 1800); }
$('bMark').onclick = bookmark;

/* ---------- İçindekiler, notlar, arama ---------- */
let tabNow = 0;
function panelOff() { $('dToc').close(); ls.set('ok.panel', false); }
function openToc(tab) {
  const L = $('tocList'), d = $('dToc'); tabNow = tab; d.querySelectorAll('[data-tab]').forEach((b, i) => b.setAttribute('aria-selected', i === tab)); L.hidden = tab === 2; $('findBox').hidden = tab !== 2;
  if (tab === 4) castTab(); else if (tab === 3) L.innerHTML = mapHTML(); else
  if (tab === 2) { if (!d.open) desk() ? d.show() : d.showModal(); if (desk()) ls.set('ok.panel', true); $('fq').select(); return; }
  if (tab >= 3) { /* harita, kişiler */ } else if (!tab) { const c = here().c, cur = R.d.toc.reduce((a, t, i) => t.c <= c ? i : a, 0); L.innerHTML = R.d.toc.map((t, i) => { const pg = R.d.pages?.length ? R.d.pages.findIndex(p => p[0] === t.c) + 1 : 0; return `<button class="li" data-i="${i}" style="padding-left:${20 + Math.min(4, t.d) * 16}px"${i === cur ? ' aria-current="true"' : ''}>${esc(t.t)}${pg ? `<small>Sayfa ${pg}</small>` : ''}</button>`; }).join(''); }
  else {
    const ms = marksOf(R.b); L.innerHTML = ms.length ? ms.map(m => `<div class="nt" style="--m:${COL[m.k] || 'var(--acc)'}"><button class="li" data-m="${esc(m.id)}">${esc(m.t.slice(0, 220))}${m.n ? `<small><b>Not:</b> ${esc(m.n)}</small>` : ''}<small>${m.k === 'bm' ? 'Yer imi, ' : ''}${esc(R.d.chapters[m.c]?.t || '')}${R.d.pages?.length ? ', s. ' + (m.pg || pageAt(m.c, m.s)) : ''}</small></button><button class="ib" data-e="${esc(m.id)}" aria-label="Düzenle">${ico('dots')}</button></div>`).join('') + '<div class="in"><button class="btn o" id="allN">Hepsini kopyala</button></div>' : '<p class="none">Henüz not yok. Metinde bir cümle seçip renk ver ya da yer imi düğmesine bas.</p>';
    const fx = [...S.marks.values()].filter(m => m.b === R.b.id && m.k === 'ed').sort((a, b) => a.c - b.c || a.s - b.s); if (fx.length) L.insertAdjacentHTML('beforeend', `<h3 class="sub">Düzeltmelerin</h3>` + fx.map(m => `<div class="nt fx"><button class="li" data-m="${esc(m.id)}">${esc(digits(m.n.slice(0, 200)))}<small><s>${esc(digits(m.t.slice(0, 200)))}</s></small><small>${esc(m.ct || '')}${m.sp ? ', s. ' + m.sp : ''}</small></button><button class="btn o" data-undo="${esc(m.id)}">Geri al</button></div>`).join(''));
    if (ms.length) $('allN').onclick = () => navigator.clipboard.writeText(`${R.b.title}\n\n` + ms.map(m => `${R.d.chapters[m.c]?.t}: “${m.t}”${m.n ? '\n→ ' + m.n : ''}`).join('\n\n')).then(() => toast('Notlar kopyalandı.'), () => toast('Kopyalanamadı.'));
  }
  if (!d.open) { desk() ? d.show() : d.showModal(); document.activeElement?.blur(); } if (desk()) ls.set('ok.panel', true); const cur = !tab && L.querySelector('[aria-current]'); d.scrollTop = cur ? cur.offsetTop - d.clientHeight / 2 : 0;
}
$('bToc').onclick = () => desk() && $('dToc').open ? panelOff() : openToc(desk() ? tabNow : 0); $('dToc').querySelectorAll('[data-tab]').forEach((b, i) => b.onclick = () => openToc(i)); $('dToc').querySelector('[data-x]').onclick = panelOff;
const panelDone = () => { if (!desk()) $('dToc').close(); };
$('tocList').addEventListener('click', e => { const un = e.target.closest('[data-undo]'); if (un) return undoFix(un.dataset.undo); const wh = e.target.closest('[data-who]'), ks = e.target.closest('[data-kisi]'), ka = e.target.closest('[data-add]'); if (ks) return openKisi(S.kisi.get(ks.dataset.kisi)); if (ka) return openKisi({ ad: ka.dataset.add }); if (wh) { panelDone(); return who(wh.dataset.who); } const mp = e.target.closest('[data-map]'); if (mp) return mapGo(mp, e); const t = e.target.closest('[data-i]'), m = e.target.closest('[data-m]'), d = e.target.closest('[data-e]'); if (d) { panelDone(); return editMark(d.dataset.e); } if (t) { panelDone(); const x = R.d.toc[t.dataset.i]; leap(() => x.g && !R.orig() ? link(x.g) : jump({ c: x.c, o: 0 })); ui(false); } if (m) { panelDone(); const x = S.marks.get(m.dataset.m); leap(() => jump({ c: x.c, o: x.s })); ui(false); } });
/* ---------- Kitap haritası: her bölüm bir şerit, uzunluğu metin kadar ---------- */
function mapHTML() {
  const p = here(), ms = marksOf(R.b), fx = [...S.marks.values()].filter(m => m.b === R.b.id && m.k === 'ed'), big = Math.max(...R.d.chapters.map(c => c.n), 1);
  return `<p class="none" style="padding-bottom:6px">Şeride dokun, oraya git. Dolu kısım okuduğun yer.</p><div class="map">` + R.d.chapters.map((ch, c) => {
    const at = c < p.c ? 100 : c === p.c ? p.o / Math.max(1, ch.n) * 100 : 0, dot = m => `<b style="left:${Math.min(100, m.s / Math.max(1, ch.n) * 100)}%;--m:${COL[m.k] || 'var(--ink)'}"${m.k === 'bm' ? ' class="bm"' : m.k === 'ed' ? ' class="ed"' : ''}></b>`, pg = R.d.pages?.length ? R.d.pages.findIndex(x => x[0] === c) + 1 : 0;
    return `<button data-map="${c}"${c === p.c ? ' aria-current="true"' : ''}><span>${esc(ch.t)}</span><small>${pg ? 's. ' + pg : ''}</small><i style="width:${Math.max(3, ch.n / big * 100)}%"><em style="width:${at}%"></em>${c === p.c ? `<u style="left:${at}%"></u>` : ''}${[...ms, ...fx].filter(m => m.c === c).map(dot).join('')}</i></button>`; }).join('') + `</div><p class="none key"><b class="bm"></b> yer imi <b style="--m:${COL.y}"></b> vurgu <b class="ed"></b> düzeltme</p>`;
}
function mapGo(b, e) { const c = +b.dataset.map, q = b.querySelector('i').getBoundingClientRect(), k = e.detail === 0 || e.clientX > q.right + 12 || e.clientY < q.top - 6 ? 0 : Math.max(0, Math.min(1, (e.clientX - q.left) / q.width)); panelDone(); leap(() => jump({ c, o: Math.min(R.d.chapters[c].n - 1, Math.round(k * R.d.chapters[c].n)) })); ui(false); }
function openFind() { full(false); openToc(2); }
$('bFind').onclick = openFind;
let fT; $('fq').oninput = () => { clearTimeout(fT); fT = setTimeout(search, 220); };
const air = s => s.replace(/([.!?…”"’])(?=[\p{Lu}“"—])/gu, '$1 '); // paragraf birleşimlerine boşluk
async function search() {
  if (!R.d) return; const d = R.d;
  const q = low($('fq').value.trim()), L = $('fList'), run = search.n = (search.n || 0) + 1; if (q.length < 2) { L.innerHTML = ''; return; } const out = []; let n = 0;
  for (let c = 0; c < R.d.chapters.length; c++) { if (c % 6 === 5) { await new Promise(r => setTimeout(r)); if (run !== search.n || R.d !== d) return; } const ch = d.chapters[c], T = ch.x ??= parseHTML(ch.h).textContent, t = low(T); for (let i = t.indexOf(q); i >= 0; i = t.indexOf(q, i + q.length)) { n++; if (out.length < 300) out.push([c, i, T]); } }
  L.innerHTML = `<p class="none" style="padding-block:4px 10px">${n ? `${n} sonuç${n > 300 ? ', ilk 300 tanesi' : ''}` : 'Sonuç yok.'}</p>` + out.map(([c, i, T]) => `<button class="li" data-c="${c}" data-o="${i}">${i > 50 ? '…' : ''}${esc(air(T.slice(Math.max(0, i - 50), i)))}<em class="h">${esc(T.slice(i, i + q.length))}</em>${esc(air(T.slice(i + q.length, i + q.length + 70)))}…<small>${esc(R.d.chapters[c].t)}${R.d.pages?.length ? ', s. ' + pageAt(c, i) : ''}</small></button>`).join('');
}
$('fList').onclick = e => { const b = e.target.closest('.li'); if (!b) return; panelDone(); leap(() => jump({ c: +b.dataset.c, o: +b.dataset.o }, $('fq').value.trim().length)); ui(false); };

/* ---------- Özgün PDF sayfaları ---------- */
let io, tasks = new Map();
function pdfOff() { io?.disconnect(); io = null; for (const t of tasks.values()) t.cancel?.(); tasks.clear(); pagesEl.textContent = ''; R.pdf?.destroy?.(); R.pdf = null; }
async function origOpen(pg) {
  R.op = pg || 1; if (!R.pdf) { const b = R.b, f = await D.pdfFile(b.id); const doc = await openPDF(f); if (R.b !== b) return doc.destroy(); R.pdf = doc; }
  const v = (await R.pdf.getPage(1)).getViewport({ scale: 1 }); if (!R.b || !R.pdf) return; R.asp = v.height / v.width; drawPages();
}
function drawPages() {
  if (!R.pdf) return; io?.disconnect(); for (const t of tasks.values()) t.cancel?.(); tasks.clear();
  const w = Math.min(pagesEl.clientWidth - 20, Math.max(320, 1100 * V.wide / 100)), keep = R.op; pagesEl.innerHTML = Array.from({ length: R.pdf.numPages }, (_, i) => `<div class="pg" data-p="${i + 1}" style="width:${w}px;height:${w * R.asp}px"></div>`).join('');
  io = new IntersectionObserver(es => { for (const e of es) e.isIntersecting ? renderPage(e.target, w) : (tasks.get(e.target)?.cancel?.(), tasks.delete(e.target), e.target.firstChild && (e.target.firstChild.width = 0), e.target.textContent = ''); }, { root: pagesEl, rootMargin: '120% 0px' });
  for (const p of pagesEl.children) io.observe(p); origGo(keep);
}
async function renderPage(el, w) {
  if (el.firstChild || !R.pdf) return; const pg = await R.pdf.getPage(+el.dataset.p).catch(() => null); if (!pg || !R.pdf || !el.isConnected || el.firstChild) return; const v0 = pg.getViewport({ scale: 1 }); const s = w / v0.width * Math.min(devicePixelRatio || 1, 2), vp = pg.getViewport({ scale: s });
  el.style.height = w * v0.height / v0.width + 'px'; const c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height; el.textContent = ''; el.append(c);
  const t = pg.render({ canvasContext: c.getContext('2d'), viewport: vp }); tasks.set(el, t); t.promise.catch(() => { });
}
function origGo(p) { const e = pagesEl.children[p - 1]; if (e) { pagesEl.scrollTop = e.offsetTop - 14; R.op = p; tick(); } }
let osT; pagesEl.addEventListener('scroll', () => { clearTimeout(osT); osT = setTimeout(() => { if (!R.b || !R.orig()) return; const y = pagesEl.scrollTop + pagesEl.clientHeight * .4; let a = 0, z = pagesEl.children.length - 1; while (a < z) { const m = (a + z + 1) >> 1; pagesEl.children[m].offsetTop <= y ? a = m : z = m - 1; } R.op = a + 1; tick(); }, 120); }, { passive: true });

/* ---------- Başlangıç ---------- */
D.useStats(T.merge);
function onStore(what, id) {
  if (what === 'notlar' && R.b && $('dToc').open && tabNow === 1) openToc(1); if ((what === 'kisi' || what === 'notlar') && R.b && $('dToc').open && tabNow === 4) castTab();
  if ($('read').hidden && !onStore.t) onStore.t = requestAnimationFrame(() => { onStore.t = 0; if ($('read').hidden) shelf(); }); // art arda gelen olaylar tek çizim
  if (what === 'notlar' && R.b && !R.orig() && $('sel').hidden && !$('dFix').open) { const ed = [...S.marks.values()].filter(m => m.k === 'ed' && m.b === R.b.id), ap = R.d.applied || []; if (ed.length !== ap.length || ed.some(m => !ap.some(a => a.id === m.id && a.b === m.n))) editsNow().then(repaint); else repaint(); }
  if (what === 'yer' && R.b?.id === id) { const p = D.posOf(R.b); if (p.at > R.seen && Math.abs(p.p - prog()) > .004) { R.seen = p.at; toast(`Öbür cihazda (${p.dev}) %${Math.floor(p.p * 100)} konumundasın.`, 'Oraya git', () => jump(p)); } }
}
autoTheme(); plan(); look(false);
await D.start(onStore); shelf();
const again = ss.get('ok.open') || (APP && ls.get('ok.again')); if (APP) ls.set('ok.again', null); if (again && S.books.has(again)) openBook(again);

/* ---------- Ayarlar: eşitleme, yedek ---------- */
function gistText(short) {
  const G = Y.G; if (!G.on) return short ? (APP ? 'Kitapların bu bilgisayarda. Telefonla eşitlemek için Ayarlar’a bak.' : 'Kitapların bu cihazda. Eşitlemek için Ayarlar’a bak.') : '';
  return { 'eşit': `Kaldığın yer ve notlar eşit${G.at ? ', son ' + new Date(G.at).toLocaleTimeString('tr', { hour: '2-digit', minute: '2-digit' }) : ''}.`, 'eşitleniyor': 'Eşitleniyor…', 'çevrimdışı': 'İnternet yok. Okumaya devam et, bağlanınca eşitlenir.', 'hata': G.err }[G.state] || '';
}
function setUI() { $('gState').textContent = gistText(); $('gState').hidden = !Y.G.on; $('gOff').hidden = Y.G.on; $('gOn').hidden = !Y.G.on; onStore('durum'); }
const standalone = navigator.standalone || matchMedia('(display-mode:standalone)').matches;
$('sSync').hidden = ART; $('sFolder').hidden = !APP; $('sHome').hidden = APP || ART || standalone || D.dev !== 'telefon';
$('keys').innerHTML = [['→ ← Boşluk', 'Sayfa çevir'], ['T', 'Yan panel'], ['Ctrl+F', 'Kitapta ara'], ['B', 'Yer imi'], ['A', 'Görünüm'], ['H', 'Kitap haritası'], ['K', 'Kişiler'], ['C', 'Okuma cetveli'], ['N', 'Gece / gündüz'], ['+ −', 'Yazı boyutu'], ['F11', 'Tam ekran'], ['Esc', 'Geri'], ['Ctrl+O', 'Kitap ekle']].map(([k, t]) => `<dt>${k}</dt><dd>${t}</dd>`).join('');
$('bSet1').onclick = $('bSet2').onclick = () => { setUI(); $('dSet').showModal(); };
$('gForm').onsubmit = async e => { e.preventDefault(); const t = $('gTok').value.trim(); if (!t) return; $('gState').hidden = false; $('gState').textContent = 'Bağlanıyor…'; try { await Y.connect(t); $('gTok').value = ''; setUI(); toast('Eşitleme bağlandı.'); } catch (er) { setUI(); $('gState').hidden = false; $('gState').textContent = er.message; } };
$('gNow').onclick = () => Y.sync(); $('gBye').onclick = () => Y.disconnect();
/* Kitabı öbür cihazdan al / öbür cihaza gönder */
async function fetchBook(id, how = ls.get('ok.yol', 0)) { // how 1: doğrudan olmuyor, kullanıcı GitHub yolunu onayladı
  if (down) return; const me = down = { id, msg: 'Hazırlanıyor…' }, draw = m => { if (me.on || me.msg === m) return; me.msg = m; const e = $('others').querySelector('[data-stop]')?.parentElement.querySelector('small'); if (e) { e.textContent = m; $('others')._h = null; } else if ($('read').hidden) shelf(); }; shelf();
  try { const b = await (how ? P.relay : P.get)(id, draw, me); down = null; const x = await D.receive(b.meta, b.body, b.file); toast(`${x.title} indi.`, 'Aç', () => openBook(id)); Y.kick(500); }
  catch (e) {
    down = null; const m = e.message;
    if (!how && (m === 'ulaşamadı' || m === 'koptu')) { shelf(); $('dYol').showModal(); $('yolGo').onclick = () => { $('dYol').close(); ls.set('ok.yol', 1); fetchBook(id, 1); }; return; }
    const t = { 'vazgeçildi': '', 'yanıt yok': 'Öbür cihaz yanıt vermedi. Orada Okuyucu açık ve güncel olsun, sonra yeniden dene.', 'koptu': 'Yarıda kaldı. İnene kadar iki cihazda da Okuyucu açık kalsın, yeniden dene.', 'bozuk': 'Kitap eksik geldi, yeniden dene.', 'büyük': 'Bu kitap bu yol için çok büyük. Dosyayı iCloud ya da OneDrive ile taşı.' }[m] ?? 'İndirilemedi. ' + m;
    if (t) toast(t, null, null, 9000);
  }
  shelf();
}
if (!ART) P.serve(D.whole, (t, k) => toast(k < 0 ? `${t} gönderilemedi.` : k ? `${t} gönderildi.` : `${t} öbür cihazına gönderiliyor…`, null, null, k ? 5000 : 60000),
  () => APP ? document.hidden ? 15000 : 7000 : document.hidden || R.b && D.dev === 'telefon' ? 0 : 9000); // telefonda okurken pil harcamaz
if (!ART) {
  D.onWrite(now => Y.kick(now === true ? 800 : now === 'yer' ? D.dev === 'telefon' ? 60000 : 20000 : 6000)); // okurken seyrek, her sayfada değil; not, kitap kapatma ve ekran kapanması beklemez
  Y.start(setUI);
}
$('bFolder').onclick = () => D.invoke('open_library').catch(er => toast(String(er)));
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
let bk; $('bkMake').onclick = async () => {
  $('hBusy').textContent = 'Yedek hazırlanıyor'; say('', 0); $('dBusy').showModal();
  try { bk = await D.backup(say); $('dBusy').close(); if (APP) await saveBk(); else { $('bkSave').hidden = false; $('bkSave').textContent = `Dosyayı kaydet (${Math.max(1, Math.round(bk.size / 1048576))} MB)`; $('bkSave').focus(); } } catch (er) { $('dBusy').close(); toast('Yedek alınamadı. ' + (er.message || er)); }
};
async function saveBk() { // iPhone'da paylaşım penceresi, masaüstünde "Farklı kaydet"
  const name = `okuyucu-yedek-${today()}.zip`;
  if (APP) { if (await D.invoke('save_file', new Uint8Array(await bk.arrayBuffer()), { headers: { name } })) toast('Yedek kaydedildi.'); return; }
  const f = new File([bk], name, { type: 'application/zip' });
  if (D.dev === 'telefon' && navigator.canShare?.({ files: [f] })) return navigator.share({ files: [f] }).catch(() => { });
  const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
$('bkSave').onclick = saveBk; $('bkLoad').onclick = () => $('bkFile').click();
$('bkFile').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; $('hBusy').textContent = 'Geri yükleniyor'; say('', 0); $('dBusy').showModal(); try { const n = await D.restore(await f.arrayBuffer(), say); $('dSet').close(); toast(`${n} kitap geri yüklendi.`); } catch (er) { toast(er.message || 'Geri yüklenemedi.'); } $('dBusy').close(); shelf(); };

/* ---------- Windows uygulaması ---------- */
if (APP) {
  document.addEventListener('click', e => { const a = e.target.closest('a[target=_blank]'); if (a) { e.preventDefault(); D.invoke('open_url', { url: a.href }).catch(() => { }); } }, true);
  addEventListener('contextmenu', e => { if (!e.target.closest('input,textarea') && !picked()) e.preventDefault(); });
  const take = async () => { const ps = await D.invoke('opened_files'), fs = []; for (const p of ps) try { fs.push(new File([await D.invoke('read_book', { path: p })], p.split(/[\\/]/).pop())); } catch (er) { toast(String(er)); } if (fs.length) { if (R.b) close(); add(fs); } };
  D.T.event.listen('open-files', take); take();
}
/* ---------- Güncelleme ----------
   Windows: yeni sürüm arkada iner, tek düğmeyle kurulur ve uygulama yeniden açılır. iPhone: kendiliğinden yenilenir. */
let upReady = null, upBusy = false; const upSay = t => $('uState').textContent = t;
if (APP) {
  $('sUp').hidden = false; let mine = ''; D.T.app.getVersion().then(v => { mine = v; upSay(`Okuyucu ${v}`); if (ls.get('ok.ver', v) !== v) toast(`Okuyucu güncellendi: ${v}`); ls.set('ok.ver', v); }, () => { });
  D.T.event.listen('guncelleme', e => upSay(`Yeni sürüm iniyor, %${e.payload}`));
  const offer = v => { upReady = v; upSay(`${v} indi, kurulmaya hazır. Sende ${mine} var.`); $('bCheck').textContent = 'Güncelle ve yeniden aç'; $('bUp').hidden = false; $('bUp').textContent = `${v} sürümüne güncelle`; };
  const look4 = async hand => {
    if (upBusy || upReady && !hand) return; upBusy = true; if (hand) upSay('Bakılıyor…');
    try { const v = await D.invoke('update_get'); if (v) { const first = upReady !== v; offer(v); if (first && !hand && !R.b) toast(`Yeni sürüm hazır: ${v}`, 'Güncelle', upApply); } else upSay(`Okuyucu ${mine}, güncel.`); }
    catch { upSay(hand ? 'Güncelleme denetlenemedi. Bağlantını kontrol edip yeniden dene.' : `Okuyucu ${mine}`); if (!hand) setTimeout(look4, 6e5); } upBusy = false;
  };
  async function upApply() { // önce okuma yeri yazılır, açılınca aynı kitaptan devam edilir
    if (upBusy) return; upBusy = true; const id = R.b?.id; if (id) close(); T.flush(); ls.set('ok.again', id || null); $('dSet').close(); toast('Kuruluyor, Okuyucu birazdan yeniden açılacak.', null, null, 60000); await new Promise(r => setTimeout(r, 700));
    try { await D.invoke('update_apply'); } catch (er) { upBusy = false; ls.set('ok.again', null); toast(String(er) + ' İndirme sayfasından da kurabilirsin.', 'Aç', () => D.invoke('open_url', { url: 'https://github.com/Tiger1234562/Okuyucu/releases/tag/windows' })); }
  }
  $('bUp').onclick = upApply; $('bCheck').onclick = () => upReady ? upApply() : look4(true); setTimeout(look4, 4000); setInterval(look4, 6 * 36e5);
}
if (!APP && !ART && 'serviceWorker' in navigator && window === top) {
  let had = !!navigator.serviceWorker.controller, next = false, reg; const swap = () => { ls.set('ok.fresh', 1); location.reload(); }; // yeni dosyalar indi; kitap açıkken bölmez, kapanınca geçer
  $('sUp').hidden = false; upSay('Yeni sürüm çıkınca kendiliğinden güncellenir.'); if (ls.get('ok.fresh')) { ls.set('ok.fresh', null); toast('Okuyucu güncellendi.'); }
  navigator.serviceWorker.register('sw.js').then(r => { reg = r; document.addEventListener('visibilitychange', () => { if (!document.hidden) r?.update().catch(() => { }); }); }).catch(() => { });
  const free = () => !R.b && !document.querySelector('dialog:modal') && !$('pX').value.trim(); navigator.serviceWorker.addEventListener('controllerchange', () => { if (!had) return void (had = true); if (next) return; next = true; upSay('Yeni sürüm hazır, kitabı kapatınca açılacak.'); if (free()) swap(); else setInterval(() => { if (free()) swap(); }, 1500); });
  $('bCheck').onclick = async () => { upSay('Bakılıyor…'); try { const r = await reg.update(); upSay(next || (r || reg).installing || (r || reg).waiting ? 'Yeni sürüm iniyor, bu pencereyi kapatınca açılacak.' : 'Güncel.'); } catch { upSay('Güncelleme denetlenemedi. Bağlantını kontrol et.'); } };
}

/* Masaüstü uygulaması (Claude masaüstünden kurulur) */
(async () => {
  if (!ART) return; const d = await window.claude?.use?.('desktop').catch(() => null); if (!d) return;
  if (d.app?.dock) { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#8c2318'; x.beginPath(); x.roundRect(8, 8, 240, 240, 52); x.fill(); x.fillStyle = '#e9e1d0'; x.beginPath(); x.moveTo(128, 190); x.quadraticCurveTo(90, 164, 44, 172); x.lineTo(44, 76); x.quadraticCurveTo(90, 68, 128, 94); x.quadraticCurveTo(166, 68, 212, 76); x.lineTo(212, 172); x.quadraticCurveTo(166, 164, 128, 190); x.fill(); x.strokeStyle = '#8c2318'; x.lineWidth = 6; x.beginPath(); x.moveTo(128, 96); x.lineTo(128, 188); x.stroke(); d.app.dock.setIcon(c.toDataURL('image/png')).catch(() => { }); return; }
  const st = await d.install?.state().catch(() => ''), b = $('bInstall'); if (st !== 'available' && !(st === 'installed' && d.install.open)) return;
  b.hidden = false; b.title = st === 'installed' ? 'Masaüstü uygulamasını aç' : 'Masaüstüne kur'; b.setAttribute('aria-label', b.title); b.onclick = () => d.install[st === 'installed' ? 'open' : 'request']().then(r => { if (r === 'installed') b.hidden = true; }, () => toast('Kurulum açılamadı.'));
})();
if (navigator.webdriver) window.OKU = { R, D, V, add, openBook, turn, jump, here, chapter, rectAt, firstOn, Y, T, X, shelf, awake, who, terms, openFix, undoFix, openToc, openKisi, cast, people, recap, serOf, ruler, ruleStep, get rl() { return rl; } };
