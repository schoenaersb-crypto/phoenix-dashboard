"""python3 labo/allergenes/e2e-allergenes.py — Playwright, aucun réseau. SORTIE=<dossier> : captures et PDF."""
import os, sys, json
from playwright.sync_api import sync_playwright
DEPOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')); BASE = 'http://qg.test/'; n = ko = 0
def ok(c, m):
    global n, ko
    n += 1
    if not c: ko += 1; print('ÉCHEC', m)
def servir(coupe):
    def f(route):
        u = route.request.url; ch = os.path.join(DEPOT, u[len(BASE):].split('?')[0])
        if not u.startswith(BASE): return route.abort()
        if coupe and ch.endswith('caisse.html') or not os.path.isfile(ch): return route.fulfill(status=404, body='')
        route.fulfill(status=200, body=open(ch, 'rb').read(), headers={'Content-Type': ('text/html' if ch.endswith('html') else 'application/javascript') + '; charset=utf-8'})
    return f
with sync_playwright() as pw:
    b = pw.chromium.launch(); out = os.environ.get('SORTIE')
    for larg, sombre in ((390, 'light'), (320, 'dark')):
        ctx = b.new_context(viewport={'width': larg, 'height': 800}, has_touch=True, color_scheme=sombre, accept_downloads=True); ctx.route('**/*', servir(False))
        p = ctx.new_page(); err = []; p.on('pageerror', lambda e: err.append(str(e))); p.add_init_script('window.print=()=>{window.IMP=1}')
        p.goto(BASE + 'labo/allergenes/index.html'); p.wait_for_selector('.plat')
        ok(p.inner_text('#compte').startswith('0 plat confirmé sur'), p.inner_text('#compte'))
        p.locator('.plat').first.tap(); nom = p.inner_text('#fiche .nom')
        p.locator('#confirme').tap(); ok('prénom' in p.inner_text('#fiche .err') and p.inner_text('#compte').startswith('0'), 'prénom exigé')
        p.fill('#qui', '<b>Chef</b>')
        for c in p.locator('.puces [aria-pressed=true]').all(): p.locator('.puces [aria-pressed=true]').first.tap()
        ok('aucun des 14' in p.inner_text('#confirme'), 'aucun'); p.locator('[data-alg=lait]').tap(); p.locator('[data-alg=gluten]').tap()
        if out and larg == 390: p.screenshot(path=out + '/telephone.png')
        p.locator('#confirme').tap(); ok(p.inner_text('#compte').startswith('1 plat confirmé'), 'compté'); ok(p.inner_text('#fiche .nom') != nom, 'plat suivant ouvert')
        sw = p.evaluate('[document.documentElement.scrollWidth,innerWidth]'); ok(sw[0] <= sw[1], 'débordement %s' % sw)
        petits = p.evaluate("[...document.querySelectorAll('button,select,input')].filter(e=>e.offsetParent&&e.getBoundingClientRect().height<44).length"); ok(not petits, 'cibles trop petites %s' % petits)
        for lg, mot in (('de', 'Milch'), ('it', 'Latte'), ('nl', 'Melk')):
            p.select_option('#lg', lg); p.locator('#imprimer').tap(); t = p.evaluate("document.getElementById('papier').textContent"); ok(mot in t and '1 · 7' in t, 'fiche ' + lg)
        with p.expect_download() as d: p.locator('#sauve').tap()
        ok(len(json.load(open(d.value.path()))) == 1, 'registre téléchargé')
        if out and larg == 390: p.select_option('#lg', 'en'); p.locator('#imprimer').tap(); p.pdf(path=out + '/fiche.pdf', prefer_css_page_size=True)
        p.reload(); p.wait_for_selector('.plat'); ok(p.inner_text('#compte').startswith('1 '), 'gardé après rechargement')
        p.select_option('#filtre', 'tous'); ok('<b>Chef</b>' in p.inner_text('#liste'), 'prénom échappé'); ok(not err, 'JS %s' % err); ctx.close()
    ctx = b.new_context(); ctx.route('**/*', servir(True)); p = ctx.new_page(); p.goto(BASE + 'labo/allergenes/index.html'); p.wait_for_selector('.bandeau'); ok('injoignable' in p.inner_text('#bandeau'), 'caisse injoignable'); b.close()
print('%d / %d vérifications' % (n - ko, n)); sys.exit(1 if ko else 0)
