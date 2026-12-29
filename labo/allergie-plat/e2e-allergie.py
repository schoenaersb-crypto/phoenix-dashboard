# python3 labo/allergie-plat/e2e-allergie.py — parcours réel dans caisse.html (Playwright), aucun appel ne sort.
# SANS=1 : témoin sans le script. CAPTURES=1 : refait les captures. CAISSE_HTML=<autre caisse.html> pour une autre version.
import asyncio, json, os
from playwright.async_api import async_playwright
ICI = os.path.dirname(os.path.abspath(__file__)); RACINE = os.path.abspath(os.path.join(ICI, '..', '..'))
SCRIPT = os.path.join(ICI, 'allergie.js'); AVEC = not os.environ.get('SANS'); URL = 'https://caisse.test/caisse.html'
OK = []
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
        f = os.environ.get('CAISSE_HTML') or os.path.join(RACINE, 'caisse.html')
        if route.request.url.split('?')[0].endswith('/caisse.html'): await route.fulfill(path=f, content_type='text/html; charset=utf-8')
        else: await route.fulfill(status=404, body='')
    await ctx.route('https://caisse.test/**', fichier)

async def page(b, vw=820, vh=1180, lg='fr', sombre=False, avec=AVEC, touch=False):
    ctx = await b.new_context(viewport={'width': vw, 'height': vh}, color_scheme='dark' if sombre else 'light', device_scale_factor=2 if os.environ.get('CAPTURES') else 1, has_touch=touch)
    await ctx.add_init_script("window.__phxSansImpression=true; window.print=()=>{}; localStorage.setItem('phx_caisse_lg','%s'); localStorage.setItem('phx_appareil','A')" % lg)
    await moteur(ctx)
    pg = await ctx.new_page(); pg.errs = []
    pg.on('pageerror', lambda e: pg.errs.append(str(e)))
    await pg.goto(URL); await pg.wait_for_timeout(1300)
    await pg.evaluate("localStorage.setItem('phx_imp_auto','0')")
    await pg.click('#lgQui button[data-qui="Test"]')
    for d in '1234': await pg.click(f'#lgPave button[data-num="{d}"]')
    await pg.click('#lgPave button[data-num="ok"]'); await pg.wait_for_timeout(800)
    if avec: await pg.add_script_tag(path=SCRIPT)
    return ctx, pg

async def ouvre_table(pg, i=2):
    J = pg.evaluate
    ref = await J(f"D.plan.tables.filter(t=>t.places>0)[{i}].ref")
    await J("aller('plan')"); await pg.click(f'button[data-ref="{ref}"]'); await pg.wait_for_timeout(200)
    if await pg.locator('#okTable:visible').count(): await pg.click('#okTable'); await pg.wait_for_timeout(200)
    return ref

async def feuille_plat(pg, avec_retraits=True):
    """Ouvre la fenêtre d'un vrai plat de cuisine (avec retraits possibles si demandé), par les vrais boutons."""
    J = pg.evaluate
    cond = "p=>p.dest==='cuisine' && !p.deg && !p.libre && p.prix>0 && p.cat!=='Menus' && !(p.mods||[]).some(m=>(D.mods[m]||{}).obl)" + (" && (p.ret||[]).length" if avec_retraits else " && !(p.ret||[]).length")
    pid, cat = await J(f"(()=>{{const p=D.produits.find({cond}); return [p.id,p.cat]}})()")
    await pg.click('#btnAjouter'); await pg.wait_for_timeout(200)
    await J("c=>[...document.querySelectorAll('button[data-cat]')].find(b=>b.dataset.cat===c).click()", cat); await pg.wait_for_timeout(150)
    await J("p=>document.querySelector('button[data-prod=\"'+p+'\"]').click()", pid); await pg.wait_for_timeout(200)
    return pid

