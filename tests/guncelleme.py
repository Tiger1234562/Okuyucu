# iPhone (PWA) güncellemesi: yeni sürüm yayınlanınca kitaplıkta kendiliğinden yenilenir, kitap açıkken kapanmasını bekler
from playwright.sync_api import sync_playwright
import os,shutil,subprocess,threading,http.server,functools,sys
KOK=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'); Y='/tmp/oku-yayin'; C='/usr/bin/google-chrome'; fail=0; ISTEK=[]
def ok(t,c,x=''):
    global fail; fail+=not c; print('✓' if c else '✗',t,x)
shutil.rmtree(Y,ignore_errors=True); shutil.copytree(KOK,Y,ignore=shutil.ignore_patterns('desktop','.git','node_modules'))
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s,*a): pass
    def do_GET(s): ISTEK.append(s.path.split('?')[0].lstrip('/')); super().do_GET()
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Q,directory=Y)); threading.Thread(target=srv.serve_forever,daemon=True).start(); U=f'http://127.0.0.1:{srv.server_port}/'
def yayinla(n):
    p=Y+'/index.html'; s=open(p,encoding='utf8').read(); open(p,'w',encoding='utf8').write(s.split('<!--v')[0]+f'<!--v{n}--><meta name="deneme" content="{n}">'); subprocess.run(['node','build.mjs'],cwd=Y,check=True,capture_output=True)
with sync_playwright() as p:
    b=p.chromium.launch(**({'executable_path':C} if os.path.exists(C) else {})); cx=b.new_context(viewport={'width':430,'height':860},has_touch=True,is_mobile=True); g=cx.new_page(); g.on('pageerror',lambda e:ok('hata yok',False,e))
    say=[]; g.on('load',lambda *_:say.append(1)); v=lambda:g.evaluate("document.querySelector('meta[name=deneme]')?.content"); yoklat=lambda:g.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
    def bekle(n,s=8):
        for _ in range(s*4):
            try:
                if v()==n and g.evaluate("!!window.OKU"): return True
            except Exception: pass
            g.wait_for_timeout(250)
        return False
    g.goto(U); g.wait_for_function("window.OKU&&navigator.serviceWorker.controller"); g.wait_for_timeout(1200); ok('ilk kurulumda gereksiz yenileme yok',len(say)==1)
    ISTEK.clear(); yayinla('2'); yoklat(); ok('kitaplıkta kendiliğinden güncellendi',bekle('2')); ok('haber verdi','güncellendi' in g.inner_text('#toast')); inen={x for x in ISTEK if x!='sw.js'}; ok('yalnız değişen dosya indi',inen<={'','index.html'},inen)
    g.set_input_files('#file','tests/deneme.pdf'); g.wait_for_selector('#read:not([hidden])'); g.wait_for_timeout(500); g.evaluate("OKU.jump({c:2,o:4000})"); g.wait_for_timeout(400); y=g.evaluate("OKU.here()"); n=len(say)
    yayinla('3'); yoklat(); g.wait_for_timeout(4000); ok('okurken bölmüyor',len(say)==n and g.evaluate("!document.getElementById('read').hidden"))
    g.evaluate("document.getElementById('bBack').click()"); ok('kitap kapanınca güncellendi',bekle('3')); g.wait_for_timeout(2500); ok('döngüye girmiyor',len(say)==n+1,len(say)-n)
    g.locator('[data-open]').first.click(); g.wait_for_timeout(600); ok('kitap ve yer duruyor',g.evaluate("OKU.here()")==y); g.evaluate("document.getElementById('bBack').click()"); g.wait_for_timeout(300)
    g.click('#bSet1'); g.click('#bCheck'); g.wait_for_timeout(900); ok('elle denetleme',g.inner_text('#uState')=='Güncel.',g.inner_text('#uState')); 
    # sunucu bir an yeni sw.js ile eski dosyayı verirse: karışık sürüm kurulmaz, dosya düzelince güncellenir
    g.evaluate("document.getElementById('dSet').close()"); p1=Y+'/index.html'; eski=open(p1,encoding='utf8').read(); yayinla('4'); yeni=open(p1,encoding='utf8').read(); open(p1,'w',encoding='utf8').write(eski); yoklat(); g.wait_for_timeout(2500); ok('yarım sürüm kurulmuyor',v()=='3',v())
    open(p1,'w',encoding='utf8').write(yeni); yoklat(); ok('dosya düzelince güncelleniyor',bekle('4')); b.close()
print('BAŞARISIZ' if fail else 'HEPSİ GEÇTİ'); sys.exit(fail)
