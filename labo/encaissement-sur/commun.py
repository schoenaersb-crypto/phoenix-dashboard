# Outils communs aux deux parcours. Aucun appel ne sort : le moteur est remplacé par une réponse locale.
import asyncio, json, os
from playwright.async_api import async_playwright
ICI = os.path.dirname(os.path.abspath(__file__))
RACINE = os.path.abspath(os.path.join(ICI, '..', '..'))
SCRIPT = os.path.join(ICI, 'encaissement.js')
OK = []
def ok(c, m):
    assert c, m; OK.append(m); print('  ✓', m, flush=True)

async def moteur(ctx, envois):
    async def rep(route):
        try: c = json.loads(route.request.post_data or '{}')
        except Exception: c = {}
        envois.append(c); a = c.get('action')
        r = {'ok': True}
        if a == 'caisse_profils': r['noms'] = ['Test']
        if a == 'caisse_login': r['prenom'] = 'Test'
        await route.fulfill(status=200, body=json.dumps(r), headers={'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*'})
    await ctx.route('https://**', lambda r: r.abort())
    await ctx.route('https://script.google.com/**', rep)
    # la caisse servie en https comme sur GitHub Pages (en file://, Chromium vide parfois sa mémoire au rechargement)
    async def fichier(route):
        f = os.environ.get('CAISSE_HTML') or os.path.join(RACINE, 'caisse.html')
        if route.request.url.split('?')[0].endswith('/caisse.html'): await route.fulfill(path=f, content_type='text/html; charset=utf-8')
        else: await route.fulfill(status=404, body='')
    await ctx.route('https://caisse.test/**', fichier)

async def page(b, url, vw=820, vh=1180, lg='fr', avec=True, sombre=False, lettre='A'):
    ctx = await b.new_context(viewport={'width': vw, 'height': vh}, color_scheme='dark' if sombre else 'light', device_scale_factor=2)
    await ctx.add_init_script("window.__phxSansImpression=true; window.print=()=>{}; if(!localStorage.getItem('phx_caisse_lg')) localStorage.setItem('phx_caisse_lg','%s'); localStorage.setItem('phx_appareil','%s')" % (lg, lettre))
    envois = []; await moteur(ctx, envois)
    pg = await ctx.new_page(); pg.errs = []; pg.envois = envois
    pg.on('pageerror', lambda e: pg.errs.append(str(e)))
    await pg.goto(url); await pg.wait_for_timeout(1300)
    await pg.evaluate("localStorage.setItem('phx_imp_auto','0')")
    await pg.click('#lgQui button[data-qui="Test"]')
    for d in '1234': await pg.click(f'#lgPave button[data-num="{d}"]')
    await pg.click('#lgPave button[data-num="ok"]'); await pg.wait_for_timeout(800)
    if avec: await pg.add_script_tag(path=SCRIPT)
    return ctx, pg

async def commande(pg, i=2, n=2, rang=0):
    """Ouvre la i-ème table et y met n fois un plat simple. Rend (référence, montant)."""
    J = pg.evaluate
    ref = await J(f"D.plan.tables.filter(t=>t.places>0)[{i}].ref")
    await J("aller('plan')"); await pg.click(f'button[data-ref="{ref}"]'); await pg.wait_for_timeout(200)
    if await pg.locator('#okTable:visible').count(): await pg.click('#okTable'); await pg.wait_for_timeout(200)
    await ajoute(pg, n, rang); await J(f"TREF='{ref}'; aller('table')"); await pg.wait_for_timeout(250)
    return ref, await J(f"resteTable('{ref}')")

async def ajoute(pg, n=1, rang=0):
    J = pg.evaluate
    simple = "p=>!(p.mods||[]).length && !(p.ret||[]).length && !p.duo && p.cat!=='Menus' && !p.libre && p.prix>0 && D.serv[p.cat]==='plat'"
    pid, cat = await J(f"(()=>{{const p=D.produits.filter({simple})[{rang}]; return [p.id,p.cat]}})()")
    await pg.click('#btnAjouter'); await pg.wait_for_timeout(200)
    await J("c=>[...document.querySelectorAll('button[data-cat]')].find(b=>b.dataset.cat===c).click()", cat); await pg.wait_for_timeout(150)
    for _ in range(n):
        await J("p=>document.querySelector('button[data-prod=\"'+p+'\"]').click()", pid); await pg.wait_for_timeout(150)
        if await pg.locator('#okProd:visible').count(): await pg.click('#okProd'); await pg.wait_for_timeout(150)

async def paie(pg, mode='carte', pb=0):
    """Addition > Carte ou Espèces > montant > Valider, avec les vrais boutons."""
    await pg.click('#btnAddition'); await pg.wait_for_timeout(250)
    await pg.click(f'[data-paie="{mode}"]'); await pg.wait_for_timeout(250)
async def finit(pg, mt, pb=0):
    await pg.evaluate("([m,p])=>{CAISSE_SAISIE=((m+p)/100).toFixed(2).replace('.',','); dessineEspeces(m)}", [mt, pb])
    await pg.click('[data-okpb]' if pb or await pg.locator('[data-okesp]').count() == 0 else '[data-okesp]'); await pg.wait_for_timeout(350)
async def deborde(pg):
    return await pg.evaluate("[...document.querySelectorAll('#pan *')].filter(e=>{const r=e.getBoundingClientRect(); return r.width && (r.right>innerWidth+1||r.left<-1)}).length")

async def sur(pg, quoi):
    """Répond à la question (les appuis de moins de 0,6 s sont ignorés : protection contre le double appui)."""
    await pg.wait_for_timeout(650); await pg.click(f'[data-sur="{quoi}"]'); await pg.wait_for_timeout(350)
