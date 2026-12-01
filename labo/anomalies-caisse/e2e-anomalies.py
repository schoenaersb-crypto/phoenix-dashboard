"""python3 labo/anomalies-caisse/e2e-anomalies.py — page Contrôle de caisse (Playwright, réseau coupé)."""
import os, json
from playwright.sync_api import sync_playwright
ICI = os.path.dirname(os.path.abspath(__file__))
URL = 'http://labo.test/index.html'   # servie par interception (même origine stable que la caisse en ligne)
def sert(route):
    u = route.request.url
    if u.startswith('http://labo.test/'):
        chemin = os.path.join(ICI, u.split('http://labo.test/')[1].split('?')[0])
        if os.path.isfile(chemin):
            types = {'.html':'text/html; charset=utf-8', '.js':'application/javascript; charset=utf-8'}
            return route.fulfill(status=200, body=open(chemin, 'rb').read(), headers={'content-type': types.get(os.path.splitext(chemin)[1], 'application/octet-stream')})
        return route.fulfill(status=404, body='')
    return route.abort()
n = ko = 0
def ok(c, m):
    global n, ko
    n += 1
    if not c: ko += 1; print('ÉCHEC', m)

MAINTENANT = '2026-12-01T21:00:00+01:00'
H = 3600000
def ts(s): return int(__import__('datetime').datetime.fromisoformat(s).timestamp() * 1000)
T0 = ts('2026-11-26T20:00:00+01:00')
LIGNES = [{'nom':'Plat A','qte':2,'pu':4240},{'nom':'Boisson A','qte':1,'pu':280}]   # centimes, comme la caisse
ETAT = {'v':2,'jour':'2026-11-26','tables':{},'tickets':[],'pointages':[],'seq':9,'numTicket':3,'fond':0,'rupture':{},'ouvertA':T0,
  'ventes':[
    {'no':'INT-T-001','ts':T0,'jour':'2026-11-26','table':'T6','total':8760,'lignes':LIGNES,'paiements':[{'mode':'carte','montant':8760}]},
    {'no':'INT-T-002','ts':T0+30000,'jour':'2026-11-26','table':'T6','total':8760,'lignes':LIGNES,'paiements':[{'mode':'carte','montant':8760}]},
    {'no':'INT-T-003','ts':T0+H,'jour':'2026-11-26','table':'<img src=x onerror=alert(1)>','total':2000,'lignes':[{'nom':'Boisson B','qte':1,'pu':2000}],'paiements':[{'mode':'especes','montant':2000,'pourboire':1000}]}],
  'journal':[
    {'ts':T0+2*H,'qui':'Serveur A','type':'annulation','table':'T2','detail':'1× Plat B — Test','montant':2890},
    {'ts':T0+2*H+60000,'qui':'Serveur B','type':'offert','table':'T4','detail':'1× Boisson A — Geste','montant':280},
    {'ts':T0+2*H,'qui':'<b>X</b>','type':'annulation','table':'T2','detail':'1× Boisson <script>alert(2)</script> — Trst','montant':750},
    {'ts':T0+3*H,'qui':'Serveur A','type':'tiroir','detail':'','montant':0}]}
# Z4 clôturé le 24/11 pour une journée OUVERTE le 22/11 (cas réel du Z1 : ouvert le 15, clos le 17)
Z = {'no':4,'jour':'2026-11-24','jourOuverture':'2026-11-22','journal':[{'ts':T0-2*24*H,'qui':'Serveur B','type':'offert','table':'T9','detail':'1× Plat C — Geste commercial','montant':3590}],
     'ventes':[{'no':'INT-T-900','ts':T0-4*24*H,'jour':'2026-11-22','table':'T9','total':12000,'lignes':[],'paiements':[{'mode':'carte','montant':12000}]}]}

def deborde(p):
    return p.evaluate("""() => { const W = document.documentElement.clientWidth; let bad = [];
      document.querySelectorAll('body *').forEach(e => { const r = e.getBoundingClientRect(); if (r.width && (r.right > W + 1 || r.left < -1)) bad.push(e.tagName + '.' + e.className); });
      return {bad, sw: document.documentElement.scrollWidth, W}; }""")

