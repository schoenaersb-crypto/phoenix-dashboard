# python3 labo/epuise-auto/e2e-epuise.py — parcours réel dans caisse.html (Playwright), horloge et fuseau de Madrid fixés.
# Aucun appel ne sort : le moteur est remplacé par une réponse locale. SANS=1 : témoin sans le script.
# DEUX=1 : ajoute le parcours deux tablettes avec le vrai Phoenix Relais (relais/relais-source.js).
import asyncio, datetime, json, os, shutil, socket, subprocess, tempfile
from playwright.async_api import async_playwright
ICI = os.path.dirname(os.path.abspath(__file__)); RACINE = os.path.abspath(os.path.join(ICI, '..', '..'))
SCRIPT = os.path.join(ICI, 'epuise-auto.js'); AVEC = not os.environ.get('SANS'); OK = []
TZ = datetime.timezone(datetime.timedelta(hours=1))        # Madrid en décembre (CET)
def h(j, hh, mm=0): return datetime.datetime(2026, 12, j, hh, mm, tzinfo=TZ)
def ok(c, m):
    assert c, m; OK.append(m); print('  ✓', m, flush=True)

async def moteur(ctx):
    async def rep(route):
        try: c = json.loads(route.request.post_data or '{}')
        except Exception: c = {}
        r = {'ok': True}
        if c.get('action') == 'caisse_profils': r['noms'] = ['Test']
        if c.get('action') == 'caisse_login': r['prenom'] = 'Test'
        await route.fulfill(status=200, body=json.dumps(r), headers={'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*'})
    await ctx.route('https://**', lambda r: r.abort())
    await ctx.route('https://script.google.com/**', rep)
    async def fichier(route):
        if route.request.url.split('?')[0].endswith('/caisse.html'): await route.fulfill(path=os.path.join(RACINE, 'caisse.html'), content_type='text/html; charset=utf-8')
        else: await route.fulfill(status=404, body='')
    await ctx.route('https://caisse.test/**', fichier)

async def ouvre(b, quand, url='https://caisse.test/caisse.html', vw=820, vh=1180, lg='fr', sombre=False, ctx=None, lettre='A', ajoute=True):
    if ctx is None:
        ctx = await b.new_context(viewport={'width': vw, 'height': vh}, timezone_id='Europe/Madrid', color_scheme='dark' if sombre else 'light', has_touch=vw < 500)
        await ctx.add_init_script("window.__phxSansImpression=true; window.print=()=>{}; if(!localStorage.getItem('phx_caisse_lg')) localStorage.setItem('phx_caisse_lg','%s'); localStorage.setItem('phx_appareil','%s')" % (lg, lettre))
        await moteur(ctx)
    pg = await ctx.new_page(); pg.errs = []
    pg.on('pageerror', lambda e: pg.errs.append(str(e)))
    await pg.clock.set_system_time(quand)
    await pg.goto(url); await pg.wait_for_timeout(1300)
    await pg.evaluate("localStorage.setItem('phx_imp_auto','0')")
    if await pg.locator('#lgQui button[data-qui="Test"]').count():
        await pg.click('#lgQui button[data-qui="Test"]')
        for d in '1234': await pg.click(f'#lgPave button[data-num="{d}"]')
        await pg.click('#lgPave button[data-num="ok"]'); await pg.wait_for_timeout(800)
    if AVEC and ajoute: await pg.add_script_tag(path=SCRIPT)
    return ctx, pg

SIMPLE = "p=>!(p.mods||[]).length && !(p.ret||[]).length && !p.duo && p.cat!=='Menus' && !p.libre && p.prix>0 && D.serv[p.cat]==='plat'"
async def produit(pg, rang=0): return await pg.evaluate(f"(()=>{{const p=D.produits.filter({SIMPLE})[{rang}]; return [p.id,p.nom,p.cat]}})()")

async def marque_epuise(pg, nom, pid):
    """Le vrai geste : moi ▸ Dispo du jour ▸ chercher ▸ Épuisé."""
    await pg.evaluate("feuilleMoi()"); await pg.wait_for_timeout(200); await pg.click('#btnDispo'); await pg.wait_for_timeout(200)
    await pg.fill('#dispoQ', nom); await pg.click('#dispoCherche'); await pg.wait_for_timeout(200)
    await pg.click(f'#pan [data-dep="{pid}"] >> nth=0'); await pg.wait_for_timeout(300)
    await pg.evaluate("fermerFeuille()"); await pg.wait_for_timeout(200)

