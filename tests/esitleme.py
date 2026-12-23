"""İki cihaz + sahte GitHub: Gist eşitlemesi. Ayrıca internetsiz açılış."""
from playwright.sync_api import sync_playwright
import os
C='/usr/bin/google-chrome'
import json,sys
U='http://127.0.0.1:8123/index.html'; G={}; N=[0]; fail=0
def ok(t,c,x=''):
    global fail; fail+=not c; print('✓' if c else '✗',t,x)
def gh(r):
    q=r.request; p=q.url.split('api.github.com')[1]; H={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'*'}
    if q.method=='OPTIONS': return r.fulfill(status=204,headers=H)
    if q.headers.get('authorization')!='Bearer iyi': return r.fulfill(status=401,headers=H,json={})
    N[0]+=q.method=='PATCH'
    if p.startswith('/gists?'): return r.fulfill(headers=H,json=[{'id':k,**v} for k,v in G.items()])
    if q.method=='POST': b=q.post_data_json; G['g1']={'description':b['description'],'files':b['files']}; assert b['public'] is False; return r.fulfill(status=201,headers=H,json={'id':'g1',**G['g1']})
    k=p.split('/')[-1]
    if k not in G: return r.fulfill(status=404,headers=H,json={})
    if q.method=='PATCH': G[k]['files'].update(q.post_data_json['files'])
    r.fulfill(headers=H,json={'id':k,**G[k]})
def dev(b,mob):
    cx=b.new_context(viewport={'width':430,'height':860} if mob else {'width':1240,'height':800},has_touch=mob,is_mobile=mob); cx.route('https://api.github.com/**',gh)
    g=cx.new_page(); g.on('pageerror',lambda e:(print('ERR',e),ok('hata yok',False))); g.goto(U); g.wait_for_function('window.OKU'); return cx,g