async def deborde(pg):
    return await pg.evaluate("[...document.querySelectorAll('#pan *')].filter(e=>{const r=e.getBoundingClientRect(); return r.width && (r.right>innerWidth+1||r.left<-1)}).length")

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx, pg = await page(b); J = pg.evaluate
        ref = await ouvre_table(pg)
        pid = await feuille_plat(pg)
        if not AVEC:
            ok(await pg.locator('#algPlat').count() == 0, 'témoin : aucune case allergie sans le script')
            ok(await J("typeof PHX_ALG_PLAT") == 'undefined', 'témoin : caisse inchangée')
            print(f'OK témoin {len(OK)}'); await b.close(); return
        # 1. Fenêtre du plat : fermé par défaut, une seule ligne
        ok(await pg.locator('#algPlat [data-algouvre]').count() == 1 and await pg.locator('[data-algp]').count() == 0, 'fenêtre du plat : une seule ligne « Allergie sur ce plat ▸ » (fermée)')
        await pg.fill('#noteLibre', 'bien cuit')
        await pg.click('[data-algouvre]'); await pg.wait_for_timeout(150)
        ok(await pg.locator('#algPlat [data-algp]').count() == 14, 'un appui l’ouvre : 14 allergènes')
        ok(await pg.input_value('#noteLibre') == 'bien cuit', 'ouvrir le bloc ne perd pas la précision')
        ok(await J("(()=>{const a=document.getElementById('algPlat'), o=document.getElementById('okProd'); return !!(a.compareDocumentPosition(o) & 4)})()"), 'le bloc est au-dessus du bouton Ajouter')
        await pg.fill('#noteLibre', 'bien cuit')
        ret = await J("document.querySelector('[data-ret]') && document.querySelector('[data-ret]').dataset.ret")
        if ret: await pg.click(f'[data-ret="{ret}"]'); await pg.wait_for_timeout(100)
        await pg.click('[data-algp="fruits_coque"]'); await pg.click('[data-algp="gluten"]'); await pg.wait_for_timeout(100)
        ok(await pg.locator('[data-algp].on').count() == 2, 'deux appuis = deux allergènes cochés')
        ok(await pg.input_value('#noteLibre') == 'bien cuit', 'la précision tapée n’est pas perdue')
        await pg.click('[data-algp="gluten"]'); await pg.click('[data-algp="gluten"]'); await pg.wait_for_timeout(100)
        ok(await pg.locator('[data-algp].on').count() == 2, 'cocher / décocher : pas de doublon')
        await pg.click('#okProd'); await pg.wait_for_timeout(250)
        await J(f"TREF='{ref}'; aller('table')"); await pg.wait_for_timeout(200)
        l1 = await J(f"S.tables['{ref}'].lignes.slice(-1)[0]")
        ok(l1['alg'] == ['gluten', 'fruits_coque'] and l1['note'] == 'bien cuit', 'la ligne garde ses allergènes et sa précision')
        txt = await pg.inner_text('#cmdListe')
        ok('ALLERGIE : gluten, fruits à coque' in txt, 'en salle : « ALLERGIE : gluten, fruits à coque » sous le plat')
        ok(await J("[...document.querySelectorAll('#cmdListe .o.ret')].some(e=>e.textContent.startsWith('ALLERGIE'))"), 'en salle : en rouge (style des retraits)')
        # 2. Un second plat sans allergie
        await feuille_plat(pg, avec_retraits=False); await pg.click('#okProd'); await pg.wait_for_timeout(250)
        await J(f"TREF='{ref}'; aller('table')")
        l2 = await J(f"S.tables['{ref}'].lignes.slice(-1)[0]")
        ok('alg' not in l2, 'second plat sans allergie : rien de posé')
        tot_avant = await J(f"totalTable('{ref}')")
        # 3. Envoyer
        await pg.click('#btnEnvoyer'); await pg.wait_for_timeout(500)
        k = await J(f"S.tickets.find(k=>k.table==='{ref}' && k.dest==='cuisine' && !k.annonce)")
        lk = [x for x in k['lignes'] if x['lid'] == l1['id']][0]; lk2 = [x for x in k['lignes'] if x['lid'] == l2['id']][0]
        ok(lk['opt']['r'].startswith('ALLERGIE : gluten, fruits à coque'), 'bon cuisine : allergie sur la bonne assiette')
        ok('ALLERGIE' not in (lk2['opt']['r'] or ''), 'bon cuisine : l’autre assiette n’a rien')
        papier = await J("k=>texteCuisine(k).map(pourImprimante).join('\\n')", k)
        ok('! ALLERGIE : GLUTEN, FRUITS À COQUE' in papier, 'papier : « ! ALLERGIE : GLUTEN, FRUITS À COQUE » (cp858, accents gardés)')
        ok(papier.count('ALLERGIE') == 1, 'papier : une seule mention, sous le bon plat')
        await J("ECRAN='cuisine'; aller('ecran')"); await pg.wait_for_timeout(300)
        ok(await J("[...document.querySelectorAll('em.ret')].some(e=>e.textContent.startsWith('ALLERGIE : gluten'))"), 'écran cuisine : allergie en rouge sous le plat')
        ok(await J(f"totalTable('{ref}')") == tot_avant, 'addition inchangée (aucun prix touché)')
        ok(await J(f"!S.tables['{ref}'].lignes.some(l=>l.alg && l.algEnv!==l.alg.join(','))"), 'Envoyer : la caisse sait que la cuisine connaît l’allergie')
        await J(f"TREF='{ref}'; aller('table')"); await pg.wait_for_timeout(150)
        ok(await pg.locator('[data-alg-rappel]').count() == 0, 'plat parti avec son allergie : aucun faux rappel')
        await pg.click(f'[data-lig="{l1["id"]}"]'); await pg.wait_for_timeout(200)
        ok(await pg.locator('#pan [data-algenv]').count() == 0, 'plat parti avec son allergie : pas de doublon proposé')
        await J("fermerFeuille()")
        await J(f"ADD={{mode:'tout', sel:{{}}, parts:0, base:0, partsPayees:0}}; TREF='{ref}'; aller('add')"); await pg.wait_for_timeout(250)
        ok('ALLERGIE' not in await pg.inner_text('body'), 'addition à l’écran : jamais l’allergie (donnée de santé)')
        ok('ALLERGIE' not in await J(f"texteNote(S.tables['{ref}']).join('\\n')"), 'note imprimée pour le client : jamais l’allergie')
        # 4. Allergie apprise après l'envoi, sur le second plat
        await J(f"TREF='{ref}'; aller('table')"); await pg.wait_for_timeout(200)
        sv2 = await J(f"S.tables['{ref}'].lignes.find(l=>l.id==='{l2['id']}').service")
        if await J(f"S.tables['{ref}'].lignes.find(l=>l.id==='{l2['id']}').etat") == 'attente':
            await pg.click(f'[data-marche="{sv2}"]'); await pg.wait_for_timeout(300)
            if await pg.locator('#pan [data-sur]').count() or await pg.locator('#sheet.on').count(): await J("fermerFeuille()")
        ok(await J(f"S.tables['{ref}'].lignes.find(l=>l.id==='{l2['id']}').etat") == 'lance', 'le second plat est lancé (« Faire marcher »)')
        await pg.click(f'[data-lig="{l2["id"]}"]'); await pg.wait_for_timeout(200)
        ok(await pg.locator('[data-algl]').count() == 0 and await pg.locator('[data-algouvre]').count() == 1, '« Modifier » : bloc fermé tant que rien n’est coché')
        await pg.click('[data-algouvre]'); await pg.wait_for_timeout(150)
        ok(await pg.locator('#algPlat [data-algl]').count() == 14, '« Modifier » : un appui l’ouvre, 14 allergènes')
        ok(await pg.locator('#pan [data-algenv]').count() == 0, 'rien coché : pas de bouton cuisine')
        nb_k = await J("S.tickets.length")
        await pg.click('[data-algl="lait"]'); await pg.wait_for_timeout(200)
        ok(await J(f"S.tables['{ref}'].lignes.find(l=>l.id==='{l2['id']}').alg") == ['lait'], 'allergie posée sur la ligne déjà partie')
        ok(await J("S.tickets.length") == nb_k, 'rien ne part tout seul')
        ok(await pg.locator('#pan [data-algenv]').count() == 1, 'plat déjà parti : bouton « Prévenir la cuisine »')
        await pg.click('#pan [data-algenv]'); await pg.wait_for_timeout(300)
        kn = await J("S.tickets[0]")
        ok(kn['titre'] == 'ALLERGIE' and kn['lignes'][0]['opt']['r'].startswith('ALLERGIE : lait') and kn['dest'] == 'cuisine', 'bon « ALLERGIE » imprimé pour cette assiette')
        ok('lid' not in kn['lignes'][0], 'bon ALLERGIE sans lien « servi » vers le plat')
        await J("fermerFeuille(); ECRAN='cuisine'; aller('ecran')"); await pg.wait_for_timeout(200)
        await J("k=>document.querySelector('[data-fait=\"'+k+'\"]').click()", kn['id']); await pg.wait_for_timeout(200)
        ok(not await J(f"S.tables['{ref}'].lignes.find(l=>l.id==='{l2['id']}').tsServi"), '« ✓ Servi » sur le bon ALLERGIE ne marque pas le plat servi')
        await J(f"TREF='{ref}'; aller('table')"); await pg.wait_for_timeout(150); await pg.click(f'[data-lig="{l2["id"]}"]'); await pg.wait_for_timeout(200)
        ok(await J("S.journal.slice(-1)[0].type") == 'allergie_plat', 'geste noté au journal')
        ok('lait' not in await J("S.journal.slice(-1)[0].detail"), 'journal (envoyé avec le Z) : « allergie transmise », sans nommer l’allergène')
        ok(await pg.locator('#pan [data-algenv]').count() == 0, 'après l’envoi le bouton disparaît')
        await J("fermerFeuille()"); await pg.click(f'[data-lig="{l2["id"]}"]'); await pg.wait_for_timeout(200)
        ok(await pg.locator('#pan [data-algenv]').count() == 0, 'fenêtre rouverte : pas de second envoi proposé')
        ok(await pg.locator('[data-algl="lait"].on').count() == 1, 'fenêtre rouverte : ouverte d’office, « lait » coché')
        await pg.click('[data-algl="lait"]'); await pg.wait_for_timeout(200)
        ok(await pg.locator('#pan [data-algenv]').count() == 1, 'allergie retirée après envoi : la cuisine doit le savoir')
        await pg.click('#pan [data-algenv]'); await pg.wait_for_timeout(300)
        ok((await J("S.tickets[0].lignes[0].opt.r")).startswith('ALLERGIE RETIRÉE'), 'bon « ALLERGIE RETIRÉE »')
        ok(await J("S.tickets[0].titre") == 'ALLERGIE CHANGÉE' and await J(f"S.tickets.filter(k=>!k.fait && /^ALLERGIE/.test(k.titre||'') && k.lignes[0].algLid==='{l2['id']}').length") == 1, 'ancien bon ALLERGIE fermé, le nouveau titré « ALLERGIE CHANGÉE »')
        ok(await pg.locator('[data-algl]').count() == 14, 'décocher le dernier allergène ne referme pas le bloc')
        await J("fermerFeuille()")
        # allergie retirée sur un plat parti par Envoyer (sans « Prévenir ») : la cuisine doit le savoir
        await pg.click(f'[data-lig="{l1["id"]}"]'); await pg.wait_for_timeout(200)
        await pg.click('[data-algl="gluten"]'); await pg.wait_for_timeout(200)
        ok(await pg.locator('#pan [data-algenv]').count() == 1, 'gluten retiré d’un plat parti par Envoyer : bouton « Prévenir »')
        await J("fermerFeuille()"); await J("renderTable()"); await pg.wait_for_timeout(150)
        ok(await pg.locator(f'[data-alg-rappel="{l1["id"]}"]').count() == 1, 'fenêtre fermée sans prévenir : la ligne de la table reste marquée « cuisine pas prévenue »')
        nbk = await J("S.tickets.length")
        await pg.click(f'[data-alg-rappel="{l1["id"]}"] [data-algenv]'); await pg.wait_for_timeout(300)
        rk = await J("S.tickets[0].lignes[0].opt.r")
        ok(await J("S.tickets.length") == nbk + 1 and rk.startswith('ALLERGIE : fruits à coque'), 'depuis la table : un appui envoie le bon « ALLERGIE : fruits à coque » ('+rk+')')
        ok(await J("S.tickets[0].lignes[0].opt.gl.indexOf('« bien cuit »')>=0"), 'bon ALLERGIE : précision et options du plat reprises (on reconnaît l’assiette)')
        ok(await pg.locator('[data-alg-rappel]').count() == 0, 'après l’envoi : le rappel disparaît')
        # 4b. Allergie cochée sur un plat parti, sans « Prévenir », puis « + » : l'assiette d'origine reste à prévenir
        await feuille_plat(pg, avec_retraits=False); await pg.click('#okProd'); await pg.wait_for_timeout(200); await J(f"TREF='{ref}'; aller('table')")
        lp = await J(f"S.tables['{ref}'].lignes.slice(-1)[0].id"); await pg.click('#btnEnvoyer'); await pg.wait_for_timeout(400)
        svp = await J(f"S.tables['{ref}'].lignes.find(l=>l.id==='{lp}').service")
        if await J(f"S.tables['{ref}'].lignes.find(l=>l.id==='{lp}').etat") == 'attente': await pg.click(f'[data-marche="{svp}"]'); await pg.wait_for_timeout(300); await J("fermerFeuille()")
        await pg.click(f'[data-lig="{lp}"]'); await pg.wait_for_timeout(200); await pg.click('[data-algouvre]'); await pg.wait_for_timeout(150)
        await pg.click('[data-algl="arachides"]'); await pg.wait_for_timeout(150)
        await pg.click('#pan [data-lq="+"]'); await pg.wait_for_timeout(300); await J("fermerFeuille(); renderTable()")
        ok(await J(f"S.tables['{ref}'].lignes.find(l=>l.id==='{lp}').qte") == 2, '« + » sur le plat parti : 2 assiettes')
        ok(await pg.locator(f'[data-alg-rappel="{lp}"]').count() == 1, '« + » : l’assiette d’origine reste « cuisine pas prévenue »')
        await pg.click(f'[data-alg-rappel="{lp}"] [data-algenv]'); await pg.wait_for_timeout(300)
        ok(await pg.locator(f'[data-alg-rappel="{lp}"]').count() == 0, '… et un appui prévient la cuisine')
        # 5. Ligne encore en saisie : pas de bouton
        await feuille_plat(pg, avec_retraits=False); await pg.click('#okProd'); await pg.wait_for_timeout(200); await J(f"TREF='{ref}'; aller('table')")
        l3 = await J(f"S.tables['{ref}'].lignes.slice(-1)[0].id")
        await pg.click(f'[data-lig="{l3}"]'); await pg.wait_for_timeout(200); await pg.click('[data-algouvre]'); await pg.wait_for_timeout(150); await pg.click('[data-algl="oeufs"]'); await pg.wait_for_timeout(200)
        ok(await pg.locator('#pan [data-algenv]').count() == 0, 'plat pas encore envoyé : partira avec Envoyer, pas de bouton')
        await J("fermerFeuille()"); await pg.click('#btnEnvoyer'); await pg.wait_for_timeout(400)
        ok(await J(f"S.tickets.find(k=>k.lignes.some(x=>x.lid==='{l3}')).lignes.find(x=>x.lid==='{l3}').opt.r") == 'ALLERGIE : œufs', '… et part avec Envoyer : « ALLERGIE : œufs »')
        ok('ALLERGIE : OEUFS' in await J(f"texteCuisine(S.tickets.find(k=>k.lignes.some(x=>x.lid==='{l3}'))).map(pourImprimante).join('\\n')"), 'papier : « œ » imprimé « OE » (pas de « ? »)')
        # 6. Injection et valeurs abîmées (ligne venue d'une autre tablette)
        await J(f"S.tables['{ref}'].lignes.find(l=>l.id==='{l3}').alg=['<img src=x onerror=window.__pwn=1>','oeufs','oeufs']; renderTable()")
        await pg.wait_for_timeout(200)
        ok(await J("!window.__pwn") and 'ALLERGIE : œufs' in await pg.inner_text('#cmdListe'), 'code inconnu ou piégé : ignoré, rien d’exécuté')
        await J(f"S.tables['{ref}'].lignes.find(l=>l.id==='{l3}').alg='gluten'; renderTable()")
        ok(not pg.errs, 'valeur abîmée : aucune erreur JavaScript')
        await J(f"S.tables['{ref}'].lignes.find(l=>l.id==='{l3}').alg=['oeufs']")
        # 7. Encaisser puis Z : rien ne change
        await J(f"S.tables['{ref}'].lignes.forEach(l=>l.etat='lance')")
        mt = await J(f"resteTable('{ref}')")
        await pg.click('#btnAddition'); await pg.wait_for_timeout(250); await pg.click('[data-paie="carte"]'); await pg.wait_for_timeout(250)
        await J("m=>{CAISSE_SAISIE=(m/100).toFixed(2).replace('.',','); dessineEspeces(m)}", mt)
        await pg.click('[data-okpb]' if await pg.locator('[data-okesp]').count() == 0 else '[data-okesp]'); await pg.wait_for_timeout(400)
        if await pg.locator('#pan [data-sur="encaisse"]').count(): await pg.wait_for_timeout(650); await pg.click('#pan [data-sur="encaisse"]'); await pg.wait_for_timeout(300)
        v = await J("S.ventes.slice(-1)[0]")
        ok(v and v['total'] == mt and not await J(f"!!S.tables['{ref}']"), 'encaissement normal, table fermée, montant exact')
        ok('ALLERGIE' not in json.dumps(v, ensure_ascii=False), 'vente envoyée au classeur : aucune allergie')
        ok('ALLERGIE' not in await J("v=>texteTicket(v).join('\\n')", v), 'ticket client : aucune allergie')
        ok(not pg.errs, 'aucune erreur JavaScript (parcours complet) ' + ';'.join(pg.errs[:2]))
        if os.environ.get('CAPTURES'):
            r2 = await ouvre_table(pg, 3); await feuille_plat(pg); await pg.click('[data-algouvre]'); await pg.wait_for_timeout(150); await pg.click('[data-algp="fruits_coque"]'); await pg.wait_for_timeout(200)
            await pg.screenshot(path=os.path.join(ICI, 'capture-tablette.png'))
        await ctx.close()
        # 7b. Plat mis en attente (« À suivre ») : l'écran cuisine suit ; quantité 2 ; pas d'imprimante
        ctx, pg = await page(b); J = pg.evaluate
        ref = await ouvre_table(pg)
        await feuille_plat(pg, avec_retraits=False); await pg.click('#attProd'); await pg.wait_for_timeout(100)
        await pg.click('[data-algouvre]'); await pg.wait_for_timeout(100); await pg.click('[data-algp="gluten"]'); await pg.click('#okProd'); await pg.wait_for_timeout(200)
        await J(f"TREF='{ref}'; aller('table')"); await pg.click('#btnEnvoyer'); await pg.wait_for_timeout(400)
        la = await J(f"S.tables['{ref}'].lignes[0]")
        ok(la['etat'] == 'attente', 'plat mis en attente (À suivre)')
        ann = "S.tickets.filter(k=>k.annonce && !k.fait).map(k=>k.lignes.map(x=>x.opt.r).join('|')).join('/')"
        ok('ALLERGIE : gluten' in await J(ann), 'écran « À suivre » : allergie affichée')
        await pg.click(f'[data-lig="{la["id"]}"]'); await pg.wait_for_timeout(200)
        ok(await pg.locator('#pan [data-algenv]').count() == 0, 'plat en attente : pas annoncé « déjà parti »')
        await pg.click('[data-algl="gluten"]'); await pg.click('[data-algl="lait"]'); await pg.wait_for_timeout(200); await J("fermerFeuille()")
        a2 = await J(ann)
        ok('ALLERGIE : lait' in a2 and 'gluten' not in a2, 'changement sur un plat en attente : l’écran « À suivre » se met à jour (lait, plus gluten)')
        await feuille_plat(pg, avec_retraits=False); await pg.click('[data-q="+"]'); await pg.wait_for_timeout(100); await pg.click('[data-algouvre]'); await pg.wait_for_timeout(100)
        ok('2 plats' in await pg.inner_text('#algPlat'), 'quantité 2 : « l’allergie vaut pour les 2 » écrit')
        await pg.click('[data-algp="soja"]'); await pg.click('#okProd'); await pg.wait_for_timeout(200)
        await J(f"TREF='{ref}'; aller('table')"); await pg.click('#btnEnvoyer'); await pg.wait_for_timeout(400)
        lq = await J(f"S.tables['{ref}'].lignes.find(l=>l.qte===2).id")
        await pg.click(f'[data-lig="{lq}"]'); await pg.wait_for_timeout(200); await pg.click('[data-algl="lupin"]'); await pg.wait_for_timeout(150)
        await pg.click('#pan [data-algenv]'); await pg.wait_for_timeout(300)
        ok('pas imprimé' in await pg.inner_text('body'), 'sans imprimante : « affiché sur l’écran, pas imprimé : dis-le aussi en cuisine »')
        ok(not pg.errs, 'attente / quantité / sans imprimante : aucune erreur JavaScript')
        await ctx.close()
        # 8. Menu dégustation : pas de bloc (il a sa propre fenêtre)
        ctx, pg = await page(b); J = pg.evaluate
        await ouvre_table(pg)
        deg = await J("(D.produits.find(p=>p.deg)||{}).id")
        if deg:
            await J("p=>ouvrirProduit(p)", deg); await pg.wait_for_timeout(250)
            ok(await pg.locator('#algPlat').count() == 0, 'menu dégustation : pas de bloc ajouté (sa fenêtre reste celle d’avant)')
        # chargé deux fois
        await pg.add_script_tag(path=SCRIPT); await J("fermerFeuille()")
        await feuille_plat(pg); await pg.click('[data-algouvre]'); await pg.wait_for_timeout(150)
        ok(await pg.locator('#algPlat').count() == 1 and await pg.locator('[data-algp]').count() == 14, 'script chargé deux fois : un seul bloc')
        await pg.click('[data-algp="sesame"]'); await pg.wait_for_timeout(100)
        ok(await pg.locator('[data-algp].on').count() == 1, 'script chargé deux fois : un appui = un allergène')
        await ctx.close()
        # 9. Langues de l'équipe, téléphone 390 px, 320 px sombre, tablette
        attendu = {'fr': 'fruits à coque', 'es': 'frutos de cáscara', 'pt': 'frutos de casca rija', 'ar': 'المكسرات'}
        for lg, vw, sombre in [('fr', 820, False), ('es', 390, False), ('pt', 390, False), ('ar', 390, False), ('fr', 320, True)]:
            ctx, pg = await page(b, vw=vw, vh=844 if vw < 500 else 1180, lg=lg, sombre=sombre, touch=vw < 500); J = pg.evaluate

            await ouvre_table(pg); await feuille_plat(pg)
            hb0 = await J("document.getElementById('okProd').getBoundingClientRect().bottom")
            ok(await J("document.getElementById('algPlat').getBoundingClientRect().height") < 70, f'{lg} {vw} px : fermé, le bloc tient sur une ligne')
            if vw == 820: ok(hb0 <= 1180, 'tablette : « Ajouter » reste visible sans défiler')
            if vw < 500: await pg.locator('[data-algouvre]').tap()
            else: await pg.click('[data-algouvre]')
            await pg.wait_for_timeout(150)
            lab = await pg.inner_text('[data-algp="fruits_coque"]')
            ok(lab == attendu[lg], f'{lg} {vw} px : libellé « {lab} »')
            ok(await deborde(pg) == 0, f'{lg} {vw} px{" sombre" if sombre else ""} : rien ne dépasse de l’écran')
            hb = await J("Math.min(...[...document.querySelectorAll('[data-algp]')].map(b=>b.getBoundingClientRect().height))")
            ok(hb >= 34, f'{lg} {vw} px : boutons de {hb:.0f} px de haut (doigt)')
            if touch := vw < 500:
                await pg.locator('[data-algp="lait"]').tap(); await pg.wait_for_timeout(100)
                ok(await pg.locator('[data-algp="lait"].on').count() == 1, f'{lg} {vw} px : un toucher coche')
            if lg == 'fr' and vw == 320 and os.environ.get('CAPTURES'):
                await pg.locator('#algPlat').scroll_into_view_if_needed(); await pg.screenshot(path=os.path.join(ICI, 'capture-telephone.png'))
            ok(not pg.errs, f'{lg} {vw} px : aucune erreur JavaScript')
            await ctx.close()
        await b.close()
    print(f'OK {len(OK)}/{len(OK)}')

asyncio.run(main())
