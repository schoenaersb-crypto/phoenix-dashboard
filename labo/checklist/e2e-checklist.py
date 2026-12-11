"""Parcours téléphone de labo/checklist (Playwright). Lancer depuis la racine du dépôt :
   python3 labo/checklist/e2e-checklist.py   (sert le dépôt sur un port libre)"""
import http.server, socketserver, threading, os, sys, functools, re, urllib.parse
from playwright.sync_api import sync_playwright

RACINE = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
H = functools.partial(http.server.SimpleHTTPRequestHandler, directory=RACINE)
class S(socketserver.TCPServer): allow_reuse_address = True
srv = S(('127.0.0.1', 0), H); PORT = srv.server_address[1]
http.server.SimpleHTTPRequestHandler.log_message = lambda *a: None
threading.Thread(target=srv.serve_forever, daemon=True).start()
BASE = f'http://127.0.0.1:{PORT}/labo/checklist/index.html'
CAPT = os.path.join(os.path.dirname(__file__), 'capture-checklist.png')

ok = 0; ko = 0
def t(nom, cond):
    global ok, ko
    if cond: ok += 1
    else: ko += 1; print('ÉCHEC :', nom)

def debordement(pg):
    return pg.evaluate("""() => { const w = document.documentElement.clientWidth; let bad = [];
      document.querySelectorAll('main *, header *').forEach(e => { const r = e.getBoundingClientRect();
        if (r.width && (r.right > w + 1 || r.left < -1)) bad.push(e.tagName + '.' + e.className + ':' + Math.round(r.right)); });
      return {scroll: document.documentElement.scrollWidth > w, bad: bad.slice(0, 5)}; }""")

