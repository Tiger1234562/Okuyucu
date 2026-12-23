# Bir kez görülmüş hatalar geri gelmesin: boş sayfalar, kopan veritabanı, açık kalan ekran, kaçan sayfa, GitHub yavaşlatması
from playwright.sync_api import sync_playwright
import os,sys
C='/usr/bin/google-chrome'; U='http://127.0.0.1:8123/index.html'; fail=0
def ok(t,c,x=''):
    global fail; fail+=not c; print('✓' if c else '✗',t,x)
METIN="""'Bölüm 1\\n\\n'+Array.from({length:300},(_,i)=>'Bu '+i+'. paragraf uzun bir cümleden oluşuyor ve sayfayı doldurmak için burada duruyor, anlam aramaya gerek yok.').join('\\n\\n')+'\\n\\nBölüm 2\\n\\nson'"""
KILIT="""(()=>{window.KILIT={acik:0,en:0};const w={request:async()=>{await new Promise(r=>setTimeout(r,250));KILIT.acik++;KILIT.en=Math.max(KILIT.en,KILIT.acik);const l={released:false,release:async()=>{if(!l.released){l.released=true;KILIT.acik--}}};return l}};Object.defineProperty(navigator,'wakeLock',{value:w,configurable:true})})()"""
with sync_playwright() as p:
    b=p.chromium.launch(**({'executable_path':C} if os.path.exists(C) else {})); cx=b.new_context(viewport={'width':430,'height':932},has_touch=True,is_mobile=True,device_scale_factor=2,locale='tr-TR'); cx.add_init_script(KILIT)
    durum={'k':'iyi'}
    def gh(r):
        H={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*,Authorization','Access-Control-Allow-Methods':'*','Access-Control-Expose-Headers':'Retry-After'}
        if r.request.method=='OPTIONS': return r.fulfill(status=204,headers=H)
        if durum['k']=='yavas': return r.fulfill(status=403,headers=H,json={'message':'You have exceeded a secondary rate limit.'})
        return r.fulfill(status=403,headers=H,json={'message':'Resource not accessible by personal access token'})
    cx.route('https://api.github.com/**',gh)
    g=cx.new_page(); g.on('pageerror',lambda e:ok('hata yok',False,e)); g.goto(U); g.wait_for_function('window.OKU'); E=g.evaluate; w=g.wait_for_timeout
    E(f"OKU.add([new File([{METIN}],'uzun.txt')])"); g.wait_for_selector('#read:not([hidden])'); w(600)
    ok('ekran kilidi tek',E("(async()=>{document.getElementById('bBack').click();await new Promise(r=>setTimeout(r,300));OKU.openBook([...OKU.D.S.books.keys()][0]);await new Promise(r=>setTimeout(r,120));for(let i=0;i<6;i++)OKU.awake();await new Promise(r=>setTimeout(r,800));return KILIT.acik})()")==1,E("KILIT"))
    ilk=E("OKU.R.pages"); boy=lambda v:(E(f"(()=>{{const e=document.getElementById('rSize');e.value={v};e.oninput({{target:e}})}})()"),w(220)); on=E("OKU.V.size")
    boy(34); boy(on); ok('yazı büyüyüp küçülünce boş sayfa kalmıyor',E("OKU.R.pages")==ilk,[ilk,E("OKU.R.pages")])
    boy(14); a=E("OKU.R.pages"); E("OKU.chapter(0)"); ok('sayfa sayısı doğru',a==E("OKU.R.pages"),a); boy(on)
    # parmak sayfanın ortasında durunca sayfa altından kaçmasın
    cd=cx.new_cdp_session(g); T=lambda t,x=None:cd.send('Input.dispatchTouchEvent',{'type':t,'touchPoints':[{'x':x,'y':500}] if x else []})
    E("OKU.chapter(0)"); w(300); T('touchStart',350)
    for x in range(340,190,-15): T('touchMove',x); w(10)
    w(120); s=E("document.getElementById('view').scrollLeft"); w(600); ok('sayfa parmağın altında duruyor',s>50 and E("document.getElementById('view').scrollLeft")==s,s); T('touchEnd'); w(500); ok('bırakınca çevriliyor',E("OKU.R.pg")==1)
    # art arda iki kitap: son dokunulan açılır
    E("(async()=>{await OKU.add([new File(['Kısa bir metin. '.repeat(40)],'kisa.txt'),new File(['Başka bir metin. '.repeat(40)],'baska.txt')])})()"); w(500); E("document.getElementById('bBack').click()"); w(200)
    ids=E("[...OKU.D.S.books.values()].map(x=>x.id)"); ok('üç kitap',len(ids)==3)
    r=E("""async([a,b])=>{const g=OKU.D.local.get;OKU.D.local.get=async(s,k)=>{if(s==='body')await new Promise(r=>setTimeout(r,k===a?300:20));return g(s,k)};const p=OKU.openBook(a);await new Promise(r=>setTimeout(r,30));await OKU.openBook(b);await p;OKU.D.local.get=g;return OKU.R.b.id===b}""",ids[:2]); ok('son dokunulan kitap açık',r)
    # taranmış kitap görünüm seçimini bozmasın
    E("document.querySelectorAll('#modes button')[1].click()"); w(200); ok('kaydırma modu',E("OKU.V.mode")=='scroll'); E("document.getElementById('bBack').click()"); w(100)
    E("(async()=>{await OKU.D.addBook('tarali1',{title:'Taralı',kind:'pdf',scan:true,chapters:[{t:'Sayfalar',h:'<p>x</p>',n:1}],toc:[{t:'Sayfalar',c:0,d:0}],notes:{},imgs:{},pages:[],pdf:3});await OKU.openBook('tarali1')})()"); w(500)
    ok('dosyası olmayan taranmış kitap uyarıyor','bu cihazda yok' in g.inner_text('#toast')); E("id=>OKU.openBook(id)",ids[0]); w(400); ok('kaydırma modu korunuyor',E("OKU.V.mode")=='scroll',E("OKU.V.mode"))
    E("(async()=>{await OKU.D.addBook('dosyasiz1',{title:'Dosyasız',kind:'pdf',chapters:[{t:'Bir',h:'<p>Akan metin burada.</p>',n:18}],toc:[{t:'Bir',c:0,d:0}],notes:{},imgs:{},pages:[[0,0]],pdf:1});await OKU.openBook('dosyasiz1')})()"); w(300); E("document.querySelectorAll('#modes button')[2].click()"); w(400)
    ok('özgün PDF yoksa akan metne dönüyor',E("OKU.R.b?.id")=='dosyasiz1' and E("document.getElementById('flow').textContent").startswith('Akan metin') and E("!document.getElementById('view').hidden")); E("document.getElementById('bBack').click()")
    # iPhone veritabanı bağlantısını koparırsa: yazılan kaybolmaz
    n=E("""(async()=>{const o=IDBDatabase.prototype.transaction;let k=0;IDBDatabase.prototype.transaction=function(...a){if(!k++)throw new DOMException('Connection to Indexed Database server lost. Refresh the page to try again','UnknownError');return o.apply(this,a)};
      await OKU.D.saveMark({b:'dosyasiz1',c:0,s:0,e:4,t:'Akan',k:'y',n:'kopmadan sonra'});IDBDatabase.prototype.transaction=o;return k})()"""); g.reload(); g.wait_for_function('window.OKU'); w(300)
    ok('bağlantı kopunca not kaybolmuyor',n>=2 and E("[...OKU.D.S.marks.values()].some(m=>m.n==='kopmadan sonra')"),n)
    # GitHub yavaşlatması anahtar hatası sanılmasın
    durum['k']='yavas'; m=E("OKU.Y.connect('x').catch(e=>e.message)"); ok('yavaşlatma ayrı söyleniyor','yavaşlattı' in m,m); durum['k']='izin'; m=E("OKU.Y.connect('x').catch(e=>e.message)"); ok('izin hatası anahtarı söylüyor','anahtarı' in m,m)
    b.close()
print('BAŞARISIZ' if fail else 'HEPSİ GEÇTİ'); sys.exit(fail)
