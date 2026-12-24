"""Nerede kalmıştım, karakter defteri, seriler. Yerelde: python3 -m http.server 8123 sonra python3 tests/defter.py"""
from playwright.sync_api import sync_playwright
import io, json, os, sys, zipfile
C = '/usr/bin/google-chrome'; U = 'http://127.0.0.1:8123/index.html'; fail = 0
def ok(t, c, x=''):
    global fail; fail += not c; print('✓' if c else '✗', t, x if not c or x != '' else '')
DOLGU = ' '.join(f'Rüzgâr {i}. kez esti ve gemi ağır ağır döndü.' for i in range(40))
B1 = [['Karanlık Liman', ['Miran geriye baktı. Yanında Selvi duruyordu ve Miran’ın miğferini tutuyordu.', DOLGU, 'Gece boyunca Birinci Kol nöbet tuttu. O sabah Selvi’nin eli titriyordu, Miran ise susuyordu.']],
      ['Kırık Köprü', ['Selvi sustu. Gemide herkes Birinci Kol adını bilirdi; Miran bunu sevmezdi. Kapı açıldı. Kapı kapandı. Kapı yine açıldı.', DOLGU, 'O gece Miran ve Selvi köprüye çıktı. Uzakta Orhun Kalesi yanıyordu. Yalnız Birinci Kol geri döndü.', DOLGU]],
      ['Son Gece', ['SÜRPRİZ: Zeynel aslında haindi. Sonra Zeynel kaçtı ve Zeynel’i kimse görmedi.', DOLGU]]]
KUR = """async([id,title,chs,extra])=>{const chapters=chs.map(([t,ps])=>{const h='<h2>'+t+'</h2>'+ps.map(p=>'<p>'+p+'</p>').join('');const e=document.createElement('div');e.innerHTML=h;return{t,h,n:e.textContent.length}});
  await OKU.D.addBook(id,{title,author:'Deneme Yazar',kind:'epub',chapters,toc:chapters.map((c,i)=>({t:c.t,c:i,d:0})),notes:{},imgs:{},...extra})}"""
def epub(baslik, meta):
    b = io.BytesIO(); z = zipfile.ZipFile(b, 'w'); z.writestr('mimetype', 'application/epub+zip'); z.writestr('META-INF/container.xml', '<container xmlns="urn:oasis:names:tc:opendocument:xmlns:container" version="1.0"><rootfiles><rootfile full-path="c.opf" media-type="application/oebps-package+xml"/></rootfiles></container>')
    z.writestr('c.opf', f'<package xmlns="http://www.idpf.org/2007/opf" version="3.0"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>{baslik}</dc:title>{meta}</metadata><manifest><item id="a" href="a.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="a"/></spine></package>')
    z.writestr('a.xhtml', f'<html xmlns="http://www.w3.org/1999/xhtml"><body><h1>{baslik}</h1><p>{DOLGU}</p></body></html>'); z.close(); return {'name': baslik + '.epub', 'mimeType': 'application/epub+zip', 'buffer': b.getvalue()}
