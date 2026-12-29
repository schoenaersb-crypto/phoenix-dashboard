# python3 labo/allergie-plat/e2e-deux-tablettes.py — vrai Phoenix Relais (relais/relais-source.js) + 2 tablettes, aucun appel ne sort.
import asyncio, json, os, shutil, socket, subprocess, tempfile
from playwright.async_api import async_playwright
ICI = os.path.dirname(os.path.abspath(__file__)); RACINE = os.path.abspath(os.path.join(ICI, '..', '..')); SCRIPT = os.path.join(ICI, 'allergie.js')
OK = []
def ok(c, m):
    assert c, m; OK.append(m); print('  ✓', m, flush=True)
def relais():
    s = socket.socket(); s.bind(('127.0.0.1', 0)); port = s.getsockname()[1]; s.close(); d = tempfile.mkdtemp()
    src = open(RACINE + '/relais/relais-source.js', encoding='utf8').read().replace('__TABLES__', open(RACINE + '/relais/tables.js', encoding='utf8').read(), 1)
    src = src.replace('https://schoenaersb-crypto.github.io/phoenix-dashboard/', 'https://127.0.0.1:9/')
    open(d + '/relais.js', 'w', encoding='utf8').write(src)
    ko = {'ip': '127.0.0.1', 'port': 9}; json.dump({'port': port, 'imprimantes': {'cuisine': ko, 'bar': ko, 'caisse': {'alias': 'bar'}}}, open(d + '/config.json', 'w'))
    for f in ('caisse.html', 'lunch.json', 'degustation.json'): shutil.copy(RACINE + '/' + f, d)
    return subprocess.Popen(['node', 'relais.js'], cwd=d, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL), f'http://localhost:{port}/caisse.html'
async def page(b, url, lettre):
    ctx = await b.new_context(viewport={'width': 820, 'height': 1180})
    await ctx.add_init_script("window.__phxSansImpression=true; window.print=()=>{}; localStorage.setItem('phx_caisse_lg','fr'); localStorage.setItem('phx_appareil','%s')" % lettre)
    async def rep(route):
        c = json.loads(route.request.post_data or '{}'); r = {'ok': True}
        if c.get('action') == 'caisse_profils': r['noms'] = ['Test']
        if c.get('action') == 'caisse_login': r['prenom'] = 'Test'
        await route.fulfill(status=200, body=json.dumps(r), headers={'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*'})
    await ctx.route('https://**', lambda r: r.abort()); await ctx.route('https://script.google.com/**', rep)
    pg = await ctx.new_page(); pg.errs = []; pg.on('pageerror', lambda e: pg.errs.append(str(e)))
    await pg.goto(url); await pg.wait_for_timeout(1300); await pg.evaluate("localStorage.setItem('phx_imp_auto','0')")
    await pg.click('#lgQui button[data-qui="Test"]')
    for d in '1234': await pg.click(f'#lgPave button[data-num="{d}"]')
    await pg.click('#lgPave button[data-num="ok"]'); await pg.wait_for_timeout(800)
    await pg.add_script_tag(path=SCRIPT)
    return ctx, pg
async def plat(pg, alg=None):
    J = pg.evaluate
    pid, cat = await J("(()=>{const p=D.produits.find(p=>p.dest==='cuisine'&&!p.deg&&!p.libre&&p.prix>0&&p.cat!=='Menus'&&!(p.mods||[]).length); return [p.id,p.cat]})()")
    await pg.click('#btnAjouter'); await pg.wait_for_timeout(200)
    await J("c=>[...document.querySelectorAll('button[data-cat]')].find(b=>b.dataset.cat===c).click()", cat); await pg.wait_for_timeout(150)
    await J("p=>document.querySelector('button[data-prod=\"'+p+'\"]').click()", pid); await pg.wait_for_timeout(200)
    if alg: await pg.click('[data-algouvre]'); await pg.wait_for_timeout(120)
    for a in (alg or []): await pg.click(f'[data-algp="{a}"]'); await pg.wait_for_timeout(80)
    await pg.click('#okProd'); await pg.wait_for_timeout(200)
