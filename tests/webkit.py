import functools, http.server, os, random, subprocess, sys, threading, time
from playwright.sync_api import sync_playwright
KOK = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); fail = 0; SATIR = []
def ok(t, c, x=''):
    global fail; fail += not c; SATIR.append(f"{'✓' if c else '✗'} {t} {x}"); print(SATIR[-1], flush=True)
def coktu(t, e, tb):
    import traceback; traceback.print_exception(t, e, tb); ok('test yarıda kaldı', False, [traceback.extract_tb(tb)[0].lineno, str(e)[:500]]); bitir()
sys.excepthook = coktu
def bitir():
    if os.environ.get('GITHUB_ACTIONS'):
        for k, on in (('error', '✗'), ('notice', '✓')):
            L = [s[:900] for s in SATIR if s.startswith(on)]
            for i in range(0, len(L), 12): print(f"::{k} title=WebKit::" + '%0A'.join(s.replace('%', '%25').replace('\n', ' ') for s in L[i:i + 12]))
    print('BAŞARISIZ' if fail else 'HEPSİ GEÇTİ'); sys.exit(bool(fail))
def sun(d):
    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(s, *a): pass
    s = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=d)); threading.Thread(target=s.serve_forever, daemon=True).start(); return f'http://127.0.0.1:{s.server_port}/'
INIT = "Object.defineProperty(navigator,'webdriver',{get:()=>true});window.addEventListener('unhandledrejection',e=>console.error('REJ '+(e.reason&&((e.reason.message||'')+' '+(e.reason.stack||''))||e.reason)))"
def telefon(p, url, **k):
    b = getattr(p, os.environ.get('MOTOR', 'webkit')).launch(); d = {**p.devices['iPhone 14 Pro Max'], 'viewport': {'width': 430, 'height': 932}, 'locale': 'tr-TR', **k}; d.pop('default_browser_type', None)
    cx = b.new_context(**d); cx.add_init_script(INIT); g = cx.new_page(); g.hata = []; g.ev = url
    g.on('pageerror', lambda e: g.hata.append('PE ' + str(e)[:250] + ' ' + str(getattr(e, 'stack', ''))[:300])); g.on('console', lambda m: g.hata.append(m.text[:500]) if m.text.startswith('REJ') else None); g.on('dialog', lambda x: x.dismiss()); g.goto(url); return b, cx, g
TASMA = """(()=>{const w=document.scrollingElement;if(w.scrollWidth<=document.documentElement.clientWidth+1)return 0;const L=[...document.querySelectorAll('body *')].map(e=>[e,e.getBoundingClientRect()]).filter(([e,r])=>r.width&&r.right>document.documentElement.clientWidth+1).sort((a,b)=>b[1].right-a[1].right).slice(0,60);
 const son=L.filter(([e])=>{for(let q=e.parentElement;q&&q!==document.body;q=q.parentElement){const o=getComputedStyle(q);if(/hidden|auto|scroll|clip/.test(o.overflowX))return false}return true});return w.scrollWidth+' '+son.slice(0,4).map(([e,r])=>e.tagName+'#'+e.id+'.'+String(e.className.baseVal??e.className)+' '+Math.round(r.left)+'-'+Math.round(r.right)+' '+getComputedStyle(e).position+' '+getComputedStyle(e).transform).join(' ; ')+(()=>{const x=w.scrollLeft;w.scrollLeft=200;const y=w.scrollLeft;w.scrollLeft=x;return ' | kayıyor: '+y})()})()"""
SEC = """s=>{const S='button,a,[role=button],[data-a],[data-id],[data-k],[data-c],[data-tab],[data-lib],.row,.card,input,textarea,select';const nm=e=>e.tagName+'#'+e.id+' '+(e.getAttribute('aria-label')||e.textContent||'').trim().slice(0,24);
 const L=[...document.querySelectorAll(S)].filter(e=>{if(e.disabled||e.type==='file'||/^https?:/.test(e.getAttribute('href')||'')||/^(install|bkdl|copy|gcon)$/.test(e.dataset.a||''))return false;const r=e.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;if(r.width<2||r.height<2||x<0||y<0||x>innerWidth||y>innerHeight)return false;const t=document.elementFromPoint(x,y);return t&&(t===e||e.contains(t))});
 if(!L.length)return'yok';let W={};try{W=JSON.parse(sessionStorage.__w||'{}')}catch(e){}L.sort((a,b)=>(W[nm(a)]||0)-(W[nm(b)]||0));const e=L[Math.floor(s[0]**3*L.length)],n=nm(e);W[n]=(W[n]||0)+1;sessionStorage.__w=JSON.stringify(W);
 if(e.tagName==='INPUT'&&e.type==='range'){e.value=+e.min+(e.max-e.min)*s[1];e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))}
 else if(/INPUT|TEXTAREA/.test(e.tagName)&&!/checkbox|radio|button|color/.test(e.type)){e.focus();e.value=['sep','','<b>x</b>','42','İı'][Math.floor(s[1]*5)];e.dispatchEvent(new Event('input',{bubbles:true}))}else e.click();return n}"""