async def essaie_ajouter(pg, pid, cat):
    """Ouvre une table, appuie sur le produit. Rend True si une ligne est ajoutée, False si la caisse dit « épuisé »."""
    J = pg.evaluate
    ref = await J("D.plan.tables.filter(t=>t.places>0)[3].ref")
    await J("aller('plan')"); await pg.click(f'button[data-ref="{ref}"]'); await pg.wait_for_timeout(200)
    if await pg.locator('#okTable:visible').count(): await pg.click('#okTable'); await pg.wait_for_timeout(200)
    avant = await J("r=>(S.tables[r]&&S.tables[r].lignes||[]).length", ref)
    await pg.click('#btnAjouter'); await pg.wait_for_timeout(200)
    await J("c=>[...document.querySelectorAll('button[data-cat]')].find(b=>b.dataset.cat===c).click()", cat); await pg.wait_for_timeout(150)
    await J("p=>document.querySelector('button[data-prod=\"'+p+'\"]').click()", pid); await pg.wait_for_timeout(250)
    refuse = await pg.locator(f'#pan [data-rupt-off="{pid}"]').count() > 0
    if await pg.locator('#okProd:visible').count(): await pg.click('#okProd'); await pg.wait_for_timeout(150)
    apres = await J("r=>(S.tables[r]&&S.tables[r].lignes||[]).length", ref)
    await J("fermerFeuille(); aller('plan')")
    return (apres > avant) and not refuse

async def avance(pg, quand, attendre=False):
    await pg.clock.set_system_time(quand)
    if attendre: await pg.wait_for_timeout(31500)      # la vraie horloge du script (toutes les 30 s)
    elif AVEC: await pg.evaluate("PHX_EPUISE_AUTO.tour()")
    await pg.wait_for_timeout(300)

