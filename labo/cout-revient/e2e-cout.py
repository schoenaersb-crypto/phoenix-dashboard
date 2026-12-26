"""python3 labo/cout-revient/e2e-cout.py — page Coût de revient (Playwright).
Page servie par interception (http://qg.test/ = dépôt), aucun réseau.
MAKRO=<fichier.json> : catalogue Makro réel (format VILLAGE.makro.articles) au lieu du catalogue de test."""
import os, sys, json, time
from playwright.sync_api import sync_playwright
ICI = os.path.dirname(os.path.abspath(__file__))
DEPOT = os.path.abspath(os.path.join(ICI, '..', '..'))
BASE = 'http://qg.test/'
URL = BASE + 'labo/cout-revient/index.html'
n = ko = 0
def ok(c, m):
    global n, ko
    n += 1
    if not c: ko += 1; print('ÉCHEC', m)

TEST_ARTS = [
    {'code': '210540', 'article': 'SOLOMILLO VACA 2,8-3,2KG VC MC', 'format': '1 KILO', 'prix': 30, 'premier': 28, 'derniere': '2026-11-17'},
    {'code': '366249', 'article': 'SSA BEARNESA KNORR 1L', 'format': '1 BRIK', 'prix': 12, 'premier': 10, 'derniere': '2026-11-11'},
    {'code': '196943', 'article': 'PATATA LV MON/SOP MC 60/80 12K', 'format': '1 CAJA', 'prix': 12, 'premier': 12, 'derniere': '2026-11-17'},
    {'code': '167984', 'article': 'OSTRA JOLIE MAUGER CRIA N2 24PZ/CJ FR', 'format': '1 CAJA', 'prix': 24, 'premier': 24, 'derniere': '2026-11-11'},
    {'code': 'X1', 'article': '<img src=x onerror="window.PIRATE=1">PIEGE 1KG', 'format': '1 BOLSA', 'prix': 2, 'premier': 2, 'derniere': '2026-11-11'},
    {'code': 'DOUTE', 'article': 'SOL TEST 2,8-3,3KG', 'format': '1 PIEZA', 'prix': 60, 'premier': 60, 'derniere': '2026-11-11'},
    {'code': 'A15', 'article': 'AGUA MINERAL 1.5L', 'format': '6 PACK', 'prix': 3, 'premier': 3, 'derniere': '2026-11-11'},
]
ARTS = json.load(open(os.environ['MAKRO'])) if os.environ.get('MAKRO') else TEST_ARTS

def servir(route):
    u = route.request.url
    if not u.startswith(BASE):
        return route.abort()
    chemin = os.path.join(DEPOT, u[len(BASE):].split('?')[0])
    if os.environ.get('SANS_CAISSE') and chemin.endswith('caisse.html'):
        return route.fulfill(status=404, body='')
    if not os.path.isfile(chemin):
        return route.fulfill(status=404, body='')
    typ = 'text/html' if chemin.endswith('.html') else 'application/javascript' if chemin.endswith('.js') else 'application/octet-stream'
    route.fulfill(status=200, body=open(chemin, 'rb').read(), headers={'Content-Type': typ + '; charset=utf-8'})

def ouvrir(b, relie=True, bloque=False, url=URL, **kw):
    kw.setdefault('has_touch', True)
    ctx = b.new_context(accept_downloads=True, **kw)
    ctx.route('**/*', servir)
    init = ''
    if relie:
        init += "try{localStorage.setItem('phx_admin','x');localStorage.setItem('phx_village',JSON.stringify({ok:true,makro:{articles:%s}}));}catch(_){}" % json.dumps(ARTS)
    if bloque:
        init += "Object.defineProperty(window,'localStorage',{get(){throw new Error('bloqué')}});"
    if init:
        ctx.add_init_script(init)
    p = ctx.new_page(); err = []
    p.on('pageerror', lambda e: err.append(str(e)))
    p.goto(url); p.wait_for_selector('#res')
    p.wait_for_function("document.querySelector('#plat option') !== null")
    return ctx, p, err

def deborde(p):
    return p.evaluate("""() => { const W = document.documentElement.clientWidth; let bad = [];
      document.querySelectorAll('body *').forEach(e => { const r = e.getBoundingClientRect(); if (r.width && (r.right > W + 1 || r.left < -1)) bad.push(e.tagName + '.' + e.className + ' ' + (e.id||'')); });
      return {bad: bad.slice(0,5), sw: document.documentElement.scrollWidth, W}; }""")

