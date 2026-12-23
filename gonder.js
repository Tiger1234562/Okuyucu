// Kitabı cihazdan cihaza aktarma. İki cihaz birbirini kullanıcının kendi Gist'indeki iki küçük dosyayla bulur (WebRTC tanışması),
// kitap ise doğrudan aralarında, şifreli geçer. Ev ağı buna izin vermezse ve kullanıcı onaylarsa ikinci yol: kitap uçtan uca
// şifrelenir, parçalar geçici gizli Gist'lerden geçer, iner inmez silinir; anahtar hiçbir yere yazılmaz. Göndermek için ayrı onay istenmez: Gist'e yalnız kullanıcı yazabilir.
import * as Y from './sync.js';
const ASK = 'iste.json', REPLY = 'yanit.json', NET = { iceServers: [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }] }, MAX = 600 * 1048576;
export const able = () => Y.G.on;
const nap = ms => new Promise(r => setTimeout(r, ms));
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const sha = async u => hex(await crypto.subtle.digest('SHA-256', u));
const gathered = pc => pc.iceGatheringState === 'complete' ? 0 : Promise.race([nap(3000), new Promise(r => pc.addEventListener('icegatheringstatechange', () => pc.iceGatheringState === 'complete' && r()))]);
const opened = (ch, pc, ms) => new Promise((ok, no) => { if (ch.readyState === 'open') return ok(); const t = setTimeout(() => no(new Error('ulaşamadı')), ms); ch.addEventListener('open', () => { clearTimeout(t); ok(); }); pc.addEventListener('connectionstatechange', () => { if (/failed|closed/.test(pc.connectionState)) { clearTimeout(t); no(new Error('ulaşamadı')); } }); });