def tara(g, tohum, n):
    """Rastgele dokunur: yakalanmamış hata, 'undefined' yazısı ve yana taşan ekran arar."""
    random.seed(tohum); H = []; kotu = []; tas = {}
    for i in range(n):
        try:
            if i and i % 90 == 0: g.goto(g.ev); g.wait_for_timeout(900)
            if random.random() < .1: g.touchscreen.tap(random.randint(20, 410), random.randint(90, 840)); H.append('dokun')
            else: H.append(g.evaluate(SEC, [random.random() for _ in range(2)]))
            if H[-1] == 'yok': g.touchscreen.tap(215, 440)
            g.wait_for_timeout(random.choice([5, 25, 90]))
            if i % 6 == 0:
                t = g.evaluate("(document.body.innerText.match(/.{0,50}(\\bundefined\\b|\\[object|\\bNaN\\b).{0,40}/)||[''])[0]"); kotu += ['METİN ' + t] if t else []; o = g.evaluate(TASMA)
                if o: g.wait_for_timeout(600); o2 = g.evaluate(TASMA); tas[H[-1]] = [o, 'geçici' if not o2 else 'KALICI']
        except Exception as e:
            if 'destroy' in str(e) or 'navigat' in str(e): g.wait_for_timeout(900)
            else: kotu.append(str(e)[:200])
        kotu += g.hata; g.hata.clear()
        if kotu: break
    ok(f'rastgele dokunma {tohum}', not kotu, [len(H), len(set(H)), kotu[:2], H[-6:] if kotu else '']); ok(f'yana taşma yok {tohum}', not tas, list(tas.items())[:4])
P = """n=>Array.from({length:n},(_,i)=>'Bu '+i+'. paragraf Septimus hakkında uzun bir cümle ve sayfayı doldurmak için burada duruyor, anlam aramaya gerek yok.').join('\\n\\n')"""
# her sayfada yazı var, sayfalar sırayla ilerliyor, bölümün son harfi son sayfada
SAYFA = """()=>{const R=OKU.R,v=document.getElementById('view'),x0=v.getBoundingClientRect().left,L=[];const r0=v.scrollLeft;let k=-1;for(let p=0;p<R.pages;p++){v.scrollLeft=p*R.adv;if(Math.abs(v.scrollLeft-p*R.adv)>1){L.push(['kaymıyor',p,v.scrollLeft,p*R.adv]);break}const o=OKU.firstOn(p),r=OKU.rectAt(o);if(o<=k)L.push(['boş',p]);k=o;if(r&&(r.left<x0-2||r.left>x0+v.clientWidth))L.push(['dışarıda',p,Math.round(r.left-x0)])}
 const s=OKU.rectAt(R.len-1);if(s&&(s.left<x0-2||s.left>x0+v.clientWidth+2))L.push(['son harf yok',Math.round(s.left-x0)]);v.scrollLeft=r0;return [R.pages,L.slice(0,5)]}"""
with sync_playwright() as p:
    b, cx, g = telefon(p, sun(KOK)); E = g.evaluate; w = g.wait_for_timeout; g.wait_for_function('window.OKU')
    def sayfa(t): r = E(SAYFA); ok(t, r[0] > 1 and not r[1], r)
    boy = lambda v: (E(f"(()=>{{const e=document.getElementById('rSize');e.value={v};e.oninput({{target:e}})}})()"), w(250))
    E(f"async()=>{{const P={P};await OKU.add([new File(['Bölüm 1\\n\\n'+P(150)+'\\n\\nBölüm 2\\n\\n'+P(30)],'uzun.txt')])}}"); g.wait_for_selector('#read:not([hidden])'); w(500); on = E('OKU.V.size'); sayfa('metin sayfaları')
    for v in (34, 14, on): boy(v); sayfa(f'yazı boyu {v}')
    g.set_viewport_size({'width': 932, 'height': 430}); w(400); sayfa('yatay'); g.set_viewport_size({'width': 430, 'height': 932}); w(400); sayfa('yeniden dik')
    E("async()=>{await OKU.D.saveMark({b:OKU.R.b.id,c:0,s:30,e:90,t:'x',k:'y',n:'not'});OKU.jump({c:0,o:4000})}"); w(300); o = E('OKU.here()'); i = E('OKU.R.b.id'); E("document.getElementById('bBack').click()"); w(300)
    g.reload(); g.wait_for_function('window.OKU'); w(400); E('id=>OKU.openBook(id)', i); w(600); o2 = E('OKU.here()'); ok('yer ve not duruyor', o2['c'] == o['c'] and abs(o2['o'] - o['o']) < 5 and E('OKU.D.S.marks.size') == 1, [o, o2])
    E("document.querySelectorAll('#modes button')[1].click()"); w(300); ok('kaydırma modunda yer korunuyor', abs(E('OKU.here().o') - o['o']) < 900, E('OKU.here()')); E("document.querySelectorAll('#modes button')[0].click()"); w(300)
    for f in ('deneme.epub', 'deneme.pdf', 'buyuk.pdf'):
        E("document.getElementById('bBack').click()"); w(200); t = time.time(); n = E('OKU.D.S.books.size'); g.set_input_files('input[type=file]', os.path.join(KOK, 'tests', f))
        try: g.wait_for_function("n=>OKU.D.S.books.size>n&&OKU.R.b&&!document.getElementById('read').hidden", arg=n, timeout=90000); w(500); ok(f, E("document.getElementById('flow').textContent.trim().length") > 0 or E('OKU.R.orig()'), f'{time.time() - t:.1f} sn')
        except Exception as e: ok(f, False, [str(e)[:200], g.inner_text('#toast')])
    if E("OKU.R.b&&OKU.R.b.kind==='pdf'"):
        E("document.querySelectorAll('#modes button')[2].click()"); w(2500); ok('özgün PDF çiziliyor', E("(()=>{const c=[...document.querySelectorAll('canvas')].filter(c=>c.width>50);if(!c.length)return 0;const d=c[0].getContext('2d').getImageData(0,0,c[0].width,c[0].height).data;let n=0;for(let i=0;i<d.length;i+=40)if(d[i]<120)n++;return n})()") > 20); E("document.querySelectorAll('#modes button')[0].click()"); w(300)
    ok('hata yok', not g.hata, g.hata[:3]); g.hata.clear()
    for s in range(1, 1 + int(os.environ.get("TUR", 3))): tara(g, s, 350)
    b.close()
bitir()