with sync_playwright() as pw:
    b = pw.chromium.launch()
    # 1. Sans QG relié : exemple + bandeau, fiche d'exemple calculée
    ctx, p, err = ouvrir(b, relie=False, **pw.devices['iPhone 13'])
    ok(not err, 'erreurs JS ' + str(err))
    ok('Exemple' in p.inner_text('#bandeau'), 'bandeau exemple')
    attendu = 0.2 / 0.9 * 20 + 0.05 * 8 + 0.25 / 0.85 * 1
    ok(p.inner_text('#kCout') == ('%.2f' % attendu).replace('.', ',') + ' €', 'coût exemple ' + p.inner_text('#kCout'))
    ok(p.inner_text('#kPct') == ('%.1f' % (100 * attendu / 20)).replace('.', ',') + ' %', 'pct exemple ' + p.inner_text('#kPct'))
    ok(p.locator('#export').is_disabled(), 'exemple : téléchargement désactivé')
    p.fill('[data-q="0"]', '300')
    ok(p.evaluate("localStorage.getItem('phx_fiches_cout')") is None, 'exemple : rien écrit dans le stockage')
    ctx.close()

    # 2. QG relié : vraie carte de la caisse + catalogue Makro, iPhone 13
    ctx, p, err = ouvrir(b, **pw.devices['iPhone 13'])
    ok(p.inner_text('#bandeau').strip() == '', 'pas de bandeau quand relié')
    opts = p.locator('#plat option').all_inner_texts()
    ok(len(opts) > 40, 'plats de la vraie carte : %d' % len(opts))
    ok(not any((o.startswith('Ricard —') or 'Mojito' in o or o.startswith('Café au lait') or o.startswith('Coca')) for o in opts) and any('Café gourmand' in o for o in opts), 'boissons exclues, desserts gardés')
    t0 = time.time(); taps = 0
    p.fill('#cherchePlat', 'galicien'); taps += 1
    filet = [o for o in p.locator('#plat option').all_inner_texts() if 'Filet de bœuf Galicien' in o]
    ok(len(filet) == 1 and '40,90 €' in filet[0], 'plat trouvé ' + str(filet))
    p.select_option('#plat', 'filet_de_boeuf_galicien'); taps += 1
    ok('Fiche incomplète' in p.inner_text('#res'), 'fiche vide = incomplète')
    p.fill('#cherche', 'solomillo va'); taps += 1
    code_filet = p.locator('[data-ajout]').first.get_attribute('data-ajout')
    p.locator('[data-ajout]').first.tap(); taps += 1
    ok(p.evaluate('document.activeElement && document.activeElement.dataset.q') == '0', 'curseur dans la quantité')
    p.keyboard.type('250')
    ok(p.input_value('[data-q="0"]') == '250', 'saisie gardée pendant la frappe : ' + p.input_value('[data-q="0"]'))
    ok(p.evaluate('document.activeElement.dataset.q') == '0', 'focus gardé pendant la frappe')
    p.fill('[data-p="0"]', '10'); taps += 1
    dt = time.time() - t0
    a = [x for x in ARTS if str(x['code']) == code_filet]
    prix = a[0]['prix'] if isinstance(a[0]['prix'], (int, float)) else float(str(a[0]['prix']).replace(',', '.'))
    cout = 0.25 / 0.9 * prix
    ok(p.inner_text('#kCout') == ('%.2f' % cout).replace('.', ',') + ' €', 'coût filet %s vs %.2f' % (p.inner_text('#kCout'), cout))
    ok(p.inner_text('#kPct') == ('%.1f' % (100 * cout / (40.9 / 1.1))).replace('.', ',') + ' %', 'pct filet ' + p.inner_text('#kPct'))
    unites = p.locator('[data-u="0"] option').all_inner_texts()
    ok(unites == ['g', 'kg'], 'unités proposées pour un article au kilo : ' + str(unites))
    print('  parcours : %d appuis/saisies, %.1f s (automate)' % (taps, dt))
    # sauce au litre : ml/cl/l seulement
    p.fill('#cherche', 'bearnesa'); p.locator('[data-ajout]').first.tap()
    ok(p.locator('[data-u="1"] option').all_inner_texts() == ['ml', 'cl', 'l'], 'unités sauce')
    p.keyboard.type('5'); p.select_option('[data-u="1"]', 'cl')
    ok('Fiche incomplète' not in p.inner_text('#res'), 'fiche complète après la sauce')
    # article piégé : affiché échappé
    p.fill('#cherche', 'piege')
    if not os.environ.get('MAKRO'):
        p.locator('[data-ajout]').first.tap()
        ok(p.evaluate('window.PIRATE') is None, 'injection neutralisée')
        ok('<img' in p.locator('.ligne').nth(2).inner_text(), 'nom piégé affiché en texte')
        p.locator('[data-suppr="2"]').tap()
    # quantité vide puis retirée
    ok(p.locator('.ligne').count() == 2, 'deux lignes')
    d = deborde(p); ok(not d['bad'] and d['sw'] <= d['W'], 'débordement iPhone ' + str(d))
    for bt in p.locator('button:visible, select:visible, input:visible').all():
        bb = bt.bounding_box()
        if bb: ok(bb['height'] >= 44, 'zone tactile %s' % bb)
    p.screenshot(path=os.path.join(os.environ.get('CAPTURES', ICI), 'capture-cout.png'), full_page=True)
    # mes fiches
    ok('Filet de bœuf Galicien' in p.inner_text('#fiches'), 'fiche listée')
    # repère
    p.fill('#repere', '10')
    ok('au-dessus' in p.inner_text('#res'), 'repère 10 % : au-dessus')
    # export
    with p.expect_download() as dl:
        p.tap('#export')
    csv = open(dl.value.path(), encoding='utf-8-sig').read()
    ok(csv.splitlines()[0] == 'Plat (nom caisse Agora);Article;Quantite par portion;Note', 'entête Fiches stock')
    ok('Filet de bœuf Galicien;SOLOMILLO VACA' in csv and ';0,2778;' in csv and 'perte 10 %' in csv, 'ligne exportée : ' + csv.splitlines()[1])
    ok('1 ligne(s)' in p.inner_text('#exportInfo') or 'ligne(s) téléchargée(s)' in p.inner_text('#exportInfo'), 'message après téléchargement')
    if not os.environ.get('MAKRO'):
        # nom avec un point gardé tel quel ; fiche incomplète refusée et nommée
        p.fill('#cherchePlat', ''); p.select_option('#plat', 'carpaccio_de_crevettes')
        p.fill('#cherche', 'agua'); p.locator('[data-ajout]').first.tap(); p.keyboard.type('5'); p.select_option('[data-u="0"]', 'cl')
        p.select_option('#plat', 'filet_pur_de_porc_duroc')
        p.fill('#cherche', 'ostra'); p.locator('[data-ajout]').first.tap()
        with p.expect_download() as dl2:
            p.tap('#export')
        csv2 = open(dl2.value.path(), encoding='utf-8-sig').read()
        ok(';AGUA MINERAL 1.5L;0,05;' in csv2, 'nom avec un point intact, quantité à virgule : ' + csv2)
        ok('Filet pur de porc Duroc' not in csv2 and 'Filet pur de porc Duroc' in p.inner_text('#exportInfo'), 'fiche incomplète refusée et nommée')
        b44 = p.locator('[data-suppr="0"]').bounding_box(); ok(b44['width'] >= 44 and b44['height'] >= 44, 'bouton ✕ %s' % b44)
        p.locator('[data-suppr="0"]').tap()
        p.select_option('#plat', 'filet_de_boeuf_galicien')
    # 3. rechargement : fiche gardée
    p.reload(); p.wait_for_function("document.querySelector('#plat option') !== null")
    ok(p.input_value('#plat') == 'filet_de_boeuf_galicien', 'plat choisi retenu après rechargement')
    ok(p.locator('.ligne').count() == 2 and p.input_value('[data-q="0"]') == '250', 'fiche gardée après rechargement')
    ok(p.input_value('#repere') == '10', 'repère gardé')
    # 3 bis. plat à prix libre : prix de référence demandé
    libres = [o for o in p.locator('#plat option').all_inner_texts() if 'prix libre' in o]
    ok(len(libres) >= 1, 'plats à prix libre signalés dans la liste : %d' % len(libres))
    val = p.evaluate("[...document.querySelectorAll('#plat option')].find(o=>o.textContent.includes('prix libre')).value")
    p.select_option('#plat', val)
    ok(p.locator('#zoneRef').is_visible(), 'champ prix de référence visible')
    p.fill('#cherche', 'solomillo'); p.locator('[data-ajout]').first.tap(); p.keyboard.type('200')
    ok('prix de référence' in p.inner_text('#res'), 'sans référence : message')
    p.fill('#prixRef', '33')
    ok('30,00 € HT' in p.inner_text('#res') and 'Fiche incomplète' not in p.inner_text('#res'), 'avec référence 33 € : calcul ' + p.inner_text('#res')[:120])
    ok('(prix de référence)' in p.inner_text('#fiches'), 'liste : prix de référence signalé')
    p.fill('#cherche', 'piege' if not os.environ.get('MAKRO') else 'zzzz')
    p.fill('#repere', ''); ok('Repère illisible' in p.inner_text('#res'), 'repère illisible signalé')
    p.fill('#portions', ''); ok('portions illisible' in p.inner_text('#res'), 'portions vides signalées')
    ok(not err, 'erreurs JS ' + str(err))
    ctx.close()

    # 3 ter. article compté en colis (doute) : tous les montants marqués « à confirmer »
    if not os.environ.get('MAKRO'):
        ctx, p, err = ouvrir(b, viewport={'width': 390, 'height': 800})
        p.select_option('#plat', 'tartare_de_boeuf') if p.locator('#plat option[value="tartare_de_boeuf"]').count() else p.select_option('#plat', 'filet_de_boeuf_belge')
        p.fill('#cherche', 'sol test'); p.locator('[data-ajout]').first.tap(); p.keyboard.type('1')
        t = p.inner_text('#res')
        ok("coût d'une portion (à confirmer)" in t and 'marge brute HT (à confirmer)' in t and 'à confirmer (article compté en colis)' in t, 'doute : montants à confirmer ' + t[:200])
        ok('à confirmer' in p.inner_text('#fiches'), 'doute : liste « à confirmer »')
        ctx.close()

    # 3 quater. article d'un autre fournisseur : saisie, ajout au plat, mise à jour, rechargement, suppression
    ctx, p, err = ouvrir(b, viewport={'width': 320, 'height': 700})
    p.select_option('#plat', 'filet_de_boeuf_galicien'); p.locator('#autre summary').tap()
    p.locator('#mAjout').tap(); ok('Pas enregistré' in p.inner_text('#mInfo'), 'saisie vide refusée')
    def saisir(prix):
        p.fill('#mNom', '<img src=x onerror="window.PIRATE=1">Huile'); p.fill('#mFour', 'GM Test'); p.fill('#mPrix', prix); p.fill('#mCont', '5'); p.select_option('#mUnite', 'l'); p.locator('#mAjout').tap()
    saisir('10,00'); ok('2,00 € / litre' in p.inner_text('#mListe'), 'article listé ' + p.inner_text('#mListe'))
    p.fill('#cherche', 'gm test'); p.locator('[data-ajout]').first.tap(); p.keyboard.type('100')
    ok('0,20 €' in p.inner_text('#kCout'), 'coût avec article manuel ' + p.inner_text('#res')[:200])
    p.locator('[data-oubli]').tap(); ok('utilisé dans 1 fiche' in p.inner_text('#mInfo'), 'article utilisé : pas supprimé')
    saisir('20'); ok('mis à jour' in p.inner_text('#mInfo') and '0,40 €' in p.inner_text('#kCout'), 'nouveau prix répercuté')
    d = deborde(p); ok(not d['bad'] and d['sw'] <= d['W'], 'débordement 320 autre fournisseur ' + str(d))
    p.reload(); p.wait_for_timeout(300); p.select_option('#plat', 'filet_de_boeuf_galicien')
    ok('0,40 €' in p.inner_text('#kCout'), 'gardé après rechargement')
    p.locator('[data-suppr="0"]').tap(); p.locator('#autre summary').tap(); p.locator('[data-oubli]').tap()
    ok(p.locator('[data-oubli]').count() == 0 and not p.evaluate('window.PIRATE'), 'supprimé, rien injecté')
    ok(not err, 'erreurs JS autre fournisseur ' + str(err)); ctx.close()

    # 4. 320 px, sombre
    ctx, p, err = ouvrir(b, viewport={'width': 320, 'height': 640}, color_scheme='dark')
    p.select_option('#plat', 'filet_de_boeuf_galicien')
    p.fill('#cherche', 'ostra'); p.locator('[data-ajout]').first.tap(); p.keyboard.type('6')
    ok(p.locator('[data-u="0"] option').all_inner_texts() == ['pièce'], 'huîtres à la pièce')
    d = deborde(p); ok(not d['bad'] and d['sw'] <= d['W'], 'débordement 320 sombre ' + str(d))
    bg = p.evaluate("getComputedStyle(document.body).backgroundColor"); ok(bg == 'rgb(16, 34, 46)', 'fond sombre ' + bg)
    ok(not err, 'erreurs JS 320 ' + str(err))
    ctx.close()

    # 5. stockage bloqué : la page marche quand même (exemple)
    ctx, p, err = ouvrir(b, relie=False, bloque=True, viewport={'width': 390, 'height': 800})
    ok(not err, 'stockage bloqué : erreurs ' + str(err))
    ok('Exemple' in p.inner_text('#bandeau') and '€' in p.inner_text('#kCout'), 'stockage bloqué : calcul affiché')
    ctx.close()

    # 6. caisse injoignable : repli sur l'exemple, annoncé
    os.environ['SANS_CAISSE'] = '1'
    ctx, p, err = ouvrir(b, viewport={'width': 390, 'height': 800})
    ok('Exemple' in p.inner_text('#bandeau'), 'caisse injoignable : bandeau exemple')
    ok(not err, 'caisse injoignable : erreurs ' + str(err))
    ctx.close(); del os.environ['SANS_CAISSE']
    b.close()

print('%d / %d vérifications' % (n - ko, n) + (' — %d ÉCHEC(S)' % ko if ko else ' — tout est vert'))
sys.exit(1 if ko else 0)