def ouvrir(b, etat=None, z=None, init='', query='', **kw):
    kw.setdefault('locale', 'fr-FR')
    ctx = b.new_context(timezone_id='Europe/Madrid', **kw)
    ctx.route('**/*', sert)
    script = 'Date.now = () => %d;' % ts(MAINTENANT)
    script += 'try{ if(!localStorage.getItem("_init")){ localStorage.setItem("_init","1");'
    if etat: script += 'localStorage.setItem("phx_caisse_v2", %s);' % json.dumps(json.dumps(etat))
    if z: script += 'localStorage.setItem("phx_z_2026-11-24_4", %s);' % json.dumps(json.dumps(z))
    script += '} }catch(e){}'
    ctx.add_init_script(script + init)
    p = ctx.new_page(); erreurs = []; dialogues = []
    p.on('pageerror', lambda e: erreurs.append(str(e)))
    p.on('dialog', lambda d: (dialogues.append(d.message), d.dismiss()))
    p.goto(URL + query); p.wait_for_selector('#resume .pastille')
    return ctx, p, erreurs, dialogues

with sync_playwright() as pw:
    b = pw.chromium.launch()
    # 1. Vraie journée sur la tablette (iPhone 13) : doublon, sans Z, tests, pourboire, tiroir
    ctx, p, err, dlg = ouvrir(b, ETAT, Z, **pw.devices['iPhone 13'])
    ok(not err, 'erreurs JS ' + str(err))
    ok(not dlg, 'aucune alerte JS (injection) ' + str(dlg))
    ok(p.locator('.bandeau').count() == 0, 'pas de bandeau exemple avec de vraies données')
    codes = p.locator('.carte').evaluate_all('l => l.map(e => e.dataset.code)')
    ok(codes[:2] == ['sans_z','doublon'] or codes[:2] == ['doublon','sans_z'], 'rouges en tête ' + str(codes))
    for c in ['doublon','sans_z','motif_test','tiroir','pourboire']: ok(c in codes, 'alerte ' + c + ' ' + str(codes))
    txt = p.inner_text('#liste')
    ok('Pas de Z depuis le 26/11' in txt, 'titre sans Z')
    ok('87,60 €' in txt and '8760' not in txt, 'centimes de la caisse affichés en euros')
    ok('2,80' not in txt and '280,00' not in txt, 'petit offert de 2,80 € : aucune alerte (pas lu comme 280 €)')
    ok('20:00:00 puis à 20:00:30' in txt, 'heures avec secondes (même minute) : ' + txt[:300])
    ok('INT-T-002' in txt, 'numéro du 2e ticket')
    ok('<img' in txt and p.locator('#liste img').count() == 0, 'table piégée affichée en texte, aucune balise')
    ok(p.locator('#liste b, #liste script').count() == 0, 'nom piégé neutralisé')
    ok([x.strip() for x in p.locator('.pastille b').all_inner_texts()] == ['2','2','1'], 'pastilles ' + str(p.locator('.pastille b').all_inner_texts()))
    ok('3 tickets' in p.inner_text('#chiffres') and '195,20 €' in p.inner_text('#chiffres'), 'chiffres ' + p.inner_text('#chiffres'))
    d = deborde(p); ok(not d['bad'] and d['sw'] <= d['W'], 'débordement iPhone ' + str(d))
    for bt in p.locator('button, summary').all():
        if bt.is_visible(): bb = bt.bounding_box(); ok(bb['height'] >= 44, 'zone tactile %s' % bb)
    p.screenshot(path=os.path.join(ICI, 'capture-telephone.png'))
    # lecture seule : la journée de la caisse n'est pas touchée
    avant = json.dumps(ETAT)
    ok(p.evaluate('localStorage.getItem("phx_caisse_v2")') == avant, 'phx_caisse_v2 inchangé (lecture seule)')
    # une 2e tablette encaisse pendant que la page est ouverte : rechargée, la page voit le nouveau ticket
    p.evaluate('(() => { const s = JSON.parse(localStorage.getItem("phx_caisse_v2")); s.ventes.push({no:"INT-U-001", ts:%d, jour:"2026-11-26", table:"T8", total:4500, lignes:[], paiements:[{mode:"carte",montant:4500}]}); localStorage.setItem("phx_caisse_v2", JSON.stringify(s)); })()' % (T0 + 4*H))
    p.reload(); p.wait_for_selector('.pastille')
    ok('4 tickets' in p.inner_text('#chiffres'), 'ticket d\'une autre tablette pris en compte ' + p.inner_text('#chiffres'))
    # détail dépliable
    det = p.locator('.carte[data-code=motif_test] details')
    ok(det.count() == 1, 'détail motif test présent')
    det.locator('summary').tap(); ok('Plat B' in det.inner_text(), 'détail déplié')
    # 2. Langues : ES, EN, NL puis retour FR, gardée au rechargement
    attendus = {'ES':'¿Ticket cobrado dos veces?','EN':'Bill charged twice?','NL':'Ticket twee keer afgerekend?','FR':'Ticket encaissé deux fois ?'}
    for lg, t in attendus.items():
        p.locator('#langs button', has_text=lg).tap()
        ok(t in p.inner_text('#liste'), 'langue ' + lg)
        ok(p.locator('#langs button.on').inner_text() == lg and p.locator('#langs button[aria-pressed=true]').count() == 1, 'bouton langue actif ' + lg)
        d = deborde(p); ok(not d['bad'], 'débordement ' + lg + str(d))
    p.locator("#langs button", has_text="NL").tap(); p.wait_for_selector("#langs button.on:has-text('NL')"); p.reload(); p.wait_for_selector(".pastille")
    ok('Kassacontrole' in p.inner_text('h1'), 'langue gardée au rechargement')
    p.locator('#langs button', has_text='FR').tap()
    # 3. Z gardé sur la tablette : source sélectionnable, pas d'alerte « sans Z » pour un jour clôturé
    ok(p.locator('#sources button').count() == 2, 'sources ' + str(p.locator('#sources button').all_inner_texts()))
    p.locator('#sources button', has_text='Z4').tap()
    codes = p.locator('.carte').evaluate_all('l => l.map(e => e.dataset.code)')
    ok(codes == ['gros_geste','part_gestes'], 'Z4 (ouvert le 22, clos le 24) : pas de « Pas de Z », gros offert et part des gestes (30 %) ' + str(codes))
    ok('Offert de 35,90 €' in p.inner_text('#liste') and '120,00 €' in p.inner_text('#chiffres'), 'Z4 : montants en euros ' + p.inner_text('#chiffres'))
    ok('Z4 du 24/11' in p.inner_text('#sources'), 'libellé du Z')
    ctx.close()
    # 3b. Téléphone réglé en espagnol -> page en espagnol
    ctx, p, err, dlg = ouvrir(b, ETAT, locale='es-ES')
    ok('Control de caja' in p.inner_text('h1') and 'Sin Z desde el 26/11' in p.inner_text('#liste'), 'langue du téléphone ES')
    ctx.close()
    # 4. Aucune donnée -> exemple + bandeau ; 320 px en sombre
    ctx, p, err, dlg = ouvrir(b, viewport={'width':320,'height':640}, color_scheme='dark')
    ok(not err, 'erreurs JS exemple ' + str(err))
    ok('Exemple' in p.inner_text('#bandeau'), 'bandeau exemple')
    ok(p.locator('.carte').count() >= 5, 'cartes exemple')
    d = deborde(p); ok(not d['bad'] and d['sw'] <= d['W'], 'débordement 320 sombre ' + str(d))
    fond = p.evaluate("getComputedStyle(document.body).backgroundColor"); ok(fond == 'rgb(16, 34, 46)', 'fond sombre ' + fond)
    ctx.close()
    # 5. Journée propre -> « Rien d'anormal »
    propre = dict(ETAT, ventes=[ETAT['ventes'][0]], journal=[], jour='2026-12-01', ouvertA=ts('2026-12-01T12:00:00+01:00'))
    propre['ventes'] = [dict(ETAT['ventes'][0], jour='2026-12-01', ts=ts('2026-12-01T14:00:00+01:00'))]
    ctx, p, err, dlg = ouvrir(b, propre)
    ok('Rien d\'anormal' in p.inner_text('#liste'), 'journée propre')
    ctx.close()
    # 6. localStorage bloqué (navigation privée stricte) -> exemple, pas de plantage
    ctx, p, err, dlg = ouvrir(b, init='Object.defineProperty(window, "localStorage", {get(){ throw new Error("bloqué"); }});')
    ok(not err, 'localStorage bloqué sans erreur ' + str(err))
    ok('Exemple' in p.inner_text('#bandeau'), 'exemple si stockage bloqué')
    ctx.close()
    # 7. Données corrompues -> message + exemple
    ctx, p, err, dlg = ouvrir(b, init='localStorage.setItem("phx_caisse_v2", "{pas du json");')
    ok(not err and 'illisibles' in p.inner_text('#bandeau'), 'données corrompues signalées ' + p.inner_text('#bandeau'))
    ctx.close()
    # 8. ?exemple=1 force l'exemple même avec des données
    ctx, p, err, dlg = ouvrir(b, ETAT, query='?exemple=1')
    ok('Exemple' in p.inner_text('#bandeau'), '?exemple=1')
    p.screenshot(path=os.path.join(ICI, 'capture-anomalies.png'), full_page=True)
    ctx.close()
    b.close()
print('%d vérifications, %d échec(s)' % (n, ko))
raise SystemExit(1 if ko else 0)