with sync_playwright() as p:
    nav = p.chromium.launch()
    iphone = p.devices['iPhone 13']
    ctx = nav.new_context(**iphone, locale='fr-FR', timezone_id='Europe/Madrid')
    pg = ctx.new_page(); erreurs = []
    pg.on('pageerror', lambda e: erreurs.append(str(e)))
    pg.on('console', lambda m: m.type == 'error' and erreurs.append(m.text))
    pg.goto(BASE + '?date=2026-12-11&moment=ouverture')
    t('titre FR', pg.locator('h1').inner_text() == 'Ouverture et fermeture')
    t('bandeau exemple', 'Liste d\'exemple' in pg.locator('#memoire').inner_text())
    t('4 tâches d\'ouverture', pg.locator('.ligne').count() == 4)
    t('compte 0 sur 4', '0 sur 4' in pg.locator('#compte').inner_text())
    t('jour affiché', 'vendredi 11/12' in pg.locator('#sous').inner_text())
    # sans prénom
    dlc = pg.locator('.ligne', has_text='Dates limites')
    dlc.locator('.case').click()
    t('prénom demandé', 'prénom' in dlc.inner_text())
    t('pas coché sans prénom', 'fait' not in (dlc.get_attribute('class') or ''))
    taps = 0
    pg.fill('#qui', 'Client A'); taps += 1
    pg.locator('.ligne', has_text='Dates limites').locator('.case').click(); taps += 1
    dlc = pg.locator('.ligne', has_text='Dates limites')
    t('DLC cochée par Client A', 'fait' in dlc.get_attribute('class') and 'par Client A' in dlc.inner_text())
    # frigo en alerte
    fr = pg.locator('.ligne', has_text='Frigo cuisine')
    fr.locator('input').fill('6'); fr.locator('button[data-act=temp]').click(); taps += 2
    fr = pg.locator('.ligne', has_text='Frigo cuisine')
    t('alerte frigo 6 °C', 'Trop chaud : 6 °C (maximum 4 °C)' in fr.inner_text())
    t('frigo pas encore validé', 'fait' not in fr.get_attribute('class'))
    fr.locator('button[data-a=a1]').click(); taps += 1
    fr = pg.locator('.ligne', has_text='Frigo cuisine')
    t('frigo validé avec action', 'fait' in fr.get_attribute('class') and 'je recontrôle dans 1 h' in fr.inner_text())
    # congélateur : signe oublié puis bon
    cg = pg.locator('.ligne', has_text='Congélateur')
    cg.locator('input').fill('18'); cg.locator('input').press('Enter')
    cg = pg.locator('.ligne', has_text='Congélateur')
    t('signe moins oublié signalé', 'signe moins' in cg.inner_text() and 'fait' not in cg.get_attribute('class'))
    t('saisie gardée après le message', cg.locator('input').input_value() == '18')
    cg.locator('input').fill('-19'); cg.locator('button[data-act=temp]').click(); taps += 2
    t('congélateur -19 validé', 'fait' in pg.locator('.ligne', has_text='Congélateur').get_attribute('class'))
    pg.locator('.ligne', has_text='Plans de travail').locator('.case').click(); taps += 1
    t('4 sur 4', '4 sur 4' in pg.locator('#compte').inner_text())
    t('barre pleine', pg.locator('#barre').evaluate('e => e.style.width') == '100%')
    t(f'ouverture complète en {taps} gestes (≤ 9)', taps <= 9)
    # récap
    wa = urllib.parse.unquote(pg.locator('#wa').get_attribute('href'))
    t('récap WhatsApp : alerte frigo', re.search(r'⚠ Frigo cuisine : 6 °C \(\d\d:\d\d\) — Porte refermée, je recontrôle dans 1 h', wa) is not None)
    t('récap daté jj/mm/aaaa', '11/12/2026' in wa)
    t('case de température non décochable', pg.locator('.ligne', has_text='Frigo cuisine').locator('button.case').count() == 0)
    t('récap : ouverture 4/4', 'Ouverture : 4/4 (100 %)' in wa)
    t('récap : fermeture listée', 'Fermeture : 0/' in wa and '✗ Sols lavés' in wa)
    t('récap sans numéro destinataire', pg.locator('#wa').get_attribute('href').startswith('https://wa.me/?text='))
    t('mail sans adresse', pg.locator('#mail').get_attribute('href').startswith('mailto:?subject='))
    # rechargement : tout est gardé
    pg.reload()
    t('rechargé : 4 sur 4 gardé', '4 sur 4' in pg.locator('#compte').inner_text())
    t('prénom gardé', pg.input_value('#qui') == 'Client A')
    # décocher
    pg.locator('.ligne', has_text='Plans de travail').locator('.case').click()
    t('décoché', '3 sur 4' in pg.locator('#compte').inner_text())
    # lendemain : nouvelle journée
    pg.goto(BASE + '?date=2026-12-12&moment=ouverture')
    t('lendemain remis à zéro', '0 sur 4' in pg.locator('#compte').inner_text())
    # mercredi
    pg.goto(BASE + '?date=2026-12-16')
    t('mercredi fermé', 'restaurant fermé' in pg.locator('#liste').inner_text())
    t('mercredi : pas de récap', pg.locator('#wa').count() == 0)
    # gestion : ajout hebdo, injection, retrait
    pg.goto(BASE + '?date=2026-12-11&moment=fermeture')
    pg.click('#sgerer')
    pg.fill('#anom', '<img src=x onerror="window.pwn=1">Hotte')
    pg.select_option('#amom', 'fermeture'); pg.select_option('#afreq', 'semaine'); pg.select_option('#ajour', '1')
    pg.click('#aok')
    h = pg.locator('.ligne', has_text='Hotte').last
    t('ajout hebdo lundi visible vendredi en retard', 'en retard' in h.inner_text() and 'chaque semaine (lundi)' in h.inner_text())
    t('injection affichée en texte', '<img' in h.inner_text() and pg.evaluate('window.pwn') is None)
    t('bandeau exemple retiré après modification', 'exemple' not in pg.locator('#memoire').inner_text())
    pg.once('dialog', lambda d: d.accept())
    pg.locator('[data-suppr]').last.click()
    t('retrait', pg.locator('.ligne', has_text='onerror').count() == 0)
    # ajout d'un 2e frigo
    pg.fill('#anom', 'Frigo bar'); pg.select_option('#amom', 'ouverture'); pg.select_option('#atype', 'frigo'); pg.select_option('#afreq', 'jour'); pg.click('#aok')
    pg.click('.onglets button[data-mom=ouverture]')
    t('2e frigo ajouté à l\'ouverture', pg.locator('.ligne', has_text='Frigo bar').count() == 1)
    # CSV
    with pg.expect_download() as dl:
        pg.click('#csv')
    contenu = open(dl.value.path(), encoding='utf-8-sig').read()
    t('CSV : registre avec frigo 6 hors limite', 'Frigo cuisine;6;4;hors limite;Porte refermée' in contenu and 'Congélateur;-19;-18;conforme' in contenu)
    t('CSV : en-tête FR', contenu.startswith('Jour;Heure;Appareil;Température °C'))
    t('CSV nommé', dl.value.suggested_filename == 'registre-temperatures-2026-12-11.csv')
    # congélateur en panne : 6 °C confirmé → alerte consignée
    pg.goto(BASE + '?date=2026-12-12&moment=ouverture')
    cg = pg.locator('.ligne', has_text='Congélateur'); cg.locator('input').fill('6'); cg.locator('button[data-act=temp]').click()
    cg = pg.locator('.ligne', has_text='Congélateur')
    t('6 °C congélateur : question du signe', 'signe moins' in cg.inner_text())
    cg.locator('button[data-act=confirme]').click()
    cg = pg.locator('.ligne', has_text='Congélateur')
    t('confirmé : alerte avec actions', 'Trop chaud : 6 °C (maximum -18 °C)' in cg.inner_text() and cg.locator('button[data-a=a3]').count() == 1)
    cg.locator('button[data-a=a3]').click()
    cg = pg.locator('.ligne', has_text='Congélateur')
    t('panne congélateur consignée', 'fait' in cg.get_attribute('class') and 'Je préviens Bastien' in cg.inner_text())
    # recontrôle : le relevé en alerte est gardé
    fr = pg.locator('.ligne', has_text='Frigo cuisine'); fr.locator('input').fill('9'); fr.locator('button[data-act=temp]').click()
    pg.locator('.ligne', has_text='Frigo cuisine').locator('button[data-a=a1]').click()
    pg.locator('.ligne', has_text='Frigo cuisine').locator('button[data-act=recontrole]').click()
    fr = pg.locator('.ligne', has_text='Frigo cuisine')
    t('recontrôle : ancien relevé affiché', 'Relevé précédent : 9 °C' in fr.inner_text() and fr.locator('input').count() == 1)
    fr.locator('input').fill('3,5'); fr.locator('button[data-act=temp]').click()
    fr = pg.locator('.ligne', has_text='Frigo cuisine')
    t('recontrôle validé 3,5', 'fait' in fr.get_attribute('class') and '3,5 °C' in fr.inner_text() and 'Relevé précédent : 9 °C' in fr.inner_text())
    wa = urllib.parse.unquote(pg.locator('#wa').get_attribute('href'))
    t('récap garde l\'alerte du matin après recontrôle', '⚠ Frigo cuisine : 9 °C' in wa and '⚠ Congélateur : 6 °C' in wa)
    # frigo très froid
    fb = pg.locator('.ligne', has_text='Frigo bar'); fb.locator('input').fill('-30'); fb.locator('button[data-act=temp]').click()
    t('frigo -30 : à relire', 'trop froid ou erreur' in pg.locator('.ligne', has_text='Frigo bar').inner_text())
    # saisie gardée si on change de langue
    pg.locator('.ligne', has_text='Frigo bar').locator('input').fill('2')
    pg.click('button[data-lg=es]'); pg.click('button[data-lg=fr]')
    t('température tapée gardée au redessin', pg.locator('.ligne', has_text='Frigo bar').locator('input').input_value() in ('2', '-30'))
    # retrait d'un appareil : son registre reste
    pg.click('#sgerer') if not pg.locator('#gerer').evaluate('e => e.open') else None
    pg.once('dialog', lambda d: d.accept())
    pg.locator('.gl', has_text='Frigo cuisine').locator('[data-suppr]').click()
    t('frigo cuisine retiré de la liste', pg.locator('.ligne', has_text='Frigo cuisine').count() == 0 and pg.locator('.gl', has_text='Frigo cuisine').count() == 0)
    with pg.expect_download() as dl:
        pg.click('#csv')
    c2 = open(dl.value.path(), encoding='utf-8-sig').read()
    t('registre garde l\'appareil retiré (9 et 3,5)', 'Frigo cuisine;9;4;hors limite' in c2 and 'Frigo cuisine;3,5;4;conforme' in c2 and 'Frigo cuisine;6;4' in c2)
    # langues
    for l, titre, mot in [('es', 'Apertura y cierre', 'Congelador'), ('en', 'Opening and closing', 'Freezer'), ('nl', 'Openen en sluiten', 'Diepvries')]:
        pg.click(f'button[data-lg={l}]')
        txt = pg.locator('body').inner_text()
        t(f'{l} : titre', pg.locator('h1').inner_text() == titre)
        t(f'{l} : tâche traduite', mot in txt)
        t(f'{l} : aucun texte FR restant', not re.search(r'Votre prénom|sur \d+ fait|Gérer la liste|Récap', txt))
        t(f'{l} : lang', pg.evaluate('document.documentElement.lang') == l)
    pg.click('button[data-lg=fr]')
    pg.goto(BASE + '?date=2026-12-11&moment=ouverture')
    pg.screenshot(path=CAPT, full_page=True)
    t('retour par défaut vers le QG', pg.locator('#retour').get_attribute('href') == '../../qg.html')
    pg.goto(BASE + '?depuis=qg&date=2026-12-11')
    t('retour ?depuis=qg', pg.locator('#retour').get_attribute('href') == '../../qg.html#journee')
    d = debordement(pg); t(f'iPhone 13 sans débordement {d}', not d['scroll'] and not d['bad'])
    t(f'aucune erreur JS {erreurs}', not erreurs)
    ctx.close()

    # page laissée ouverte : vendredi 23 h → samedi 8 h
    ctx = nav.new_context(**iphone, locale='fr-FR', timezone_id='Europe/Madrid')
    pg = ctx.new_page()
    pg.clock.install(time='2026-12-11T22:00:00Z')
    pg.goto(BASE)
    t('vendredi 23 h : onglet Fermeture', 'on' in pg.locator('button[data-mom=fermeture]').get_attribute('class') and 'vendredi 11/12' in pg.locator('#sous').inner_text())
    pg.fill('#qui', 'Client D')
    pg.clock.fast_forward('09:00:00')
    pg.wait_for_timeout(200)
    t('samedi 8 h : nouveau jour, onglet Ouverture', 'samedi 12/12' in pg.locator('#sous').inner_text() and 'on' in pg.locator('button[data-mom=ouverture]').get_attribute('class'))
    ctx.close()
    # en ligne : ?date= ignoré
    ctx = nav.new_context(**iphone, locale='fr-FR', timezone_id='Europe/Madrid')
    pg = ctx.new_page()
    def sert(route):
        chemin = urllib.parse.urlparse(route.request.url).path.lstrip('/')
        f = os.path.join(RACINE, chemin)
        route.fulfill(path=f) if os.path.isfile(f) else route.fulfill(status=404)
    pg.route('https://exemple.test/**', sert)
    pg.clock.install(time='2026-12-11T10:00:00Z')
    pg.goto('https://exemple.test/labo/checklist/index.html?date=2026-11-02')
    t('en ligne : ?date= ignoré (pas de saisie antidatée)', 'vendredi 11/12' in pg.locator('#sous').inner_text())
    ctx.close()

    # 320 px sombre, alerte ouverte
    ctx = nav.new_context(viewport={'width': 320, 'height': 640}, color_scheme='dark', locale='nl-NL', timezone_id='Europe/Madrid', has_touch=True, is_mobile=True)
    pg = ctx.new_page(); err2 = []; pg.on('pageerror', lambda e: err2.append(str(e)))
    pg.goto(BASE + '?date=2026-12-11&moment=ouverture')
    t('langue du téléphone NL', pg.locator('h1').inner_text() == 'Openen en sluiten')
    pg.fill('#qui', 'Client B')
    fr = pg.locator('.ligne').first; fr.locator('input').fill('9'); fr.locator('button[data-act=temp]').click()
    d = debordement(pg); t(f'320 px sombre avec alerte sans débordement {d}', not d['scroll'] and not d['bad'])
    fond = pg.evaluate("getComputedStyle(document.body).backgroundColor")
    t(f'sombre appliqué ({fond})', fond == 'rgb(16, 34, 46)')
    tailles = pg.evaluate("[...document.querySelectorAll('main button, main a.go')].filter(e=>e.offsetParent).map(e=>e.getBoundingClientRect().height).filter(h=>h<44)")
    t(f'zones tactiles ≥ 44 px ({tailles})', not tailles)
    t('pas d\'erreur JS (320)', not err2)
    ctx.close()

    # stockage bloqué
    ctx = nav.new_context(**iphone, locale='fr-FR', timezone_id='Europe/Madrid')
    ctx.add_init_script("Object.defineProperty(window,'localStorage',{get(){throw new Error('bloqué')}})")
    pg = ctx.new_page(); err3 = []; pg.on('pageerror', lambda e: err3.append(str(e)))
    pg.goto(BASE + '?date=2026-12-11&moment=ouverture')
    t('stockage bloqué : bandeau', 'mémoire de ce téléphone est bloquée' in pg.locator('#memoire').inner_text())
    pg.fill('#qui', 'Client C'); pg.locator('.ligne', has_text='Dates limites').locator('.case').click()
    t('stockage bloqué : cocher marche quand même', '1 sur 4' in pg.locator('#compte').inner_text())
    t('stockage bloqué : pas d\'erreur JS', not err3)
    ctx.close()

    # deux téléphones en même temps : chacun sa mémoire (limite documentée)
    a = nav.new_context(**iphone, locale='fr-FR', timezone_id='Europe/Madrid'); b = nav.new_context(**iphone, locale='fr-FR', timezone_id='Europe/Madrid')
    pa = a.new_page(); pb = b.new_page()
    pa.goto(BASE + '?date=2026-12-11&moment=ouverture'); pb.goto(BASE + '?date=2026-12-11&moment=ouverture')
    pa.fill('#qui', 'A'); pa.locator('.ligne', has_text='Dates limites').locator('.case').click()
    pb.reload()
    t('2 appareils : la case de A n\'apparaît pas sur B (mémoire par appareil)', '0 sur 4' in pb.locator('#compte').inner_text())
    a.close(); b.close()
    nav.close()

srv.shutdown()
print(f'{ok} vérifications OK, {ko} échec(s)')
sys.exit(1 if ko else 0)
