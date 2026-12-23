"""Kitabı öbür cihazdan doğrudan indirme: iki cihaz + sahte GitHub, gerçek WebRTC."""
from playwright.sync_api import sync_playwright
import os,json,sys,hashlib
C='/usr/bin/google-chrome'; U='http://127.0.0.1:8123/index.html'; G={}; fail=0; LOG=[]; ALL={}; GEC=[]; SUP=[0]
def ok(t,c,x=''):
    global fail; fail+=not c; print('✓' if c else '✗',t,x)
def gh(r):
    q=r.request; p=q.url.split('api.github.com')[1]; H={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*,Authorization','Access-Control-Allow-Methods':'*','Access-Control-Expose-Headers':'ETag'}
    if q.method=='OPTIONS': return r.fulfill(status=204,headers=H)
    if p.startswith('/gists?'): return r.fulfill(headers=H,json=[{'id':k,**v} for k,v in G.items()])
    if q.method=='POST':
        b=q.post_data_json; k='g%d'%(len(ALL)+1); ALL[k]=G[k]={'description':b['description'],'files':b['files'],'created_at':'2020-01-01T00:00:00Z' if 'geçici' in b['description'] and SUP[0] else '2099-01-01T00:00:00Z'}; assert b['public'] is False
        if k!='g1': GEC.append(q.post_data)
        return r.fulfill(status=201,headers=H,json={'id':k,**G[k]})
    k=p.split('/')[-1]; g=G.get(k)
    if g is None: return r.fulfill(status=404,headers=H,json={})
    if q.method=='DELETE': del G[k]; return r.fulfill(status=204,headers=H)
    if q.method=='PATCH':
        LOG.append(q.post_data)
        for n,v in q.post_data_json['files'].items():
            if v is None: g['files'].pop(n,None)
            else: g['files'][n]=v
    t='"'+hashlib.md5(json.dumps(g).encode()).hexdigest()+'"'
    if q.method=='GET' and q.headers.get('if-none-match')==t: return r.fulfill(status=304,headers={**H,'ETag':t})
    r.fulfill(headers={**H,'ETag':t},json={'id':k,**g})
def dev(b,mob):
    cx=b.new_context(viewport={'width':430,'height':860} if mob else {'width':1240,'height':800},has_touch=mob,is_mobile=mob); cx.route('https://api.github.com/**',gh)
    g=cx.new_page(); g.on('pageerror',lambda e:ok('hata yok',False,e)); g.on('console',lambda m:print('  konsol',m.text[:200]) if 'gönderme' in m.text else None); g.goto(U); g.wait_for_function('window.OKU'); return cx,g
def bagla(g): g.evaluate("OKU.Y.connect('iyi')"); g.wait_for_timeout(700)
S=lambda g:g.evaluate("OKU.Y.sync()")
def bekle(g,js,s=60):
    try: g.wait_for_function(js,timeout=s*1000); return True
    except Exception: return False
with sync_playwright() as p:
    b=p.chromium.launch(args=['--disable-features=WebRtcHideLocalIpsWithMdns'],**({'executable_path':C} if os.path.exists(C) else {})); cp,pc=dev(b,False); ct,tel=dev(b,True); bagla(pc)
    pc.set_input_files('#file','tests/buyuk.pdf'); pc.wait_for_selector('#read:not([hidden])',timeout=60000); pc.wait_for_timeout(500); pc.evaluate("OKU.jump({c:3,o:900})"); pc.wait_for_timeout(300); yer=pc.evaluate("OKU.here()"); i=pc.evaluate("OKU.R.b.id")
    pc.evaluate("OKU.D.saveMark({b:OKU.R.b.id,c:3,s:900,e:930,t:'not',k:'g',n:'x'})"); pc.evaluate("document.getElementById('bBack').click()"); S(pc); pc.wait_for_timeout(400)
    bagla(tel); os.makedirs('/tmp/s',exist_ok=True); tel.wait_for_timeout(300); tel.screenshot(path='/tmp/s/g1.png')
    ok('boş telefonda kitap listede',tel.is_visible('[data-get]'),tel.inner_text('#others')[:120]); tel.click('[data-get]'); tel.wait_for_timeout(500); tel.screenshot(path='/tmp/s/g2.png'); ok('aranıyor yazıyor','aranıyor' in tel.inner_text('#others') or 'Hazır' in tel.inner_text('#others'))
    ok('kitap indi',bekle(tel,f"OKU.D.S.books.has('{i}')"),tel.inner_text('#toast')); tel.wait_for_timeout(500); tel.screenshot(path='/tmp/s/g3.png'); ok('bildirim','indi' in tel.inner_text('#toast')); ok('PC haber verdi','gönderildi' in pc.inner_text('#toast'),pc.inner_text('#toast'))
    H="async i=>{const h=async b=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',b))].join();return [await h(await OKU.D.local.get('file',i)),await h(new TextEncoder().encode(JSON.stringify(await OKU.D.local.get('body',i))))]}"
    ok('PDF ve metin birebir aynı',tel.evaluate(H,i)==pc.evaluate(H,i)); ok('listeden düştü',not tel.is_visible('[data-get]'))
    tel.click('#toast button'); tel.wait_for_timeout(900); ok('PC’deki yerden açıldı',tel.evaluate("OKU.here()")['c']==yer['c'] and abs(tel.evaluate("OKU.here()")['o']-yer['o'])<900,[yer,tel.evaluate("OKU.here()")]); ok('notu da geldi',tel.evaluate("[...OKU.D.S.marks.values()].length")==1)
    tel.evaluate("document.getElementById('bBack').click()"); tel.wait_for_timeout(1500); ok('kitap GitHub’a yüklenmedi',max(map(len,LOG))<30000 and 'iste.json' not in G['g1']['files'] and 'yanit.json' not in G['g1']['files'],f"en büyük yazma {max(map(len,LOG))} bayt, dosyalar {list(G['g1']['files'])}")
    # doğrudan olmuyorsa: sorar, onayla şifreli parçalar GitHub'dan geçer, sonra silinir
    c3,uc=dev(b,True); uc.evaluate("window.RTCPeerConnection=undefined"); bagla(uc); uc.click('[data-get]'); ok('doğrudan olmayınca soruyor',bekle(uc,"document.getElementById('dYol').open",10)); uc.wait_for_timeout(300); uc.screenshot(path='/tmp/s/g5.png'); ok('onaysız hiçbir şey yüklenmedi',not GEC)
    uc.click('#yolGo'); uc.wait_for_timeout(6500); uc.screenshot(path='/tmp/s/g6.png'); ok('GitHub yoluyla indi',bekle(uc,f"OKU.D.S.books.has('{i}')",90),uc.inner_text('#toast')); uc.wait_for_timeout(300)
    ok('şifreli yol: birebir aynı',uc.evaluate(H,i)==pc.evaluate(H,i)); uc.wait_for_timeout(5000); ok('geçici parçalar silindi',list(G)==['g1'] and list(G['g1']['files'])==['okuyucu.json'],[list(G),list(G['g1']['files'])])
    import base64; ham=b''.join(base64.b64decode(json.loads(x)['files'][n]['content']) for x in GEC for n in sorted(json.loads(x)['files'])); ok('giden parçalar okunamıyor',len(ham)>1000 and b'%PDF' not in ham and b'chapters' not in ham and b'buyuk' not in ham,f'{len(GEC)} parti, {len(ham)} bayt, en büyük istek {max(map(len,GEC))}')
    ok('parça 1 MB altında',max(len(f['content']) for x in GEC for f in json.loads(x)['files'].values())<=900000)
    # yarıda kapanırsa kalan parçayı sonraki açılış süpürür
    SUP[0]=1; uc.evaluate("OKU.Y.temp({'p0.txt':{content:'x'}})"); uc.wait_for_timeout(300); a=len(G); uc.evaluate("OKU.Y.sweep()"); uc.wait_for_timeout(400); ok('yarım kalanı süpürüyor',a==2 and list(G)==['g1']); SUP[0]=0; c3.close()
    # telefondan PC'ye
    tel.set_input_files('#file','tests/deneme.epub'); tel.wait_for_selector('#read:not([hidden])'); tel.wait_for_timeout(300); tel.evaluate("document.getElementById('bBack').click()"); S(tel); S(pc); pc.wait_for_timeout(300); pc.screenshot(path='/tmp/s/g4.png'); pc.click('[data-get]'); ok('telefondan PC’ye de geçiyor',bekle(pc,"OKU.D.S.books.size===2"))
    # vazgeçme ve kapalı cihaz
    pc.set_input_files('#file','tests/deneme.txt'); pc.wait_for_selector('#read:not([hidden])'); pc.wait_for_timeout(300); pc.evaluate("document.getElementById('bBack').click()"); S(pc); pc.wait_for_timeout(300); cp.close(); S(tel); tel.wait_for_timeout(300)
    tel.click('[data-get]'); tel.wait_for_timeout(1500); tel.click('[data-stop]'); ok('vazgeçme',bekle(tel,"!document.querySelector('[data-stop]')",10)); tel.wait_for_timeout(500); tel.click('[data-get]'); ok('PC kapalıysa anlatıyor',bekle(tel,"document.getElementById('toast').textContent.includes('yanıt vermedi')",95),tel.inner_text('#toast')); b.close()
print('BAŞARISIZ' if fail else 'HEPSİ GEÇTİ'); sys.exit(fail)
