from playwright.sync_api import sync_playwright
import os
C='/usr/bin/google-chrome'
import sys
U='http://127.0.0.1:8123/index.html'
HATA=[]
def run(b,name,vw,vh,mob):
    cx=b.new_context(viewport={'width':vw,'height':vh},device_scale_factor=2 if mob else 1,has_touch=mob,is_mobile=mob,locale='tr-TR',service_workers='allow')
    g=cx.new_page(); g.on('pageerror',lambda e:(print(name,'ERR',e),HATA.append(e))); g.on('console',lambda m:m.type in('error','warning') and print(name,'LOG',m.text[:200]))
    g.goto(U); g.wait_for_function('window.OKU'); g.wait_for_timeout(400); sh=lambda n:g.screenshot(path=f'/tmp/s/{name}-{n}.png')
    back=lambda:(g.evaluate("document.getElementById('bBack').click()"),g.wait_for_timeout(200))
    sh('1bos'); g.set_input_files('#file','tests/deneme.pdf'); g.wait_for_selector('#read:not([hidden])'); g.wait_for_timeout(500)
    print(name,g.evaluate("""async()=>{const {R}=OKU;OKU.chapter(1);const offs=[];const n=R.pages;for(let i=0;i<n;i++){offs.push(R.off);if(i<n-1)OKU.turn(1);await new Promise(r=>setTimeout(r,230))}
      OKU.turn(1);await new Promise(r=>setTimeout(r,230));const c2=R.c;OKU.turn(-1);return {n,offs,c2,geri:[R.c,R.pg]}}"""))
    g.evaluate("(()=>{const p=OKU.R.d.pages[8];OKU.jump({c:p[0],o:p[1]})})()"); g.wait_for_timeout(300); sh('2oku'); print(name,'yer',g.evaluate("OKU.here()"))
    tap=(lambda x,y:g.touchscreen.tap(x,y)) if mob else (lambda x,y:g.mouse.click(x,y))
    def menu(): # ortaya dokun; yavaş makinede önceki pencere kapanmamış olabilir, açılana dek dene
        for _ in range(8):
            if g.evaluate("document.getElementById('read').classList.contains('ui')"): g.wait_for_timeout(260); return
            g.evaluate("getSelection().removeAllRanges()"); tap(vw/2,vh/2); g.wait_for_timeout(350)
        raise AssertionError('menü açılmadı')
    v=g.evaluate("(()=>{const b=document.getElementById('box').getBoundingClientRect();return [...document.querySelectorAll('#flow a[data-n]')].map(a=>a.getBoundingClientRect()).map(r=>[r.left+r.width/2,r.top+r.height/2]).filter(p=>p[0]>b.left&&p[0]<b.right)})()")
    if v: tap(*v[0]); g.wait_for_timeout(250); print(name,'not:',g.inner_text('#dNote')[:60]); sh('3not'); g.evaluate("document.getElementById('dNote').close()")
    g.evaluate("""()=>{const t=OKU.R.nodes.find(n=>n[0]>=OKU.R.off&&n[1].length>30)[1];const r=document.createRange();r.setStart(t,0);r.setEnd(t,40);getSelection().removeAllRanges();getSelection().addRange(r)}"""); g.wait_for_timeout(350); g.click('#sel button[data-a=n]'); g.fill('#mNote','Burayı hatırla'); g.click('#markForm .btn:not(.o)'); g.wait_for_timeout(200)
    if mob: # parmakla sayfa: kısa çekiş geri döner, uzun çekiş çevirir, bölüm sınırı geçilir
        cd=cx.new_cdp_session(g)
        def swipe(x0,x1,n=8,ms=14):
            cd.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x0,'y':400}]})
            for i in range(1,n+1): cd.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x0+(x1-x0)*i/n,'y':401}]}); g.wait_for_timeout(ms)
            orta=g.evaluate("document.getElementById('view').scrollLeft-OKU.R.pg*OKU.R.adv"); cd.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]}); g.wait_for_timeout(420); return orta
        st=lambda:g.evaluate("[OKU.R.c,OKU.R.pg,Math.abs(document.getElementById('view').scrollLeft-OKU.R.pg*OKU.R.adv)<1]")
        g.evaluate("OKU.chapter(2)"); a0=st(); k=swipe(300,262,6,90); a1=st(); swipe(340,90); a2=st(); swipe(90,340); a3=st(); swipe(90,340); a4=st()
        print(name,'parmak',a0,round(k),a1,a2,a3,a4); assert a1==a0==[2,0,True] and k>20 and a2==[2,1,True] and a3==[2,0,True] and a4[0]==1 and a4[2],'parmakla çevirme'
        g.evaluate("(()=>{const p=OKU.R.d.pages[8];OKU.jump({c:p[0],o:p[1]})})()"); g.wait_for_timeout(200)
    if mob: menu(); sh('4menu'); g.click('#bToc'); g.wait_for_timeout(200)
    for i in (1,2,0):
        g.click(f'#dToc [data-tab="{i}"]'); g.wait_for_timeout(150)
        if i==2: g.fill('#fq','üç kez'); g.wait_for_timeout(450)
        sh(f'5panel{i}')
    g.click('#dToc .li >> nth=3'); g.wait_for_timeout(300); print(name,'bölüm',g.evaluate("OKU.here()"))
    if mob: menu()
    g.click('#bLook2'); g.wait_for_timeout(200); sh('6gorunum'); g.evaluate("document.querySelectorAll('#themes button')[4].click()"); g.wait_for_timeout(150); g.evaluate("document.getElementById('dLook').close()")
    if not mob:
        g.keyboard.press('F11'); g.wait_for_timeout(500); sh('7tam'); print(name,'odak',g.evaluate("[document.getElementById('read').className,OKU.here()]")); g.keyboard.press('Escape'); g.wait_for_timeout(500); print(name,'esc',g.evaluate("[document.getElementById('read').className,OKU.here()]"))
        x=g.evaluate("OKU.R.pg"); g.keyboard.press('ArrowRight'); g.wait_for_timeout(250); g.click('#eR'); g.wait_for_timeout(250); g.mouse.wheel(0,100); g.wait_for_timeout(300); print(name,'3 sayfa ileri',x,g.evaluate("OKU.R.pg"),g.evaluate("OKU.R.c"))
        g.evaluate("document.querySelectorAll('#modes button')[2].click()"); g.wait_for_timeout(1200); sh('8ozgun'); g.evaluate("document.querySelectorAll('#modes button')[0].click()"); g.wait_for_timeout(300)
    back()
    for f in ('deneme.epub','deneme.txt'): g.set_input_files('#file','tests/'+f); g.wait_for_selector('#read:not([hidden])'); g.wait_for_timeout(300); back()
    g.click('[data-more] >> nth=2'); g.fill('#kS','Denizcilik'); g.click('#bookForm .btn:not(.o)'); g.wait_for_timeout(200); sh('9raf')
    if not mob: g.click('#bView'); g.wait_for_timeout(150); sh('10liste')
    g.click('#nav [data-s=note]'); g.wait_for_timeout(200); sh('11notlar'); g.click('#nav [data-s=all]'); g.click('#bSet2' if not mob else '#bSet1'); g.wait_for_timeout(250); sh('12ayar'); print(name,'taşma',g.evaluate("document.documentElement.scrollWidth-innerWidth"))
    # yedek al, sil, geri yükle
    g.click('#bkMake'); g.wait_for_selector('#bkSave:not([hidden])'); 
    with g.expect_download() as d: g.click('#bkSave')
    d.value.save_as('/tmp/s/yedek.zip'); g.evaluate("(async()=>{for(const id of [...OKU.D.S.books.keys()])await OKU.D.removeBook(id)})()"); g.wait_for_timeout(300); a=g.evaluate("[OKU.D.S.books.size,OKU.D.S.marks.size]")
    g.set_input_files('#bkFile','/tmp/s/yedek.zip'); g.wait_for_timeout(900); print(name,'yedek',a,g.evaluate("[OKU.D.S.books.size,OKU.D.S.marks.size,[...OKU.D.S.books.values()].map(b=>[b.title,b.pos?.p,b.shelf])]")); cx.close()
import os; os.makedirs('/tmp/s',exist_ok=True)
with sync_playwright() as p:
    b=p.chromium.launch(**({'executable_path':C} if os.path.exists(C) else {}))
    for a in (('tel',430,860,True),('pc',1240,790,False)):
        if len(sys.argv)<2 or sys.argv[1]==a[0]: run(b,*a)
    b.close()
sys.exit(len(HATA))
