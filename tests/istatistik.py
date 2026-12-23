"""Okuma süresi sayacı (sahte saatle), istatistik sayfası ve yeni kolaylıklar."""
from playwright.sync_api import sync_playwright
import os,sys,json
C='/usr/bin/google-chrome'; U='http://127.0.0.1:8123/index.html'; fail=0
def ok(t,c,x=''):
    global fail; fail+=not c; print('✓' if c else '✗',t,x)
os.makedirs('/tmp/s',exist_ok=True)
with sync_playwright() as p:
    b=p.chromium.launch(**({'executable_path':C} if os.path.exists(C) else {}))
    cx=b.new_context(viewport={'width':1240,'height':800},locale='tr-TR',timezone_id='Europe/Berlin',service_workers='block'); g=cx.new_page(); g.on('pageerror',lambda e:(print('ERR',e),ok('hata yok',False)))
    g.clock.install(time='2026-12-23T21:00:00+01:00'); g.goto(U); g.wait_for_function('window.OKU'); ff=lambda s:(g.clock.run_for(s*1000 if s<20 else 20000),g.clock.fast_forward(max(0,(s-20)*1000)) if s>20 else None)
    g.set_input_files('#file','tests/deneme.pdf'); 
    for _ in range(40):
        g.clock.run_for(200)
        if g.evaluate("!document.getElementById('read').hidden&&OKU.R.mine!=null"): break
        g.wait_for_timeout(50)
    g.evaluate("OKU.jump({c:1,o:0})"); g.clock.run_for(500)
    S=lambda:g.evaluate("(()=>{const x=OKU.T.ofBook(OKU.R.b?.id||[...OKU.D.S.books.keys()][0]);return [Math.round(x.s),x.n]})()")
    a=S(); 
    for _ in range(5): g.clock.fast_forward(60000); g.keyboard.press('ArrowRight'); g.clock.run_for(300)
    c=S(); ok('5 sayfa x 1 dk = 5 dk',298<=c[0]-a[0]<=304,c); ok('okunan karakter sayıldı',c[1]>4000,c[1])
    g.clock.fast_forward(20*60000); g.keyboard.press('ArrowRight'); g.clock.run_for(300); d=S(); ok('20 dk unutulan kitaptan yalnız 1 dk',58<=d[0]-c[0]<=63,d[0]-c[0])
    n=d[1]; 
    for _ in range(4): g.clock.run_for(120); g.keyboard.press('ArrowRight')
    g.clock.run_for(300); e=S(); ok('hızla geçilen sayfa hıza katılmadı',e[1]-n<200,e[1]-n)
    g.evaluate("Object.defineProperty(document,'hidden',{value:true,configurable:true});document.dispatchEvent(new Event('visibilitychange'))"); f=S(); g.clock.fast_forward(4*60000); g.evaluate("Object.defineProperty(document,'hidden',{value:false,configurable:true});document.dispatchEvent(new Event('visibilitychange'))"); g.clock.run_for(100); ok('ekran gizliyken saymıyor',S()[0]-f[0]<=1,S()[0]-f[0])
    # geri dön
    h=g.evaluate("OKU.here()"); g.click('#dToc .li >> nth=4'); g.clock.run_for(300); ok('atlayınca dönüş çıkıyor','konumuna dön' in g.inner_text('#toast'),g.inner_text('#toast').replace('\n',' ')); g.click('#dToc .li >> nth=2'); g.clock.run_for(300); g.click('#toast button'); g.clock.run_for(400); ok('ilk yere döndü',g.evaluate("OKU.here()")==h,(h,g.evaluate("OKU.here()")))
    # bölümün en sonundaki yer
    ok('bölüm sonu yer imi başa atmıyor',g.evaluate("(()=>{OKU.chapter(1);OKU.jump({c:1,o:OKU.R.len-1});return OKU.R.pg===OKU.R.pages-1})()"))
    # dipnotsuz alıntı, renk değiştirme
    g.evaluate("(()=>{const a=document.querySelector('#flow a[data-n]'),p=a.closest('p'),r=document.createRange();r.selectNodeContents(p);OKU.jump({c:1,o:OKU.R.nodes.find(n=>p.contains(n[1]))[0]});getSelection().removeAllRanges();getSelection().addRange(r)})()"); g.clock.run_for(400); g.click('#sel button[data-k=y]'); g.wait_for_timeout(100)
    m=g.evaluate("[...OKU.D.S.marks.values()][0]"); ok('alıntıda dipnot numarası yok','tarafı suskundu' in m['t'],m['t'][:70]); g.evaluate("document.querySelector('#flow mark').click()"); g.click('#mCol [data-k=b]'); g.click('#markForm .btn:not(.o)'); g.wait_for_timeout(100); ok('vurgu rengi değişti',g.evaluate("document.querySelector('#flow mark').dataset.k")=='b')
    g.keyboard.down('Control'); g.mouse.move(700,400); g.mouse.wheel(0,-100); g.keyboard.up('Control'); g.clock.run_for(200); ok('Ctrl+tekerlek yazıyı büyütüyor',json.loads(g.evaluate("localStorage.getItem('ok.look')"))['size']==21)
    g.evaluate("document.getElementById('bBack').click()"); g.clock.run_for(300)
    # kalıcılık: künye yazılmadan kapansa da yer duruyor
    g.reload(); g.wait_for_function('window.OKU'); g.clock.run_for(300); ok('kapatınca süre ve yer duruyor',S()[0]>=d[0] and g.evaluate("[...OKU.D.S.books.values()][0].pos.c")==1,S())
    # geçmiş veri + sayfa
    g.evaluate("""(async()=>{const id=[...OKU.D.S.books.keys()][0],o={};let x=7;const rnd=()=>(x=x*16807%2147483647)/2147483647;for(let i=1;i<75;i++){if(rnd()<.3)continue;const d=new Date(Date.now()-i*864e5),k=OKU.T.dayKey(d)+'_telef1';o[k]={b:{[id]:[Math.round(rnd()*5400+300),9000]},h:{23:900,0:700,9:200}};if(rnd()<.4)o[k].b['aaaabbbbcccc']=[Math.round(rnd()*3000+100),4000]}OKU.T.learn('aaaabbbbcccc','Eskiden okuduğum kitap');o['bozuk']={b:1};await OKU.T.merge(o);OKU.shelf()})()"""); g.clock.run_for(200)
    g.click('#nav [data-s=stat]'); g.clock.run_for(200); g.screenshot(path='/tmp/s/ist-pc.png'); t=g.inner_text('#stats'); ok('sayfa dolu','Eskiden okuduğum kitap' in t and 'üst üste' in t and '23.00–01.00' in t); 
    g.hover('.cols [data-b="10"]'); ok('üzerine gelince gün anlatılıyor','Aralık' in g.inner_text('#told'),g.inner_text('#told')); g.click('#spans [data-span="2"]'); g.clock.run_for(100); ok('ay görünümü',g.locator('.cols [data-b]').count()==12); g.click('#spans [data-span="1"]'); g.set_viewport_size({'width':430,'height':860}); g.clock.run_for(400); g.screenshot(path='/tmp/s/ist-tel.png',full_page=False); ok('telefonda taşma yok',g.evaluate("[...document.querySelectorAll('#stats *')].every(e=>e.getBoundingClientRect().right<=innerWidth+1)"))
    g.evaluate("[...document.querySelectorAll('#nav button')].find(b=>b.dataset.s==='all').click()"); g.clock.run_for(100); g.click('[data-more]'); ok('kitap bilgisinde süre','okudun' in g.inner_text('#kI'),g.inner_text('#kI')); g.click('#kDone'); g.clock.run_for(200); ok('bitti işareti',g.evaluate("[...OKU.D.S.books.values()][0].pos.done")==1 and 'Bitti' in g.inner_text('#grid')); cx.close()
    # hız: 300 kitaplık kitaplık
    g=b.new_page(); g.goto(U); g.wait_for_function('window.OKU'); r=g.evaluate("""(async()=>{const c=document.createElement('canvas');c.width=360;c.height=540;const x=c.getContext('2d');for(let i=0;i<4000;i++){x.fillStyle=`hsl(${i*7%360} 50% 50%)`;x.fillRect(Math.random()*360,Math.random()*540,20,20)}const u=c.toDataURL('image/jpeg',.76);
      for(let i=0;i<300;i++)OKU.D.S.books.set('kitap'+i,{id:'kitap'+i,title:'Kitap '+i,author:'Y',kind:'epub',cover:u+' '.repeat(0),n:5e5,added:i,pos:{c:0,o:0,p:i/300,at:i}});
      const t=[];for(let i=0;i<5;i++){const a=performance.now();OKU.shelf();document.body.offsetHeight;t.push(Math.round(performance.now()-a))}return {kapakKB:Math.round(u.length/1024),ms:t}})()"""); print('300 kitap çizimi',r); ok('ikinci çizim 40 ms altında',max(r['ms'][1:])<40)
    b.close()
print('BAŞARISIZ' if fail else 'HEPSİ GEÇTİ'); sys.exit(fail)
