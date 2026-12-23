"""Gerçek Tauri uygulamasını (Linux derlemesi, WebKit) sürer: Rust saklama katmanı ve WebKit düzeni birlikte denenir.
Çalıştırma: cd desktop/src-tauri && cargo build && xvfb-run python3 ../../tests/uygulama.py"""
import json,urllib.request,subprocess,os,time,shutil,base64,sys
H=os.path.dirname(os.path.abspath(__file__)); APP=os.path.join(H,'../desktop/src-tauri/target/debug/okuyucu'); DATA='/tmp/oku-veri'; OUT='/tmp/s'
shutil.rmtree(DATA,ignore_errors=True); os.makedirs(OUT,exist_ok=True)
env=dict(os.environ,XDG_DATA_HOME=DATA,TAURI_AUTOMATION='true',TAURI_WEBVIEW_AUTOMATION='true',WEBKIT_DISABLE_COMPOSITING_MODE='1',NO_AT_BRIDGE='1')
# sahte sürüm sunucusu
import hashlib,threading,http.server
EXE=b'x'*500000; SURUM={'surum':'0.0.1','ozet':hashlib.sha256(EXE).hexdigest(),'boyut':len(EXE)}
class Q(http.server.BaseHTTPRequestHandler):
    def do_GET(s): b=json.dumps(SURUM).encode() if s.path.endswith('surum.json') else EXE; s.send_response(200); s.send_header('Content-Length',str(len(b))); s.end_headers(); s.wfile.write(b)
    def log_message(s,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),Q); threading.Thread(target=srv.serve_forever,daemon=True).start(); env['OKUYUCU_SURUM_ADRESI']=f'http://127.0.0.1:{srv.server_port}'
