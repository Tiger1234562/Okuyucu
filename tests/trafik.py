"""Eşitleme az veri harcıyor mu, silinip yedekten dönen not ve kişi kalıcı mı."""
from playwright.sync_api import sync_playwright
import hashlib, json, os, sys, time
C = '/usr/bin/google-chrome'; U = 'http://127.0.0.1:8123/index.html'; G = {}; LOG = []; fail = 0
def ok(t, c, x=''):
    global fail; fail += not c; print('✓' if c else '✗', t, x if not c or x != '' else '')
def gh(r):
    q = r.request; p = q.url.split('api.github.com')[1]; H = {'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*', 'Access-Control-Expose-Headers': 'ETag'}
    if q.method == 'OPTIONS': return r.fulfill(status=204, headers=H)
    if p.startswith('/gists?'): return r.fulfill(headers=H, json=[{'id': k, **v} for k, v in G.items()])
    if q.method == 'POST': b = q.post_data_json; G['g1'] = {'description': b['description'], 'files': b['files']}; return r.fulfill(status=201, headers=H, json={'id': 'g1', **G['g1']})
    k = p.split('/')[-1]
    if q.method == 'PATCH': G[k]['files'].update(q.post_data_json['files'])
    body = json.dumps({'id': k, **G[k]}); et = '"' + hashlib.md5(body.encode()).hexdigest() + '"'; same = q.method == 'GET' and q.headers.get('if-none-match') == et
    LOG.append((q.method, 304 if same else 200)); r.fulfill(status=304 if same else 200, headers={**H, 'ETag': et}, **({} if same else {'body': body, 'content_type': 'application/json'}))
def dev(b, mob):
    cx = b.new_context(viewport={'width': 430, 'height': 860} if mob else {'width': 1240, 'height': 800}, has_touch=mob, is_mobile=mob, **({'user_agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15'} if mob else {})); cx.route('https://api.github.com/**', gh)
    g = cx.new_page(); g.on('pageerror', lambda e: ok('hata yok', False, str(e)[:300])); g.goto(U); g.wait_for_function('window.OKU'); g.evaluate("OKU.Y.connect('iyi')"); g.wait_for_timeout(500); return g
S = lambda g: g.evaluate('OKU.Y.sync()')
with sync_playwright() as p:
    b = p.chromium.launch(**({'executable_path': C} if os.path.exists(C) else {})); t = dev(b, True); pc = dev(b, False)
    for g in (t, pc): g.set_input_files('#file', 'tests/deneme.pdf'); g.wait_for_selector('#read:not([hidden])'); g.wait_for_timeout(600)
    # --- yedekten dönen not ve kişi
    t.evaluate("(async()=>{await OKU.D.saveMark({b:OKU.R.b.id,c:2,s:400,e:440,t:'geri gelmeli',k:'g',n:'x'});await OKU.D.saveKisi({b:OKU.R.b.id,ad:'Talos',n:'not'});window.__y=await (await OKU.D.backup(()=>{})).arrayBuffer()})()")
    S(t); S(pc); ok('not ve kişi PC’de', pc.evaluate('[OKU.D.S.marks.size,OKU.D.S.kisi.size]') == [1, 1])
    t.wait_for_timeout(30); t.evaluate("(async()=>{const D=OKU.D;await D.delMark([...D.S.marks.keys()][0]);await D.delKisi([...D.S.kisi.keys()][0])})()"); S(t); S(pc); ok('silinince PC’den de gitti', pc.evaluate('[OKU.D.S.marks.size,OKU.D.S.kisi.size]') == [0, 0])
    t.wait_for_timeout(30); t.evaluate("OKU.D.restore(window.__y,()=>{})"); n = [t.evaluate('[OKU.D.S.marks.size,OKU.D.S.kisi.size]')]
    for _ in range(2): S(t); S(pc)
    n += [g.evaluate('[OKU.D.S.marks.size,OKU.D.S.kisi.size]') for g in (t, pc)]; ok('yedekten dönen not ve kişi iki cihazda da kaldı', n == [[1, 1]] * 3, n)
    t.evaluate("(async()=>{const D=OKU.D;await D.delMark([...D.S.marks.keys()][0]);await D.delKisi([...D.S.kisi.keys()][0])})()"); S(t); S(pc); S(t); ok('yeniden silinebiliyor', [g.evaluate('[OKU.D.S.marks.size,OKU.D.S.kisi.size]') for g in (t, pc)] == [[0, 0]] * 2)
    # --- trafik
    t.evaluate("document.getElementById('bBack').click()"); t.wait_for_timeout(300); t.locator('[data-open]').first.click(); t.wait_for_selector('#read:not([hidden])'); t.wait_for_timeout(600)
    S(t); LOG.clear(); S(t); ok('değişiklik yoksa dosya yeniden inmiyor', LOG == [('GET', 304)], LOG)
    t.evaluate("OKU.jump({c:2,o:0})"); t.wait_for_timeout(400); S(t); LOG.clear()
    for _ in range(4): t.evaluate('OKU.turn(1)'); t.wait_for_timeout(2500)
    ok('telefonda her sayfada eşitlemiyor', len(LOG) <= 2, LOG)
    t.evaluate("OKU.D.saveMark({b:OKU.R.b.id,c:2,s:500,e:540,t:'yeni not',k:'g',n:''})"); t.wait_for_timeout(7000); ok('not beklemeden gidiyor', 'yeni not' in json.dumps(G))
    t.evaluate('OKU.turn(1)'); t.wait_for_timeout(500); h = t.evaluate('OKU.here()'); t.evaluate("document.getElementById('bBack').click()"); t.wait_for_timeout(2000)
    ok('kitap kapanınca yer hemen gidiyor', any((v['c'], v['o']) == (h['c'], h['o']) for v in json.loads(G['g1']['files']['okuyucu.json']['content'])['pos'].values()), (h, json.loads(G['g1']['files']['okuyucu.json']['content'])['pos'], t.evaluate('OKU.D.exportState().pos'), t.evaluate('JSON.stringify(OKU.Y.G)'), LOG[-4:]))
    b.close()
print('BAŞARISIZ' if fail else 'HEPSİ GEÇTİ'); sys.exit(bool(fail))
