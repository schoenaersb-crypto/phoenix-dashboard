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
    t('récap WhatsApp : alerte frigo', '⚠ Frigo cuisine : 6 °C — Porte refermée, je recontrôle dans 1 h' in wa)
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
    t('CSV : registre avec frigo 6 alerte', 'Frigo cuisine;6;4;alerte;Porte refermée' in contenu and 'Congélateur;-19;-18;ok' in contenu)
    t('CSV nommé', dl.value.suggested_filename == 'registre-temperatures-2026-12-11.csv')
    # langues
    for l, titre, mot in [('es', 'Apertura y cierre', 'Nevera cocina'), ('en', 'Opening and closing', 'Kitchen fridge'), ('nl', 'Openen en sluiten', 'Koelkast keuken')]:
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