async def main():
    proc, url = relais(); await asyncio.sleep(1.5)
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            ca, A = await page(b, url, 'A'); cb, B = await page(b, url, 'B')
            ref = await A.evaluate("D.plan.tables.filter(t=>t.places>0)[2].ref")
            await A.click(f'button[data-ref="{ref}"]'); await A.wait_for_timeout(200)
            if await A.locator('#okTable:visible').count(): await A.click('#okTable')
            await plat(A, ['crustaces']); await plat(A)
            await A.evaluate(f"TREF='{ref}'; aller('table')"); await A.click('#btnEnvoyer'); await A.wait_for_timeout(700); await B.wait_for_timeout(3500)
            lb = await B.evaluate(f"r=>S.tables[r] && S.tables[r].lignes.map(l=>l.alg||null)", ref)
            ok(lb is not None and lb[0] == ['crustaces'] and lb[1] is None, 'B voit la table de A, allergie sur le bon plat seulement')
            ok(await B.evaluate("S.tickets.some(k=>k.dest==='cuisine' && k.lignes.some(x=>(x.opt.r||'').startsWith('ALLERGIE : crustacés')))"), 'écran cuisine de B : le bon porte l’allergie')
            # B ajoute une allergie sur le second plat (déjà parti) et prévient la cuisine
            l2 = await B.evaluate(f"r=>S.tables[r].lignes[1].id", ref)
            await B.evaluate(f"TREF='{ref}'; aller('table')"); await B.wait_for_timeout(200)
            await B.click(f'[data-lig="{l2}"]'); await B.wait_for_timeout(200); await B.click('[data-algouvre]'); await B.wait_for_timeout(150); await B.click('[data-algl="poisson"]'); await B.wait_for_timeout(150)
            await B.click('#pan [data-algenv]'); await B.wait_for_timeout(500); await B.evaluate("fermerFeuille()")
            await A.wait_for_timeout(3500)
            ok(await A.evaluate(f"r=>JSON.stringify(S.tables[r].lignes[1].alg)", ref) == '["poisson"]', 'A reçoit l’allergie posée sur B')
            ok(await A.evaluate("S.tickets.some(k=>k.titre==='ALLERGIE' && k.lignes[0].opt.r==='ALLERGIE : poisson')"), 'A voit le bon ALLERGIE envoyé par B')
            ok(await A.evaluate(f"r=>{{TREF=r; feuilleLigne(S.tables[r].lignes[1].id); return document.querySelectorAll('[data-algenv]').length}}", ref) == 0, 'A ne propose pas de renvoyer le même bon')
            await A.evaluate("fermerFeuille()")
            # B perd le wifi, coche une allergie sur le premier plat, revient
            l1 = await B.evaluate(f"r=>S.tables[r].lignes[0].id", ref)
            await cb.set_offline(True); await B.click(f'[data-lig="{l1}"]'); await B.wait_for_timeout(200); await B.click('[data-algl="mollusques"]'); await B.wait_for_timeout(600)
            await B.click('#pan [data-algenv]'); await B.wait_for_timeout(400); await B.evaluate("fermerFeuille()")
            ok(not B.errs, 'B hors ligne : allergie et bon posés sans erreur JavaScript')
            await cb.set_offline(False); await B.evaluate("sauve()"); await B.wait_for_timeout(1500); await A.wait_for_timeout(4000)
            ok(await A.evaluate(f"r=>JSON.stringify(S.tables[r].lignes[0].alg)", ref) == '["crustaces","mollusques"]', 'retour du wifi : A reçoit l’allergie posée hors ligne')
            ok(not A.errs and not B.errs, 'aucune erreur JavaScript sur les deux tablettes')
            await b.close()
    finally:
        proc.kill()
    print(f'OK {len(OK)}/{len(OK)}')
asyncio.run(main())