def relais(inclus=False):
    s = socket.socket(); s.bind(('127.0.0.1', 0)); port = s.getsockname()[1]; s.close(); d = tempfile.mkdtemp()
    src = open(RACINE + '/relais/relais-source.js', encoding='utf8').read().replace('__TABLES__', open(RACINE + '/relais/tables.js', encoding='utf8').read(), 1)
    src = src.replace('https://schoenaersb-crypto.github.io/phoenix-dashboard/', 'https://127.0.0.1:9/')      # jamais la caisse en ligne
    open(d + '/relais.js', 'w', encoding='utf8').write(src)
    ko = {'ip': '127.0.0.1', 'port': 9}; json.dump({'port': port, 'imprimantes': {'cuisine': ko, 'bar': ko, 'caisse': {'alias': 'bar'}}}, open(d + '/config.json', 'w'))
    for f in ('caisse.html', 'lunch.json', 'degustation.json'): shutil.copy(RACINE + '/' + f, d)
    if inclus:   # le script recopié à la fin de la page, comme une fois intégré (« LABO INTÉGRÉ »)
        c = open(d + '/caisse.html', encoding='utf8').read(); i = c.rindex('</body>')
        open(d + '/caisse.html', 'w', encoding='utf8').write(c[:i] + '<script>\n' + open(SCRIPT, encoding='utf8').read() + '\n</script>\n' + c[i:])
    return subprocess.Popen(['node', 'relais.js'], cwd=d, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL), f'http://localhost:{port}/caisse.html'

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        # 1. Une tablette : épuisé mardi soir, journée NON clôturée
        ctx, pg = await ouvre(b, h(22, 20, 0))
        pid, nom, cat = await produit(pg)
        await marque_epuise(pg, nom, pid)
        ok(await pg.evaluate("p=>estEpuise(p)", pid), f'« {nom} » marqué épuisé par le vrai geste (Dispo du jour)')
        ok(not await essaie_ajouter(pg, pid, cat), 'mardi 20 h : la caisse refuse de le vendre')
        for quand, quoi in ((h(22, 23, 30), 'mardi 23 h 30'), (h(23, 4, 59), 'mercredi 4 h 59 (avant la coupure de 5 h)')):
            await avance(pg, quand); ok(await pg.evaluate("p=>estEpuise(p)", pid), f'{quoi} : toujours épuisé (même service)')
        await avance(pg, h(23, 5, 1), attendre=True)
        if not AVEC:
            ok(await pg.evaluate("p=>estEpuise(p)", pid), 'TÉMOIN sans le script : le lendemain, toujours épuisé (défaut actuel)')
            ok(not await essaie_ajouter(pg, pid, cat), 'TÉMOIN : le lendemain, la caisse refuse encore de le vendre')
            print(f'{len(OK)} vérifications (témoin)'); await b.close(); return
        ok(not await pg.evaluate("p=>estEpuise(p)", pid), 'lendemain 5 h 01 : remis en vente tout seul (horloge du script, sans appel de test)')
        ok(await pg.evaluate("S.journal.some(e=>e.type==='dispo' && e.qui==='Caisse (auto)' && /dispo \\(nouveau jour\\)/.test(e.detail))"), 'journal : « dispo (nouveau jour) » signé « Caisse (auto) », comme le bouton Dispo')
        ok(await essaie_ajouter(pg, pid, cat), 'le produit se vend de nouveau (ligne ajoutée à la table)')
        ok(await pg.evaluate("S.ventes.length===0 && !S.journal.some(e=>e.type==='z')"), 'sans Z ni vente : rien d’autre n’a changé dans la journée')
        # nouvel épuisé le jour même : gardé
        pid2, nom2, cat2 = await produit(pg, 1)
        await marque_epuise(pg, nom2, pid2); await avance(pg, h(23, 22, 0))
        ok(await pg.evaluate("p=>estEpuise(p)", pid2), 'épuisé marqué le jour même : jamais effacé dans la soirée')
        # compteur « il en reste »
        await pg.evaluate("p=>{S.rupture[p]={n:2}; sauve()}", pid); await pg.wait_for_timeout(300); await avance(pg, h(23, 23, 0))
        ok(await pg.evaluate("p=>!!S.rupture[p]", pid), 'compteur « il en reste 2 » gardé pendant le service')
        # rechargement le lendemain (tablette rallumée) : la mémoire du jour survit
        await pg.close(); _, pg = await ouvre(b, h(24, 11, 0), ctx=ctx)
        ok(not await pg.evaluate("p=>!!S.rupture[p]", pid) and not await pg.evaluate("p=>estEpuise(p)", pid2), 'tablette rallumée le lendemain : épuisé et compteur de la veille effacés dès l’ouverture')
        ok(await pg.locator('text=remis en vente').count() >= 1, 'message affiché : « Nouveau jour : … remis en vente »')
        # feuille ouverte pendant le changement de jour : rien n'est redessiné, pas d'erreur
        await marque_epuise(pg, nom, pid); await pg.evaluate("feuilleMoi()"); await pg.click('#btnDispo'); await pg.fill('#dispoQ', 'saisie en cours')
        await avance(pg, h(25, 12, 0))
        ok(await pg.input_value('#dispoQ') == 'saisie en cours' and not await pg.evaluate("p=>estEpuise(p)", pid), 'saisie en cours : le texte tapé reste, l’épuisé est quand même levé')
        await pg.evaluate("fermerFeuille()")
        await pg.add_script_tag(path=SCRIPT)
        ok(await pg.evaluate("typeof PHX_EPUISE_AUTO.tour") == 'function', 'script chargé deux fois : aucune erreur')
        ok(not pg.errs, 'aucune erreur JavaScript' + (f' ({pg.errs})' if pg.errs else ''))
        await ctx.close()
        # 2. langues et petits écrans : le message tient dans l'écran
        for lg, vw, vh, sombre, mot in (('es', 390, 844, False, 'a la venta'), ('pt', 390, 844, False, 'à venda'), ('ar', 390, 844, False, 'للبيع'), ('fr', 320, 640, True, 'remis en vente')):
            c2, q = await ouvre(b, h(22, 20, 0), vw=vw, vh=vh, lg=lg, sombre=sombre)
            pq, nq, _ = await produit(q); await q.evaluate("p=>{S.rupture[p]=1; sauve()}", pq); await avance(q, h(22, 21))
            await avance(q, h(23, 12)); t = q.locator(f'div:text-matches("{mot}")').last
            ok(await t.count() == 1, f'{lg} {vw} px{" sombre" if sombre else ""} : message dans la langue de la caisse')
            bx = await t.bounding_box(); ok(bx and bx['x'] >= 0 and bx['x'] + bx['width'] <= vw + 1, f'{lg} {vw} px : le message tient dans l’écran')
            if vw == 320: await q.screenshot(path=os.path.join(ICI, 'capture-telephone.png'))
            await c2.close()
        # 3. stockage du téléphone bloqué : la caisse marche, rien n'est effacé au hasard
        c3, q = await ouvre(b, h(22, 20, 0)); pq, _, _ = await produit(q)
        await q.evaluate("p=>{S.rupture[p]=1; Storage.prototype.setItem=function(){throw new Error('bloqué')}}", pq); await avance(q, h(23, 12))
        ok(await q.evaluate("p=>estEpuise(p)", pq) and not q.errs, 'mémoire bloquée : aucune erreur, l’épuisé reste (sens sûr)')
        await c3.close()
        # 4. deux tablettes avec le vrai relais
        if os.environ.get('DEUX', '1') == '1':
            proc, url = relais(); await asyncio.sleep(1.5)
            try:
                ca, A = await ouvre(b, h(22, 20, 0), url=url, lettre='A'); cb, B = await ouvre(b, h(22, 20, 0), url=url, lettre='B')
                pid, nom, cat = await produit(A); await marque_epuise(A, nom, pid); await B.wait_for_timeout(3500)
                ok(await B.evaluate("p=>estEpuise(p)", pid), 'relais : l’épuisé marqué sur A est vu sur B')
                await avance(B, h(22, 21)); await avance(A, h(22, 21))
                # mercredi : B change de jour la première ; A est encore « hier » (horloge en retard ou en veille)
                await avance(B, h(23, 11)); await A.wait_for_timeout(4000); await B.wait_for_timeout(1000)
                ok(not await A.evaluate("p=>estEpuise(p)", pid) and not await B.evaluate("p=>estEpuise(p)", pid), 'B lève l’épuisé au nouveau jour : levé aussi sur A par le relais')
                await avance(A, h(23, 11)); await asyncio.sleep(5)
                ok(not await A.evaluate("p=>estEpuise(p)", pid) and not await B.evaluate("p=>estEpuise(p)", pid), 'il ne revient pas 5 s plus tard (aucune vieille copie)')
                pid2, nom2, _ = await produit(A, 1); await marque_epuise(A, nom2, pid2); await B.wait_for_timeout(3500)
                await avance(B, h(23, 23)); await avance(A, h(23, 23)); await asyncio.sleep(4)
                ok(await A.evaluate("p=>estEpuise(p)", pid2) and await B.evaluate("p=>estEpuise(p)", pid2), 'nouvel épuisé du jour sur A : B ne l’efface pas')
                ok(not A.errs and not B.errs, 'deux tablettes : aucune erreur JavaScript')
                await A.screenshot(path=os.path.join(ICI, 'capture-tablette.png'))
            finally:
                proc.kill()
            # 5. script inclus dans la page : une tablette rallumée avec sa vieille copie n'efface pas l'épuisé du jour marqué ailleurs
            proc, url = relais(inclus=True); await asyncio.sleep(1.5)
            try:
                ca, A = await ouvre(b, h(22, 20, 0), url=url, lettre='A', ajoute=False); cb, B = await ouvre(b, h(22, 20, 0), url=url, lettre='B', ajoute=False)
                ok(await A.evaluate("typeof PHX_EPUISE_AUTO.tour") == 'function', 'script inclus dans la page servie par le relais')
                pid, nom, _ = await produit(A); await marque_epuise(A, nom, pid); await B.wait_for_timeout(3500)
                ok(await B.evaluate("p=>estEpuise(p)", pid), 'mardi : épuisé de A vu sur B')
                await A.close()                                   # A éteinte, sa mémoire reste sur la tablette
                await avance(B, h(23, 10, 30)); pid2, nom2, _ = await produit(B, 1); await marque_epuise(B, nom2, pid2); await B.wait_for_timeout(3000)
                ok(not await B.evaluate("p=>estEpuise(p)", pid) and await B.evaluate("p=>estEpuise(p)", pid2), 'mercredi : B lève l’épuisé de la veille et marque un nouvel épuisé')
                _, A = await ouvre(b, h(23, 12, 0), url=url, ctx=ca, ajoute=False); await A.wait_for_timeout(6000); await B.wait_for_timeout(3000)
                ok(await A.evaluate("p=>estEpuise(p)", pid2) and await B.evaluate("p=>estEpuise(p)", pid2), 'A rallumée avec sa vieille copie : l’épuisé du jour marqué sur B reste épuisé partout')
                ok(not await A.evaluate("p=>estEpuise(p)", pid) and not await B.evaluate("p=>estEpuise(p)", pid), 'et celui de la veille reste levé partout')
                ok(await B.evaluate("S.journal.filter(e=>/dispo \\(nouveau jour\\)/.test(e.detail)).every(e=>e.qui==='Caisse (auto)')"), 'journal : levée signée « Caisse (auto) », pas le serveur connecté')
                ok(not A.errs and not B.errs, 'script inclus, deux tablettes : aucune erreur JavaScript')
            finally:
                proc.kill()
        await b.close()
    print(f'{len(OK)} vérifications vertes')
asyncio.run(main())