def run(b, ad, vw, vh, mob):
    cx = b.new_context(viewport={'width': vw, 'height': vh}, device_scale_factor=2 if mob else 1, has_touch=mob, is_mobile=mob, locale='tr-TR'); g = cx.new_page(); g.on('pageerror', lambda e: ok(ad + ' hata yok', False, str(e)[:300]))
    g.goto(U); g.wait_for_function('window.OKU'); g.wait_for_timeout(300); E = g.evaluate; w = g.wait_for_timeout; sh = lambda n: g.screenshot(path=f'/tmp/s/d-{ad}-{n}.png') if os.path.isdir('/tmp/s') else None
    dar = lambda: E("document.documentElement.scrollWidth<=innerWidth&&[...document.querySelectorAll('dialog[open]')].every(d=>d.scrollWidth<=d.clientWidth+1)")
    # --- seriler: künye, ad, elle
    g.set_input_files('#file', [epub('Kan Avı', '<meta name="calibre:series" content="Gece Kolu"/><meta name="calibre:series_index" content="2.0"/>'), epub('Boşluk İzi', '<meta property="belongs-to-collection" id="k1">Gece Kolu</meta><meta refines="#k1" property="collection-type">series</meta><meta refines="#k1" property="group-position">3</meta>')]); g.wait_for_function("OKU.D.S.books.size===2&&!document.getElementById('dBusy').open")
    E(KUR, ['kitap1', 'Ruh Avcısı', B1, {}]); E(KUR, ['tekbasina', 'Fahrenheit 451', B1[:1], {}]); E(KUR, ['kum1', 'Kum', B1[:1], {}]); E(KUR, ['kum2', 'Kum 2', B1[:1], {}]); w(200)
    ok(ad + ' iki seri yığını, tek kitaplar ayrı', E("[...document.querySelectorAll('#grid .yig h3')].map(x=>x.firstChild.data).sort()") == ['Gece Kolu', 'Kum'] and E("document.querySelectorAll('#grid .bk:not(.yig)').length") == 2, E("[...document.querySelectorAll('#grid .bk h3')].map(x=>x.firstChild.data)"))
    g.click('[data-more=kitap1]'); g.fill('#kR', 'gece kolu'); g.fill('#kN', '1'); sh('1bilgi'); ok(ad + ' bilgi penceresi sığıyor', dar()); g.click('#bookForm .btn:not(.o)'); w(250); sh('2raf'); ok(ad + ' elle seri verildi', '3 kitap' in g.inner_text('.yig:has([data-grp="gece kolu"])'), g.inner_text('#grid').replace('\n', ' ')); ok(ad + ' kitaplık taşmıyor', dar())
    g.click('[data-grp="gece kolu"]'); w(200); sh('3seri'); ok(ad + ' seri sırayla', E("[...document.querySelectorAll('#grid h3')].map(x=>x.firstChild.data)") == ['Ruh Avcısı', 'Kan Avı', 'Boşluk İzi'] and 'Sırada: Ruh Avcısı' in g.inner_text('#grp') and 'Gece Kolu' in g.inner_text('#grp'), g.inner_text('#grp'))
    g.click('#grp .btn'); w(150); ok(ad + ' geri', E("document.getElementById('grp').hidden&&document.querySelectorAll('.yig').length") == 2)
    E("document.getElementById('dBook').close()"); g.evaluate("(async()=>{document.querySelector('[data-more=tekbasina]')?.click()})()"); w(100); ok(ad + ' “451” seri sanılmadı', g.input_value('#kR') == ''); E("document.getElementById('dBook').close()")
    # --- defter
    E("OKU.openBook('kitap1')"); g.wait_for_selector('#read:not([hidden])'); w(500); ok(ad + ' ilk açılışta hatırlatma yok', not E("document.getElementById('dRecap').open")); E("OKU.jump({c:1,o:OKU.D.S.books&&OKU.R.d.chapters[1].h.replace(/<[^>]+>/g,'').indexOf('Yalnız Birinci')})"); w(400)
    l = E("OKU.people()"); n = [x['ad'] for x in l]; ok(ad + ' isimler doğru, sürpriz yok', set(['Miran', 'Selvi', 'Birinci Kol']) <= set(n) and not {'Zeynel', 'Kapı', 'Gemide', 'Rüzgâr', 'Birinci', 'Kol'} & set(n), n)
    ok(ad + ' sayım “Kim bu?” ile aynı', [x['n'] for x in l if x['ad'] == 'Selvi'] == [4], l[:3])
    E("OKU.openToc(4)"); w(300); sh('4kisiler'); ok(ad + ' sekmeler sığıyor', E("(()=>{const t=document.querySelector('.tabs');return t.scrollWidth<=t.clientWidth})()") and dar()); g.click('[data-add=Selvi]'); g.fill('#pN', 'Miran’ın köle hizmetkârı.\nOna sadık.'); g.fill('#pAl', 'Selvinaz'); sh('5kisi'); ok(ad + ' kişi penceresi sığıyor', dar()); g.click('#kisiForm .btn:not(.o)'); w(400)
    ok(ad + ' kişi listede, öneriden çıktı', 'köle' in g.inner_text('#tocList') and not E("!!document.querySelector('[data-add=Selvi]')"), g.inner_text('#tocList')[:90])
    if mob: E("document.getElementById('dToc').close()")
    E("OKU.who('Selvi’nin')"); w(250); sh('6kimbu'); t = g.inner_text('#dNote'); ok(ad + ' “Kim bu?” notu gösteriyor', 'köle' in t and 'Notu düzenle' in t and 'Buraya kadar' in t, t[:120]); E("document.getElementById('dNote').close();OKU.who('Miran')"); w(200); ok(ad + ' defterde olmayana ekle düğmesi', 'Deftere ekle' in g.inner_text('#dNote')); E("document.getElementById('dNote').close()")
    # --- nerede kalmıştım
    E("OKU.D.saveMark({b:'kitap1',c:0,s:20,e:60,t:'Yanında Selvi duruyordu',k:'g',n:'dikkat'})"); E("document.getElementById('dToc').close();document.getElementById('bBack').click()"); w(300); p0 = E("OKU.D.posOf(OKU.D.S.books.get('kitap1'))")
    ESKI = "g=>{const b=OKU.D.S.books.get('kitap1');b.pos={...b.pos,at:Date.now()-g*864e5};localStorage.setItem('ok.p.kitap1',JSON.stringify(b.pos))}"
    E(ESKI, 1); E("OKU.openBook('kitap1')"); w(600); ok(ad + ' bir gün sonra rahatsız etmiyor', not E("document.getElementById('dRecap').open")); E("document.getElementById('bBack').click()"); w(200)
    E(ESKI, 9); E("OKU.openBook('kitap1')"); w(900); sh('7hatirlat'); t = g.inner_text('#dRecap'); ok(ad + ' 9 gün sonra hatırlatıyor', '9 gün önce' in t and 'Orhun Kalesi' in t and 'dikkat' in t and 'Bu sıralar' in t and 'köle' in t, t[:200]); ok(ad + ' ileriyi göstermiyor', 'Zeynel' not in t and 'SÜRPRİZ' not in t and 'Yalnız Birinci Kol geri' not in t.split('Bu sıralar')[0]); ok(ad + ' hatırlatma sığıyor', dar() and E("(()=>{const r=document.getElementById('rcGo').getBoundingClientRect();return r.bottom<=innerHeight})()"))
    g.click('#rcB [data-who=Miran]'); w(250); ok(ad + ' isme dokununca “Kim bu?”', 'Miran' in g.inner_text('#dNote')); E("document.getElementById('dNote').close()"); h = E("OKU.here()"); ok(ad + ' okuma yeri değişmedi', (h['c'], h['o']) == (p0['c'], p0['o']), [h, p0]); E("document.getElementById('bBack').click()"); w(250)
    E("OKU.V.recap=0"); E(ESKI, 30); E("OKU.openBook('kitap1')"); w(500); ok(ad + ' kapatılabiliyor', not E("document.getElementById('dRecap').open")); E("document.getElementById('bBack').click()"); E(ESKI, 0); E("OKU.shelf()"); w(200); sh('8raf'); g.click('[data-recap]'); w(700); ok(ad + ' düğmeyle açılıyor', E("document.getElementById('dRecap').open")); g.click('#rcGo'); E("document.getElementById('bBack').click();OKU.V.recap=3"); w(200)
    # --- seride devam: kişi öbür kitapta, bitince sıradaki
    E("OKU.openBook([...OKU.D.S.books.values()].find(b=>b.title==='Kan Avı').id)"); w(500); ok(ad + ' kişi serinin öbür kitabında', E("OKU.cast().map(p=>p.ad)") == ['Selvi']); E("OKU.who('Selvi')"); w(200); t = g.inner_text('#dNote'); ok(ad + ' eski notu gösteriyor', 'köle' in t and 'Ruh Avcısı kitabında' in t and 'geçmiyor' in t, t); E("document.getElementById('dNote').close();document.getElementById('bBack').click()"); w(200)
    E("OKU.openBook('tekbasina')"); w(400); ok(ad + ' başka kitaba karışmıyor', E("OKU.cast().length") == 0); E("document.getElementById('bBack').click()"); w(200)
    E("OKU.openBook('kitap1')"); w(400); E("OKU.jump({c:2,o:OKU.R.d.chapters[2].n-5})"); w(400); E("OKU.turn(1)"); w(300); ok(ad + ' bitince sıradaki kitap', 'Sıradaki: Kan Avı' in g.inner_text('#toast'), g.inner_text('#toast')); g.click('#toast button'); w(600); ok(ad + ' sıradaki açıldı', E("OKU.R.b.title") == 'Kan Avı'); E("document.getElementById('bBack').click()"); w(200)
    g.reload(); g.wait_for_function('window.OKU'); w(400); ok(ad + ' yenileyince duruyor', E("[OKU.D.S.kisi.size,OKU.serOf().get('kitap1').i,[...OKU.D.S.marks.values()].some(m=>m.k==='kisi'||m.k==='seri')]") == [1, 1, False]); cx.close()
