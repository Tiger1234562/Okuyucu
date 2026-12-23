// GitHub'ın Windows makinesinde çalışır: önceki sürümü kurar, içine kitap koyar, uygulamanın kendi güncelleyicisiyle
// yeni yayınlanan sürüme geçer; yeni sürümün açıldığını, kitabın ve okuma yerinin durduğunu denetler.
import { execFileSync, spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
const WANT = process.argv[2], DIR = path.join(process.env.LOCALAPPDATA, 'Okuyucu'), EXE = path.join(DIR, 'okuyucu.exe'), PORT = 9333;
const wait = ms => new Promise(r => setTimeout(r, ms)), ps = c => execFileSync('powershell', ['-NoProfile', '-Command', c], { encoding: 'utf8' }).trim();
const ok = (t, c, x = '') => { console.log(c ? '✓' : '✗', t, x); if (!c) { console.log(`::error title=Güncelleme::${t} ${x}`); process.exit(1); } };
const until = async (f, s = 60) => { for (let i = 0; i < s * 2; i++) { const r = await Promise.resolve().then(f).catch(() => null); if (r) return r; await wait(500); } return null; };
const version = () => existsSync(EXE) ? ps(`(Get-Item '${EXE}').VersionInfo.ProductVersion`) : '';
const running = () => ps(`(Get-Process okuyucu -ErrorAction SilentlyContinue | Select-Object -First 1).Id`);
const kill = async () => { ps(`Get-Process okuyucu -ErrorAction SilentlyContinue | Stop-Process -Force; exit 0`); await wait(1500); };
const install = f => execFileSync(path.resolve(f), ['/S'], { stdio: 'inherit' });
async function open() { // uygulamayı uzaktan sürülebilir başlat
  spawn(EXE, [], { detached: true, stdio: 'ignore' }).unref();
  const t = await until(async () => (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).find(t => t.type === 'page' && /tauri/.test(t.url))); ok('uygulama açıldı', !!t);
  const ws = new WebSocket(t.webSocketDebuggerUrl), want = new Map(); let n = 0; await new Promise((r, x) => { ws.onopen = r; ws.onerror = x; });
  ws.onmessage = e => { const m = JSON.parse(e.data); want.get(m.id)?.(m); };
  const js = code => new Promise(r => { const id = ++n; want.set(id, m => r(m.result?.exceptionDetails ? 'HATA ' + (m.result.exceptionDetails.exception?.description || '') : m.result?.result?.value)); ws.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression: `(async()=>{${code}})()`, awaitPromise: true, returnByValue: true } })); });
  await until(() => js(`return document.readyState==='complete'&&!!document.querySelector('#nav button')`)); return { js, end: () => ws.close() };
}

