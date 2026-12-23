# Kim bu, yerinde düzeltme, okuma cetveli, parlaklık, kitap haritası
from playwright.sync_api import sync_playwright
import os
C='/usr/bin/google-chrome'; U='http://127.0.0.1:8123/index.html'; HATA=[]
def ok(k,ad,ek=''):
    print('✓' if k else '✗',ad,ek)
    if not k: HATA.append(ad)
SEC="""(w)=>{const f=document.getElementById('flow').textContent,i=f.indexOf(w,OKU.R.off);const at=o=>{let n=0;const k=document.createTreeWalker(document.getElementById('flow'),4);while(k.nextNode()){const l=k.currentNode.length;if(n+l>o)return [k.currentNode,o-n];n+=l}};const r=document.createRange();r.setStart(...at(i));const e=at(i+w.length-1);r.setEnd(e[0],e[1]+1);getSelection().removeAllRanges();getSelection().addRange(r);return i}"""
def run(b,ad,vw,vh,mob):
    cx=b.new_context(viewport={'width':vw,'height':vh},device_scale_factor=2 if mob else 1,has_touch=mob,is_mobile=mob,locale='tr-TR')
    g=cx.new_page(); g.on('pageerror',lambda e:(print(ad,'ERR',e),HATA.append(str(e)))); g.goto(U); g.wait_for_function('window.OKU'); g.wait_for_timeout(300)
    sh=lambda n:g.screenshot(path=f'/tmp/s/y-{ad}-{n}.png'); E=g.evaluate; w=g.wait_for_timeout
    dolgu=' '.join(f'Rüzgâr {i}. kez esti ve gemi ağır ağır döndü.' for i in range(60))
    # dipnotlu kitap: html ile
    E("""async(dolgu)=>{const p=(s)=>'<p>'+s+'</p>';const ch=(t,b)=>{const h='<h2>'+t+'</h2>'+b;const e=document.createElement('div');e.innerHTML=h;return{t,h,n:e.textContent.length}};
      const chapters=[ch('Bir',p('Talos <i>Sancak</i><a data-n="1-1"><sup>1</sup></a> tarafına baktı. Servitor<a data-n="1-2"><sup>2</sup></a> sustu.')+p(dolgu)),ch('İki',p('Talos’un gemisi sancak yönüne döndü. Bir servitorlar sürüsü geçti; Attalos başka biriydi. Mercutian güldü.')+p('Kürt <i>bir</i> homurtu ile baktı<a data-n="2-1"><sup>3</sup></a> ve gitti. Sonra sustu.')+p(dolgu)+p('Talos sona geldi.')),ch('Üç',p('Talos ölmedi, SÜRPRİZ. Mercutian da burada.')+p(dolgu))];
      await OKU.D.addBook('deneme1',{title:'Deneme',author:'',kind:'html',chapters,toc:chapters.map((c,i)=>({t:c.t,c:i,d:0})),notes:{'1-1':'<p><strong>Sancak: </strong>Geminin sağ tarafı.</p>','1-2':'<p><strong>Servitor: </strong>Yarı makine işçi.</p>','2-1':'<p>Ses.</p>'}});await OKU.openBook('deneme1')}""",dolgu); w(700)
    E("OKU.jump({c:1,o:0})"); w(300)
    ok(E("[...document.querySelectorAll('#flow [data-w]')].map(x=>x.textContent)")==['sancak','servitorlar'],ad+' terimler işaretli')
    ok(E("document.getElementById('flow').textContent.length===OKU.R.len"),ad+' işaret metni bozmuyor')
    E(SEC,'Talos’un'); w(400); sh('1secim'); r=E("(()=>{const r=document.getElementById('sel').getBoundingClientRect();return[r.left>=0,r.right<=innerWidth,r.top>=0,r.bottom<=innerHeight,r.height]})()"); ok(all(r[:4]) and r[4]<120,ad+' seçim çubuğu sığıyor',r)
    g.click('#sel [data-a=w]'); w(250); t=g.inner_text('#dNote'); sh('2kimbu'); ok('Talos' in t and 'ilki' in t and 'SÜRPRİZ' not in t and 'sona geldi' not in t and 'Attalos başka' not in t.replace('Bir servitorlar',''),ad+' kim bu ilerisini göstermiyor',t[:160].replace('\n',' | '))
    ok('Sancak tarafına' in t and E("document.getElementById('toast').hidden"),ad+' alıntı temiz, bildirim üstte değil'); ok('Buraya kadar 2 kez' in t,ad+' sayım doğru'); g.click('#dNote .li'); w(400); ok(E("OKU.R.c")==0,ad+' yerine gidiyor'); E("OKU.jump({c:1,o:0})"); w(300)
    E("document.querySelector('#flow [data-w]').click()"); w(250); t=g.inner_text('#dNote'); ok('sağ tarafı' in t,ad+' terime dokununca dipnot'); E("document.getElementById('dNote').close()")
    E("OKU.jump({c:0,o:0})"); w(250); E("OKU.who('Mercutian')"); w(150); ok('geçmiyor' in g.inner_text('#dNote'),ad+' ileride geçen isim sızmıyor'); E("document.getElementById('dNote').close();OKU.jump({c:1,o:0})"); w(300)
    # düzeltme
    E(SEC,'ve gitti'); w(350); g.click('#sel [data-a=n]'); g.fill('#mNote','not'); g.click('#markForm .btn:not(.o)'); w(250); n0=E("OKU.R.len")
    E(SEC,'homurtu'); w(350); g.click('#sel [data-a=f]'); w(200); v=g.input_value('#fNew'); sh('3duzelt'); ok(v=='Kürt bir homurtu ile baktı³ ve gitti.',ad+' cümle doğru açılıyor',v)
    g.fill('#fNew','Kısa bir homurtuyla dönüp baktı³ ve gitti.'); g.click('#fixForm .btn'); w(500)
    h=E("OKU.R.d.chapters[1].h"); ok('Kısa <i>bir</i> homurtuyla dönüp baktı<a data-n="2-1"><sup>3</sup></a> ve gitti.' in h,ad+' biçim ve dipnot yerinde'); ok(E("document.getElementById('flow').textContent.length===OKU.R.d.chapters[1].n&&OKU.R.sum.at(-1)===OKU.R.all"),ad+' uzunluklar doğru')
    ok(E("[...document.querySelectorAll('#flow mark')].map(x=>x.textContent).join('')").startswith('ve gitti'),ad+' vurgu kaymadı',E("[...document.querySelectorAll('#flow mark')].map(x=>x.textContent).join('')"))
    g.reload(); g.wait_for_function('window.OKU'); w(300); E("OKU.openBook('deneme1')"); w(600); ok('Kısa <i>' in E("OKU.R.d.chapters[1].h"),ad+' düzeltme kalıcı')
    E("OKU.openToc(1)"); w(250); sh('4notlar'); ok('Kürt bir' in g.inner_text('#tocList'),ad+' düzeltme listede'); ok(E("[...document.querySelectorAll('#tocList .li')].length")==2,ad+' düzeltme not sayılmıyor'); g.click('[data-undo]'); w(500); ok('Kürt <i>bir</i> homurtu ile baktı' in E("OKU.R.d.chapters[1].h") and E("OKU.R.len")==n0,ad+' geri alma aslına döner')
    ok(E("[...document.querySelectorAll('#flow mark')].map(x=>x.textContent).join('')").startswith('ve gitti'),ad+' geri alınca vurgu yerinde')
    # harita
    E("OKU.openToc(3)"); w(250); sh('5harita'); ok(E("document.querySelectorAll('.map button').length")==3 and E("document.querySelectorAll('.map i b').length")==1,ad+' harita'); ok(E("(()=>{const l=document.querySelector('.tabs');return l.scrollWidth<=l.clientWidth+1})()"),ad+' sekmeler sığıyor')
    q=E("(()=>{const r=document.querySelectorAll('.map i')[2].getBoundingClientRect();return[r.left+r.width*.5,r.top+7]})()"); (g.touchscreen.tap if mob else g.mouse.click)(*q); w(400); p=E("[OKU.R.c,OKU.here().o/OKU.R.len]"); ok(p[0]==2 and .3<p[1]<=.55,ad+' haritadan atlama',p)
    # cetvel
    if not mob: E("document.getElementById('dToc').close()")
    E("OKU.V.rule=1;OKU.ruler();OKU.jump({c:2,o:0})"); w(500); a=E("(()=>{const r=document.getElementById('rule');const b=r.getBoundingClientRect();return[r.hidden,b.top,b.height,OKU.rl.n.length]})()"); ok(not a[0] and a[2]>20 and a[3]>8,ad+' cetvel',a); E("OKU.ruleStep(1);OKU.ruleStep(1)"); w(150); sh('6cetvel'); ok(E("document.getElementById('rule').getBoundingClientRect().top")>a[1]+30,ad+' cetvel iniyor')
    n=a[3]; E(f"for(let i=0;i<{n}-2;i++)OKU.ruleStep(1)"); w(500); ok(E("[OKU.R.pg,OKU.rl.i]")==[1,0],ad+' cetvel sayfayı çeviriyor',E("[OKU.R.pg,OKU.rl.i]")); E("OKU.ruleStep(-1)"); w(500); ok(E("[OKU.R.pg,OKU.rl.i]")==[0,n-1],ad+' cetvel geri dönüyor',E("[OKU.R.pg,OKU.rl.i]"))
    E("OKU.V.rule=3;OKU.V.ruleN=3;OKU.ruler();OKU.rl.i=4;OKU.ruler()"); w(150); sh('7karart')
    if mob:
        cd=cx.new_cdp_session(g)
        def cek(x,y0,y1):
            cd.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y0}]})
            for i in range(1,11): cd.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x,'y':y0+(y1-y0)*i/10}]}); w(12)
            cd.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]}); w(300)
        i0=E("OKU.rl.i"); pg=E("OKU.R.pg"); cek(220,400,500); ok(E("OKU.rl.i")>i0 and E("OKU.R.pg")==pg,'tel parmakla cetvel',[i0,E("OKU.rl.i")])
        cek(10,300,520); d=E("OKU.V.dim"); sh('8parlak'); ok(d>15 and E("OKU.R.pg")==pg and not E("document.getElementById('read').classList.contains('ui')"),'tel kenardan parlaklık',d); cek(10,520,200); ok(E("OKU.V.dim")==0,'tel parlaklık geri')
        w(900); g.touchscreen.tap(10,400); w(350); ok(E("OKU.R.pg")!=pg or E("OKU.R.c")!=2,'tel sol kenara dokunma hâlâ sayfa çeviriyor')
    else:
        g.mouse.move(vw*.35,vh*.5); w(80); x=E("OKU.rl.i"); g.mouse.move(vw*.35,vh*.7); w(80); ok(E("OKU.rl.i")>x,'pc cetvel fareyi izliyor'); g.keyboard.press('c'); w(200); ok(E("document.getElementById('rule').hidden"),'pc C kapatıyor'); g.keyboard.press('c'); g.keyboard.press('ArrowDown'); w(200); g.keyboard.press('h'); w(250); ok(E("!!document.querySelector('.map')"),'pc H harita')
    E("OKU.V.rule=0;OKU.ruler();document.getElementById('dToc').close();document.getElementById('bBack').click()"); w(300)
    ok(E("document.documentElement.scrollWidth-innerWidth")<=0,ad+' taşma yok')
    # arama ve kaydırma sürerken kitap kapanırsa: hata yok, "geri dön" bildirimi kitaplıkta kalmaz
    for ms in (0,120,230,400):
        E("OKU.openBook('deneme1')"); w(400); E("()=>{OKU.openToc(2);const f=document.getElementById('fq');f.value='gemi';f.dispatchEvent(new Event('input'));const s=document.getElementById('seek');s.value=700;s.dispatchEvent(new Event('input'))}"); w(ms); E("document.getElementById('bBack').click()"); w(500)
    ok(E("document.getElementById('toast').hidden||!document.querySelector('#toast button')"),ad+' kapanınca eski bildirim kalkıyor')
    E("OKU.Y.G.others=[{id:'aaaa1',t:'Uzaktaki',p:.3}];OKU.shelf()"); g.click('[data-hide=aaaa1]'); w(150); ok(g.inner_text('#others')=='',ad+' öbür cihaz listesinden kaldırma'); E("OKU.Y.G.others=[]")
    # gerçek dosyalarla açılış
    g.set_input_files('#file','tests/deneme.pdf'); g.wait_for_selector('#read:not([hidden])'); w(800); ok(E("OKU.terms().length")>=0,ad+' pdf terimleri',E("OKU.terms().slice(0,4).map(x=>x.t)")); E("document.getElementById('bBack').click()"); w(300)
    g.set_input_files('#file','tests/buyuk.pdf'); g.wait_for_function("OKU.R.b&&OKU.R.d.chapters.length>1&&OKU.R.b.title!=='Deneme'&&!document.querySelector('#dBusy[open]')",timeout=60000); w(900)
    ms=E("(()=>{const {R}=OKU;OKU.chapter(R.d.chapters.length-1,0,true);R.terms=null;const a=performance.now();OKU.terms();const b=performance.now();const w=document.getElementById('flow').textContent.match(/\\p{Lu}\\p{L}{4,}/u)[0];OKU.who(w);return [Math.round(b-a),Math.round(performance.now()-b),R.all,w]})()"); ok(ms[0]<400 and ms[1]<900,ad+' büyük kitapta hız (ms)',ms); cx.close()
os.makedirs('/tmp/s',exist_ok=True)
with sync_playwright() as p:
    b=p.chromium.launch(**({'executable_path':C} if os.path.exists(C) else {}))
    for a in (('tel',390,844,True),('pc',1240,790,False)): run(b,*a)
    b.close()
print('HATA:',HATA) if HATA else print('Hepsi geçti'); raise SystemExit(bool(HATA))