def esit(b):
    G = {'g1': {'description': 'Okuyucu eşitleme', 'files': {'okuyucu.json': {'content': '{"v":1}'}}}}; N = [0]
    def gh(r):
        q = r.request; H = {'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*'}
        if q.method == 'OPTIONS': return r.fulfill(status=204, headers=H)
        if '/gists?' in q.url: return r.fulfill(headers=H, json=[{'id': k, **v} for k, v in G.items()])
        if q.method == 'PATCH': N[0] += 1; G['g1']['files'].update(q.post_data_json['files'])
        r.fulfill(headers=H, json={'id': 'g1', **G['g1']})
    D = []
    for _ in range(2):
        cx = b.new_context(locale='tr-TR'); cx.route('https://api.github.com/**', gh); g = cx.new_page(); g.on('pageerror', lambda e: ok('hata yok', False, str(e)[:200])); g.goto(U); g.wait_for_function('window.OKU'); g.evaluate(KUR, ['kitap1', 'Ruh Avcısı', B1, {}]); g.evaluate("OKU.Y.connect('iyi')"); g.wait_for_timeout(300); D.append(g)
    a, c = D; S = lambda g: g.evaluate("OKU.Y.sync()")
    a.evaluate("(async()=>{await OKU.D.setSeri('kitap1','Gece Kolu',1);await OKU.D.saveKisi({b:'kitap1',ad:'Selvi',n:'pc notu',s:'Gece Kolu'})})()"); S(a); S(c); ok('kişi ve seri öbür cihaza geçti', c.evaluate("[[...OKU.D.S.kisi.values()].map(p=>p.n),OKU.serOf().get('kitap1')?.i]") == [['pc notu'], 1])
    n = N[0]; S(a); S(c); S(a); S(c); ok('değişiklik yoksa yazmıyor', N[0] == n, N[0] - n)
    G['g1']['files']['okuyucu.json'] = {'content': json.dumps({'v': 1, 'books': {}, 'pos': {}, 'marks': {}, 'del': {}, 'stats': {}})}; S(a); S(c); ok('eski sürümlü cihaz defteri silemiyor', c.evaluate("OKU.D.S.kisi.size") == 1)
    a.evaluate("(async()=>{const p=[...OKU.D.S.kisi.values()][0];await OKU.D.saveKisi({...p,n:'yeni'})})()"); S(a); S(c); ok('düzeltme geçti', c.evaluate("[...OKU.D.S.kisi.values()][0].n") == 'yeni')
    c.evaluate("OKU.D.delKisi([...OKU.D.S.kisi.keys()][0])"); S(c); S(a); S(c); ok('silinen geri gelmiyor', [x.evaluate("OKU.D.S.kisi.size") for x in D] == [0, 0])
    r = a.evaluate("""async()=>{await OKU.D.saveKisi({b:'kitap1',ad:'Miran',n:'yedek'});const z=await(await OKU.D.backup(()=>{})).arrayBuffer();OKU.D.S.kisi.clear();OKU.D.S.seri={};await OKU.D.restore(z,()=>{});return[[...OKU.D.S.kisi.values()].map(p=>p.n),OKU.serOf().get('kitap1')?.s]}"""); ok('yedekten dönüyor', r == [['yedek'], 'Gece Kolu'], r)
with sync_playwright() as p:
    b = p.chromium.launch(**({'executable_path': C} if os.path.exists(C) else {})); run(b, 'tel', 430, 932, True); run(b, 'pc', 1280, 820, False); esit(b); b.close()
print('BAŞARISIZ' if fail else 'HEPSİ GEÇTİ'); sys.exit(bool(fail))