// Uzaktan sürme ilkesi (yalnız bu deneme makinesinde): uygulamanın kendi ayarı ortam değişkenini ezdiği için kayıt defterinden
ps(`foreach ($h in 'HKLM','HKCU') { $k = "$($h):\\Software\\Policies\\Microsoft\\Edge\\WebView2\\AdditionalBrowserArguments"; New-Item $k -Force | Out-Null; New-ItemProperty $k -Name 'okuyucu.exe' -Value '--remote-debugging-port=${PORT}' -Force | Out-Null }`);
install('eski.exe'); let old = version(), a = await open();
if (await a.js(`try{await __TAURI__.core.invoke('update_get');return 1}catch(e){return /not found/i.test(String(e))?0:1}`) !== 1) { // güncelleyicisi olmayan ilk sürümler
  console.log(`${old} sürümünde güncelleyici yok, yeni sürüm kendi üstüne güncellenecek`); a.end(); await kill(); install('Okuyucu-Setup.exe'); old = version(); a = await open();
}
const text = Array.from({ length: 400 }, (_, i) => `Cümle ${i} burada bitiyor.`).join(' ');
await a.js(`document.getElementById('pX').value=${JSON.stringify(text)};document.getElementById('pT').value='Güncelleme denemesi';document.getElementById('pasteForm').requestSubmit();await new Promise(r=>setTimeout(r,2500))`);
await a.js(`for(let i=0;i<2;i++){dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}));document.body.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}));await new Promise(r=>setTimeout(r,400))}`);
const look = `return JSON.stringify([document.getElementById('tT').textContent,document.getElementById('read').hidden,Object.keys(localStorage).filter(k=>k.startsWith('ok.p.')).map(k=>JSON.parse(localStorage[k]).o)])`;
const before = JSON.parse(await a.js(look)); ok('kitap açık, okunuyor', before[0] === 'Güncelleme denemesi' && !before[1] && before[2][0] > 0, JSON.stringify(before));
const pid = running(), stamp = ps(`(Get-Item '${EXE}').LastWriteTimeUtc.Ticks`);
if (old === WANT) { // aynı sürüm: denetleme "güncel" demeli; kurulum yolunu yine de dene
  ok('aynı sürümde güncelleme önermiyor', await a.js(`return await __TAURI__.core.invoke('update_get')===null`)); console.log('::notice title=Güncelleme::Bir önceki sürüm güncelleyemediği için yükseltme bir sonraki yayında denenecek.'); a.end(); await kill(); process.exit(0);
}
const seen = []; let shown = false; // yayından hemen sonra GitHub kısa süre eski dosyayı verebiliyor: kullanıcı gibi "denetle"ye bas
for (let i = 0; i < 30 && !shown; i++) {
  await wait(i ? 8000 : 5000); shown = await a.js(`return !document.getElementById('bUp').hidden`); const st = await a.js(`return document.getElementById('uState').textContent`); if (seen.at(-1)?.[1] !== st) seen.push([i, st]);
  if (!shown) await a.js(`document.getElementById('bCheck').click()`);
}
const raw = shown ? '' : await a.js(`return await __TAURI__.core.invoke('update_get').then(String,e=>'hata: '+e)`);
ok('yeni sürüm arkada indi, düğme çıktı', shown, JSON.stringify(seen) + ' ' + raw); console.log(`::notice title=Bekleme::${JSON.stringify(seen)}`);
await a.js(`document.getElementById('bUp').click()`); a.end();
ok('yeni sürüm kuruldu', await until(() => version() === WANT, 120), `${old} → ${version()}`);
ok('dosya değişti', ps(`(Get-Item '${EXE}').LastWriteTimeUtc.Ticks`) !== stamp);
const again = await until(() => { const p = running(); return p && p !== pid && p; }, 60); ok('kendiliğinden yeniden açıldı', !!again, `pid ${pid} → ${again}`);
await wait(6000); await kill(); a = await open(); ok('sürüm', await a.js(`return await __TAURI__.app.getVersion()`) === WANT);
const link = await a.js(`const A=new RTCPeerConnection,B=new RTCPeerConnection;A.onicecandidate=e=>B.addIceCandidate(e.candidate);B.onicecandidate=e=>A.addIceCandidate(e.candidate);const c=A.createDataChannel('x');const got=new Promise(r=>B.ondatachannel=e=>e.channel.onmessage=m=>r(m.data));c.onopen=()=>c.send('geldi');await A.setLocalDescription();await B.setRemoteDescription(A.localDescription);await B.setLocalDescription();await A.setRemoteDescription(B.localDescription);return Promise.race([got,new Promise(r=>setTimeout(()=>r('olmadı '+A.iceConnectionState),15000))])`); ok('kitap aktarma kanalı Windows’ta açılıyor', link === 'geldi', link);
const kept = JSON.parse(await a.js(look)); ok('okuma yeri duruyor', kept[2][0] === before[2][0], JSON.stringify(kept)); ok('kitap duruyor', await a.js(`return document.body.textContent.includes('Güncelleme denemesi')`));
a.end(); await kill(); console.log(`::notice title=Güncelleme::Kurulu ${old} kendini ${WANT} sürümüne güncelledi, yeniden açıldı (pid ${pid} → ${again}), okuma yeri ${before[2][0]} → ${kept[2][0]}`); process.exit(0);