const b64 = u => { if (u.toBase64) return u.toBase64(); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };
const un64 = t => { if (Uint8Array.fromBase64) return Uint8Array.fromBase64(t); const s = atob(t), u = new Uint8Array(s.length); for (let i = 0; i < u.length; i++) u[i] = s.charCodeAt(i); return u; };
const EC = { name: 'ECDH', namedCurve: 'P-256' }, pair = () => crypto.subtle.generateKey(EC, false, ['deriveKey']);
const pub = async k => b64(new Uint8Array(await crypto.subtle.exportKey('raw', k.publicKey)));
const shared = async (k, other) => crypto.subtle.deriveKey({ name: 'ECDH', public: await crypto.subtle.importKey('raw', un64(other), EC, false, []) }, k.privateKey, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
const pack = async b => { const t = new TextEncoder().encode(JSON.stringify(b.body)), f = new Uint8Array(b.file || 0), all = new Uint8Array(t.length + f.length); all.set(t); all.set(f, t.length); return { all, head: { meta: b.meta, body: t.length, file: f.length, ozet: await sha(all) } }; };
async function unpack(buf, head, id) {
  if (await sha(buf) !== head.ozet) throw new Error('bozuk');
  const body = JSON.parse(new TextDecoder().decode(buf.subarray(0, head.body))), file = head.file ? buf.slice(head.body).buffer : null, m = head.meta;
  if (m?.id !== id || !Array.isArray(body.chapters) || !body.chapters.length || file && !(await sha(file)).startsWith(id)) throw new Error('bozuk'); return { meta: m, body, file };
}
const tidy = async () => { for (const f of [ASK, REPLY]) await Y.post(f, null).catch(() => { }); };

/** Öbür cihazdan kitabı alır: {meta, body, file}. say(yazı) ilerlemeyi bildirir, stop.on olunca vazgeçer. */
export async function get(id, say, stop) {
  if (typeof RTCPeerConnection !== 'function') throw new Error('ulaşamadı');
  const room = hex(crypto.getRandomValues(new Uint8Array(8))), pc = new RTCPeerConnection(NET), ch = pc.createDataChannel('kitap'); ch.binaryType = 'arraybuffer';
  const lock = await navigator.wakeLock?.request('screen').catch(() => null); const quit = () => { if (stop.on) throw new Error('vazgeçildi'); };
  let buf, head, got = 0, last = Date.now(), done, fail; const all = new Promise((ok, no) => { done = ok; fail = no; }); all.catch(() => { });
  ch.onmessage = e => { // önce künye, sonra metin ve dosya arka arkaya
    last = Date.now(); if (typeof e.data === 'string') { try { head = JSON.parse(e.data); } catch { return fail(new Error('bozuk')); } const n = head.body + head.file; if (head.hata || !(n > 0 && n < MAX)) return fail(new Error(head.hata || 'bozuk')); buf = new Uint8Array(n); return; }
    if (!buf || got + e.data.byteLength > buf.length) return fail(new Error('bozuk')); buf.set(new Uint8Array(e.data), got); got += e.data.byteLength; say(`İniyor, %${Math.floor(got / buf.length * 100)}`); if (got === buf.length) done();
  };
  ch.onclose = () => fail(new Error('koptu'));
  try {
    say('Öbür cihaz aranıyor…'); await pc.setLocalDescription(await pc.createOffer()); await gathered(pc); quit();
    await Y.post(ASK, { room, id, at: Date.now(), sdp: pc.localDescription.sdp });
    let r, tag = {}; for (const end = Date.now() + 75000; Date.now() < end; await nap(2000)) { quit(); r = (await Y.box(tag).catch(() => null))?.[REPLY]; if (r?.room === room) break; r = null; }
    if (!r) throw new Error('yanıt yok'); say('Bağlanıyor…'); await pc.setRemoteDescription({ type: 'answer', sdp: r.sdp }); await opened(ch, pc, 25000);
    last = Date.now(); const watch = setInterval(() => { if (stop.on) fail(new Error('vazgeçildi')); else if (Date.now() - last > 20000) fail(new Error('koptu')); }, 500);
    try { await all; } finally { clearInterval(watch); }
    say('Kaydediliyor…'); const b = await unpack(buf, head, id); ch.send('tamam'); await nap(200); return b;
  } finally { ch.onclose = null; pc.close(); lock?.release?.().catch(() => { }); tidy(); }
}

/** İkinci yol: şifreli parçalar GitHub üzerinden. */
const PART = 675000, PER = 4, LIMIT = 80 * 1048576; // parça başına 900 KB yazı (GitHub 1 MB'a kadar kesmeden verir), Gist başına 4 parça
export async function relay(id, say, stop) {
  const room = hex(crypto.getRandomValues(new Uint8Array(8))), k = await pair(), quit = () => { if (stop.on) throw new Error('vazgeçildi'); }, lock = await navigator.wakeLock?.request('screen').catch(() => null); let r = null;
  try {
    say('Öbür cihaz aranıyor…'); await Y.post(ASK, { room, id, at: Date.now(), yol: 'gist', pub: await pub(k) }); const tag = {};
    for (let end = Date.now() + 75000; ; await nap(2500)) {
      quit(); if (Date.now() > end) throw new Error(r ? 'koptu' : 'yanıt yok'); const x = (await Y.box(tag).catch(() => null))?.[REPLY]; if (x?.room !== room) continue; if (x.hata) throw new Error(x.hata);
      if (!r || x.ids.length !== r.ids.length) end = Date.now() + 90000; r = x; say(`Hazırlanıyor, %${Math.floor(r.ids.length / r.n * 50)}`); if (r.ids.length === r.n) break;
    }
    const parts = []; for (const [i, g] of r.ids.entries()) { quit(); parts.push(...await Y.part(g)); say(`İniyor, %${50 + Math.floor((i + 1) / r.n * 50)}`); }
    say('Kaydediliyor…'); const enc = parts.map(un64), all = new Uint8Array(enc.reduce((a, u) => a + u.length, 0)); let o = 0; for (const u of enc) { all.set(u, o); o += u.length; }
    let raw; try { raw = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: un64(r.iv) }, await shared(k, r.pub), all)); } catch { throw new Error('bozuk'); }
    const n = new DataView(raw.buffer).getUint32(0); return await unpack(raw.subarray(4 + n), JSON.parse(new TextDecoder().decode(raw.subarray(4, 4 + n))), id);
  } finally { lock?.release?.().catch(() => { }); (async () => { for (const g of r?.ids || []) await Y.drop(g).catch(() => { }); await tidy(); })(); }
}
async function sendRelay(q, load, say) {
  const b = await load(q.id); if (!b) return; const ids = [];
  try {
    say(b.meta.title, 0); const { all, head } = await pack(b), h = new TextEncoder().encode(JSON.stringify(head)), raw = new Uint8Array(4 + h.length + all.length); new DataView(raw.buffer).setUint32(0, h.length); raw.set(h, 4); raw.set(all, 4 + h.length);
    if (raw.length > LIMIT) { await Y.post(REPLY, { room: q.room, hata: 'büyük' }); return say(b.meta.title, -1); }
    const k = await pair(), iv = crypto.getRandomValues(new Uint8Array(12)), enc = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await shared(k, q.pub), raw)), step = PART * PER, n = Math.ceil(enc.length / step), base = { room: q.room, pub: await pub(k), iv: b64(iv), n };
    await Y.post(REPLY, { ...base, ids });
    for (let i = 0; i < n; i++) {
      const files = {}; for (let j = 0; j < PER; j++) { const u = enc.subarray(i * step + j * PART, Math.min((i + 1) * step, i * step + (j + 1) * PART)); if (u.length) files[`p${j}.txt`] = { content: b64(u) }; }
      ids.push(await Y.temp(files)); await Y.post(REPLY, { ...base, ids });
    }
    const tag = {}; for (const end = Date.now() + 240000; Date.now() < end; await nap(4000)) { const x = await Y.box(tag).catch(() => null); if (x && x[ASK]?.room !== q.room) break; } // alan taraf işini bitirince isteği siler
    say(b.meta.title, 1);
  } catch (e) { console.warn('gönderme', e); say(b.meta.title, -1); } finally { for (const g of ids) await Y.drop(g).catch(() => { }); }
}