S=lambda g:g.evaluate("OKU.Y.sync()")
with sync_playwright() as p:
    b=p.chromium.launch(**({'executable_path':C} if os.path.exists(C) else {})); cp,pc=dev(b,False); ct,tel=dev(b,True)
    pc.click('#bSet2'); pc.fill('#gTok','kotu'); pc.click('#gForm .btn'); pc.wait_for_timeout(500); ok('yanlış anahtar anlatılıyor','geçersiz' in pc.inner_text('#gState'),pc.inner_text('#gState'))
    pc.fill('#gTok','iyi'); pc.click('#gForm .btn'); pc.wait_for_timeout(600); ok('PC bağlandı',pc.evaluate("OKU.Y.G.state")=='eşit'); pc.evaluate("document.getElementById('dSet').close()")
    pc.set_input_files('#file','tests/deneme.pdf'); pc.wait_for_selector('#read:not([hidden])'); pc.wait_for_timeout(400); pc.evaluate("OKU.jump({c:2,o:4000})"); pc.wait_for_timeout(300)
    pc.evaluate("OKU.D.saveMark({b:OKU.R.b.id,c:2,s:4000,e:4040,t:'pc notu',k:'g',n:'x',ct:'II',sp:9})"); pc.evaluate("document.getElementById('bBack').click()"); S(pc); pc.wait_for_timeout(300)
    ok('kitap metni Gist’e gitmiyor','Koridorun' not in json.dumps(G,ensure_ascii=False),f"{len(json.dumps(G))} bayt")
    tel.evaluate("OKU.Y.connect('iyi')"); tel.wait_for_timeout(500); ok('telefon öbür cihazdaki kitabı söylüyor','Kuzey' in tel.evaluate("JSON.stringify(OKU.Y.G.others)"))
    tel.set_input_files('#file','tests/deneme.pdf'); tel.wait_for_selector('#read:not([hidden])'); tel.wait_for_timeout(500); h=tel.evaluate("OKU.here()"); ok('aynı dosya kaldığı yerden açıldı',h=={'c':2,'o':4000},h); ok('not da geldi',tel.evaluate("document.querySelectorAll('#flow mark').length")>=1)
    for _ in range(3): tel.evaluate("OKU.turn(1)"); tel.wait_for_timeout(260)
    tel.evaluate("(async()=>{const m=[...OKU.D.S.marks.values()][0];await OKU.D.delMark(m.id)})()"); h=tel.evaluate("OKU.here()"); tel.evaluate("document.getElementById('bBack').click()"); tel.wait_for_timeout(200); S(tel); tel.wait_for_timeout(300)
    pc.locator('[data-open]').first.click(); pc.wait_for_timeout(500); S(pc); pc.wait_for_timeout(500); ok('açık PC penceresi haber veriyor','konumundasın' in pc.inner_text('#toast'),pc.inner_text('#toast').replace('\n',' ')); ok('silinen not PC’de de silindi',pc.evaluate("OKU.D.S.marks.size")==0)
    pc.evaluate("document.getElementById('bBack').click()"); S(pc); pc.wait_for_timeout(300); r=json.loads(G['g1']['files']['okuyucu.json']['content']); q=list(r['pos'].values())[0]; ok('PC eski yerle ezmedi',(q['c'],q['o'])==(h['c'],h['o']),(q,h))
    n=N[0]; S(pc); S(tel); S(pc); ok('değişiklik yoksa yazmıyor',N[0]==n)
    # okuma süreleri iki cihazdan toplanıyor
    pc.evaluate("(async()=>{const id=[...OKU.D.S.books.keys()][0];await OKU.T.merge({'2026-12-01_pcpc11':{b:{[id]:[3600,0]},h:{20:3600}}})})()"); tel.evaluate("(async()=>{const id=[...OKU.D.S.books.keys()][0];await OKU.T.merge({'2026-12-01_teltel':{b:{[id]:[1800,0]},h:{23:1800}}})})()")
    for _ in range(2): S(pc); S(tel)
    S(pc); pc.wait_for_timeout(300); q=[x.evaluate("Math.round(OKU.T.ofBook([...OKU.D.S.books.keys()][0]).s/60)") for x in (pc,tel)]; ok('PC ve telefonun süreleri toplandı',q[0]==q[1]>=90,q)
    # yerinde düzeltme öbür cihaza geçiyor, orada geri alınınca burada da geri alınıyor
    pc.evaluate("OKU.openBook([...OKU.D.S.books.keys()][0])"); pc.wait_for_timeout(600); pc.evaluate("OKU.jump({c:2,o:4000})"); pc.wait_for_timeout(300); asil=pc.evaluate("OKU.R.d.chapters[2].h")
    pc.evaluate("(()=>{const t=document.getElementById('flow').textContent,i=t.indexOf('üç kez',4000);OKU.openFix({s:i,e:i+6})})()"); v=pc.input_value('#fNew'); pc.fill('#fNew',v.replace('üç kez','DÖRT kez')); pc.click('#fixForm .btn'); pc.wait_for_timeout(500); yeni=pc.evaluate("OKU.R.d.chapters[2].h"); ok('PC’de düzeltildi','DÖRT kez' in yeni and yeni!=asil)
    S(pc); tel.evaluate("OKU.openBook([...OKU.D.S.books.keys()][0])"); tel.wait_for_timeout(500); S(tel); tel.wait_for_timeout(700); ok('açık telefonda düzeltme göründü',tel.evaluate("OKU.R.d.chapters[2].h")==yeni)
    tel.evaluate("OKU.undoFix([...OKU.D.S.marks.values()].find(m=>m.k==='ed').id)"); tel.wait_for_timeout(500); S(tel); S(pc); pc.wait_for_timeout(700); ok('telefonda geri alınca PC aslına döndü',pc.evaluate("OKU.R.d.chapters[2].h")==asil==tel.evaluate("OKU.R.d.chapters[2].h"))
    for x in (tel,pc): x.evaluate("OKU.jump(%s)"%json.dumps(h)); x.wait_for_timeout(300); x.evaluate("document.getElementById('bBack').click()"); x.wait_for_timeout(200)
    # internetsiz
    tel.wait_for_function("navigator.serviceWorker.controller||navigator.serviceWorker.ready.then(()=>true)"); tel.wait_for_timeout(800); ct.set_offline(True); tel.goto(U+'?x=1'); tel.wait_for_function('window.OKU'); tel.locator('[data-open]').first.click(); tel.wait_for_selector('#read:not([hidden])'); tel.wait_for_timeout(500)
    ok('internetsiz açıldı ve okunuyor',tel.evaluate("OKU.here()")==h and tel.evaluate("document.fonts.check('16px Literata')"),tel.evaluate("OKU.Y.G.state")); tel.evaluate("document.getElementById('bBack').click()")
    tel.set_input_files('#file','tests/buyuk.pdf'); tel.wait_for_selector('#read:not([hidden])',timeout=60000); ok('internetsiz PDF eklendi',True)
    b.close()
print('BAŞARISIZ' if fail else 'HEPSİ GEÇTİ'); sys.exit(fail)
