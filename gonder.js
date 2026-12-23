// Kitabı cihazdan cihaza aktarma. İki cihaz birbirini kullanıcının kendi Gist'indeki iki küçük dosyayla bulur (WebRTC tanışması),
// kitap ise doğrudan aralarında, şifreli geçer; GitHub'a yüklenmez. Göndermek için ayrı onay istenmez: Gist'e yalnız kullanıcı yazabilir.
import * as Y from './sync.js';
const ASK = 'iste.json', REPLY = 'yanit.json', NET = { iceServers: [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }] }, MAX = 600 * 1048576;
export const able = () => typeof RTCPeerConnection === 'function' && Y.G.on;
const nap = ms => new Promise(r => setTimeout(r, ms));
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const sha = async u => hex(await crypto.subtle.digest('SHA-256', u));
const gathered = pc => pc.iceGatheringState === 'complete' ? 0 : Promise.race([nap(3000), new Promise(r => pc.addEventListener('icegatheringstatechange', () => pc.iceGatheringState === 'complete' && r()))]);
const opened = (ch, pc, ms) => new Promise((ok, no) => { if (ch.readyState === 'open') return ok(); const t = setTimeout(() => no(new Error('ulaşamadı')), ms); ch.addEventListener('open', () => { clearTimeout(t); ok(); }); pc.addEventListener('connectionstatechange', () => { if (/failed|closed/.test(pc.connectionState)) { clearTimeout(t); no(new Error('ulaşamadı')); } }); });

/** Öbür cihazdan kitabı alır: {meta, body, file}. say(yazı) ilerlemeyi bildirir, stop.on olunca vazgeçer. */
export async function get(id, say, stop) {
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
    say('Kaydediliyor…'); if (await sha(buf) !== head.ozet) throw new Error('bozuk');
    const body = JSON.parse(new TextDecoder().decode(buf.subarray(0, head.body))), file = head.file ? buf.slice(head.body).buffer : null, m = head.meta;
    if (m?.id !== id || !Array.isArray(body.chapters) || !body.chapters.length || file && !(await sha(file)).startsWith(id)) throw new Error('bozuk');
    ch.send('tamam'); await nap(200); return { meta: m, body, file };
  } finally { ch.onclose = null; pc.close(); lock?.release?.().catch(() => { }); (async () => { for (const f of [ASK, REPLY]) await Y.post(f, null).catch(() => { }); })(); }
}

/** İstek gelince kitabı gönderir. load(id) → {meta, body, file} ya da null. */
async function send(q, load, say) {
  const b = await load(q.id); if (!b) return; const pc = new RTCPeerConnection(NET);
  try {
    const chan = new Promise(r => pc.ondatachannel = e => r(e.channel)); await pc.setRemoteDescription({ type: 'offer', sdp: q.sdp }); await pc.setLocalDescription(await pc.createAnswer()); await gathered(pc);
    await Y.post(REPLY, { room: q.room, sdp: pc.localDescription.sdp });
    const ch = await Promise.race([chan, nap(35000)]); if (!ch) return; await opened(ch, pc, 10000); say(b.meta.title, 0);
    const text = new TextEncoder().encode(JSON.stringify(b.body)), file = new Uint8Array(b.file || 0), all = new Uint8Array(text.length + file.length); all.set(text); all.set(file, text.length);
    const end = new Promise((ok, no) => { ch.onmessage = e => e.data === 'tamam' && ok(); ch.onclose = () => no(new Error('koptu')); }); end.catch(() => { });
    ch.send(JSON.stringify({ meta: b.meta, body: text.length, file: file.length, ozet: await sha(all) }));
    const step = Math.min(65536, pc.sctp?.maxMessageSize || 65536); ch.bufferedAmountLowThreshold = 1 << 20;
    for (let i = 0; i < all.length; i += step) { if (ch.readyState !== 'open') throw new Error('koptu'); if (ch.bufferedAmount > 4 << 20) await Promise.race([new Promise(r => ch.addEventListener('bufferedamountlow', r, { once: true })), nap(5000)]); ch.send(all.subarray(i, i + step)); }
    await Promise.race([end, nap(60000).then(() => { throw new Error('koptu'); })]); say(b.meta.title, 1);
  } catch (e) { console.warn('gönderme', e); say(b.meta.title, -1); } finally { setTimeout(() => pc.close(), 500); }
}
/** Arka planda istek bekler. often(): kaç ms'de bir bakılacağı, 0 ise bakma. */
export async function serve(load, say, often) {
  const seen = new Set(), tag = {};
  for (; ;) {
    const ms = often(); await nap(ms || 4000); if (!ms || !able() || navigator.onLine === false) continue;
    try { const q = (await Y.box(tag))?.[ASK]; if (!q?.room || seen.has(q.room) || Math.abs(Date.now() - q.at) > 600000 || typeof q.sdp !== 'string') continue; seen.add(q.room); await send(q, load, say); } catch { }
  }
}