/** İstek gelince kitabı gönderir. load(id) → {meta, body, file} ya da null. */
async function send(q, load, say) {
  const b = await load(q.id); if (!b) return; const pc = new RTCPeerConnection(NET);
  try {
    const chan = new Promise(r => pc.ondatachannel = e => r(e.channel)); await pc.setRemoteDescription({ type: 'offer', sdp: q.sdp }); await pc.setLocalDescription(await pc.createAnswer()); await gathered(pc);
    await Y.post(REPLY, { room: q.room, sdp: pc.localDescription.sdp });
    const ch = await Promise.race([chan, nap(35000)]); if (!ch) return; await opened(ch, pc, 10000); say(b.meta.title, 0);
    const { all, head } = await pack(b);
    const end = new Promise((ok, no) => { ch.onmessage = e => e.data === 'tamam' && ok(); ch.onclose = () => no(new Error('koptu')); }); end.catch(() => { });
    ch.send(JSON.stringify(head));
    const step = Math.min(65536, pc.sctp?.maxMessageSize || 65536); ch.bufferedAmountLowThreshold = 1 << 20;
    for (let i = 0; i < all.length; i += step) { if (ch.readyState !== 'open') throw new Error('koptu'); if (ch.bufferedAmount > 4 << 20) await Promise.race([new Promise(r => ch.addEventListener('bufferedamountlow', r, { once: true })), nap(5000)]); ch.send(all.subarray(i, i + step)); }
    await Promise.race([end, nap(60000).then(() => { throw new Error('koptu'); })]); say(b.meta.title, 1);
  } catch (e) { console.warn('gönderme', e); say(b.meta.title, -1); } finally { setTimeout(() => pc.close(), 500); }
}
/** Arka planda istek bekler. often(): kaç ms'de bir bakılacağı, 0 ise bakma. */
export async function serve(load, say, often) {
  const seen = new Set(), tag = {}; setTimeout(() => able() && Y.sweep().catch(() => { }), 20000); // yarıda kalmış geçici parçalar
  for (; ;) {
    const ms = often(); await nap(ms || 4000); if (!ms || !able() || navigator.onLine === false) continue;
    try { const q = (await Y.box(tag))?.[ASK]; if (!q?.room || seen.has(q.room) || Math.abs(Date.now() - q.at) > 600000) continue; seen.add(q.room); if (q.yol === 'gist' && typeof q.pub === 'string') await sendRelay(q, load, say); else if (typeof q.sdp === 'string' && typeof RTCPeerConnection === 'function') await send(q, load, say); } catch { }
  }
}