drv=subprocess.Popen(['WebKitWebDriver','--port=4455'],env=env,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
def call(m,p,b=None):
    r=urllib.request.Request('http://127.0.0.1:4455'+p,method=m,data=json.dumps(b or {}).encode() if m=='POST' else None,headers={'Content-Type':'application/json'})
    try: return json.load(urllib.request.urlopen(r,timeout=60))['value']
    except urllib.error.HTTPError as e: raise RuntimeError(e.read().decode()[:400])
def start(args=[]):
    global S; S='/session/'+call('POST','/session',{'capabilities':{'alwaysMatch':{'webkitgtk:browserOptions':{'binary':APP,'args':args}}}})['sessionId']
    for _ in range(40):
        if js('return !!window.OKU'): return
        time.sleep(.25)
    raise SystemExit('uygulama açılmadı')
js=lambda c,*a:call('POST',S+'/execute/sync',{'script':c,'args':list(a)})
aj=lambda c:call('POST',S+'/execute/async',{'script':'const done=arguments[arguments.length-1];(async()=>{'+c+'})().then(done,e=>done("HATA "+(e?.message||e)))','args':[]})
shot=lambda n:open(f'{OUT}/app-{n}.png','wb').write(base64.b64decode(call('GET',S+'/screenshot')))
key=lambda k:js("document.dispatchEvent(new KeyboardEvent('keydown',{key:arguments[0],bubbles:true}))",k)
fail=0
def ok(t,c,x=''):
    global fail; fail+=not c; print('✓' if c else '✗',t,x)
try:
    pdf=os.path.join(H,'deneme.pdf')
    start([pdf]); 
    for _ in range(40):
        if js("return !document.getElementById('read').hidden"): break
        time.sleep(.25)
    time.sleep(1)
    ok('çift tıklanan PDF açıldı',js("return OKU.R.b?.title")=='Kuzey Yıldızı',js("return navigator.userAgent.slice(-60)"))
    ok('masaüstü düzeni',js("return document.body.classList.contains('desk')")); shot('1')
    r=aj("""const {R}=OKU,w=ms=>new Promise(r=>setTimeout(r,ms));OKU.chapter(1);await document.fonts.ready;await w(200);const o=[],vis=[];const n=R.pages;for(let i=0;i<n;i++){o.push(R.off);const q=OKU.rectAt(R.off),b=document.getElementById('view').getBoundingClientRect();vis.push(q&&q.left>=b.left-2&&q.left<b.right);if(i<n-1)OKU.turn(1);await w(260)}
      const L=[...document.querySelectorAll('#flow p')].at(-1).getBoundingClientRect(),b=document.getElementById('view').getBoundingClientRect();OKU.turn(1);await w(260);const c=R.c;OKU.turn(-1);await w(100);return {n,o,vis:vis.every(Boolean),son:L.right<=b.right+3&&L.left>=b.left-3,c,geri:[R.c,R.pg]}""")
    ok('WebKit: her sayfa sırayla ve görünür',isinstance(r,dict) and r['vis'] and r['son'] and r['c']==2 and r['geri']==[1,r['n']-1] and r['o']==sorted(set(r['o'])),r)
    js("OKU.jump({c:2,o:3443})"); time.sleep(.4); shot('2')
    aj("await OKU.D.saveMark({b:OKU.R.b.id,c:2,s:3443,e:3480,t:'deneme notu',k:'g',n:'merhaba',ct:'II: ÇAN',sp:9})"); time.sleep(.3)
    ok('özgün PDF doğru sayfada',aj("document.querySelectorAll('#modes button')[2].click();await new Promise(r=>setTimeout(r,1500));const q=document.querySelector('#pages [data-p=\"9\"]').getBoundingClientRect();return q.top<innerHeight/2&&q.bottom>80&&document.querySelectorAll('#pages canvas').length>0")==True); shot('3')
    js("document.querySelectorAll('#modes button')[0].click()"); time.sleep(.3); js("document.getElementById('bBack').click()"); time.sleep(.4); shot('4')
    root=DATA+'/com.tiger.okuyucu/kitaplik'; ok('diskte duruyor',all(len(os.listdir(f'{root}/{d}'))==1 for d in('meta','body','file','marks')),{d:os.listdir(f'{root}/{d}') for d in os.listdir(root)})
    ok('PDF birebir aynı',open(pdf,'rb').read()==open(f'{root}/file/'+os.listdir(root+'/file')[0],'rb').read())
    ok('izinsiz dosya okunamaz',str(aj("return await OKU.D.invoke('read_book',{path:'/etc/passwd'})")).startswith('HATA'))
    ok('klasörden çıkılamaz',str(aj("return await OKU.D.invoke('db_get',{store:'meta',key:'../../x'})")).startswith('HATA'))
    w=js("const i=document.querySelector('#now .bar i');return [i.getBoundingClientRect().width/i.parentElement.getBoundingClientRect().width,OKU.R.b]"); ok('ilerleme çubuğu doğru (CSP satır içi stili engellemiyor)',abs(w[0]-.3)<.02,w[0])
    aj("OKU.add([new File([''],'bos.txt')]);await new Promise(r=>setTimeout(r,500))"); ok('boş dosya kibarca reddedildi','bulunamadı' in js("return document.getElementById('toast').textContent") or 'metin' in js("return document.getElementById('toast').textContent"),js("return document.getElementById('toast').textContent"))
    ok('güncelken önermiyor',js("return document.getElementById('bUp').hidden")); SURUM['surum']='9.0.1'; js("document.getElementById('bCheck').click()"); time.sleep(2); u=js("return [document.getElementById('bUp').hidden,document.getElementById('bUp').textContent,document.getElementById('uState').textContent]"); ok('yeni sürüm indi, düğme çıktı',u[0] is False and '9.0.1' in u[1] and 'hazır' in u[2],u); shot('guncel')
    r=aj("try{await OKU.D.invoke('update_apply');return 'kuruldu'}catch(e){return String(e)}"); ok('kurulum adımına geliyor','Windows' in r,r)
    # telefon düzeni, WebKit'te (iPhone Safari'nin motoru)
    call('POST',S+'/window/rect',{'width':430,'height':860}); time.sleep(.8); shot('5'); ok('dar pencerede telefon düzeni',not js("return document.body.classList.contains('desk')"),js("return innerWidth"))
    js("OKU.openBook([...OKU.D.S.books.keys()][0])"); time.sleep(1); shot('6')
    r=aj("const {R}=OKU,w=ms=>new Promise(r=>setTimeout(r,ms)),b=document.getElementById('view').getBoundingClientRect();let iyi=true,n=R.pages;OKU.jump({c:2,o:0});await w(200);for(let i=0;i<R.pages;i++){const q=OKU.rectAt(R.off);iyi&&=q.left>=b.left-2&&q.left<b.right;if(i<R.pages-1)OKU.turn(1);await w(240)}return [iyi,R.pages,innerWidth>=document.documentElement.scrollWidth]"); ok('telefon düzeninde sayfalar',isinstance(r,list) and r[0] and r[2],r)
    js("OKU.jump({c:2,o:3443});document.getElementById('bBack').click()"); time.sleep(.3)
    # yeni özellikler WebKit'te: Kim bu, cetvel, düzeltme diske yazılıyor ve geri alınıyor
    js("OKU.openBook([...OKU.D.S.books.keys()][0])"); time.sleep(1.2); js("OKU.jump({c:2,o:3443})"); time.sleep(.4)
    r=aj("OKU.who('sancak');const t=document.getElementById('dNote').innerText;document.getElementById('dNote').close();OKU.V.rule=1;OKU.ruler();await new Promise(r=>setTimeout(r,300));const e=document.getElementById('rule'),h=e.getBoundingClientRect().height,n=OKU.rl.n.length;OKU.V.rule=0;OKU.ruler();return [t,e.hidden,h,n]"); ok('Kim bu ve cetvel WebKit’te',isinstance(r,list) and 'Buraya kadar' in r[0] and r[1] and r[2]>20 and r[3]>8,r)
    r=aj("const w=ms=>new Promise(r=>setTimeout(r,ms)),as=OKU.R.d.chapters[2].h,i=document.getElementById('flow').textContent.indexOf('üç kez',3000);OKU.openFix({s:i,e:i+6});const f=document.getElementById('fNew');f.value=f.value.replace('üç kez','DÖRT kez');document.querySelector('#fixForm .btn').click();await w(600);const id=OKU.R.b.id,k=(await OKU.D.body(id)).chapters[2].h.includes('DÖRT kez');await OKU.undoFix([...OKU.D.S.marks.values()].find(m=>m.k==='ed').id);await w(500);return [k,(await OKU.D.body(id)).chapters[2].h===as,OKU.R.d.chapters[2].h===as]"); ok('düzeltme diske yazıldı, geri alınınca aslına döndü',r==[True,True,True],r)
    js("OKU.jump({c:2,o:3443});document.getElementById('bBack').click()"); time.sleep(.4)
    call('DELETE',S); time.sleep(1); start([])
    ok('yeniden açılınca kitap, yer ve not duruyor',js("const b=[...OKU.D.S.books.values()][0];return b&&b.pos.c===2&&b.pos.o===3443&&OKU.D.S.marks.size===1"),js("return [...OKU.D.S.books.values()].map(b=>[b.title,b.pos])"))
    ok('silince diskten de gidiyor',aj("await OKU.D.removeBook([...OKU.D.S.books.keys()][0]);return 1")==1 and not any(os.listdir(f'{root}/{d}') for d in('meta','body','file','marks')))
    call('DELETE',S)
finally: drv.kill()
print('BAŞARISIZ' if fail else 'HEPSİ GEÇTİ'); sys.exit(fail)
