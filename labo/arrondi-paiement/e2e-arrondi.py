# Labo arrondi-paiement — parcours réel dans caisse.html (Playwright).
# Lancer d'abord le faux backend du kit : node tests/server-caisse.js (port 8788).
# CAISSE_HTML=<autre caisse.html> pour tester une autre version ; SANS=1 : sans le script (témoin).
import asyncio, os, urllib.request
from playwright.async_api import async_playwright
ICI = os.path.dirname(os.path.abspath(__file__))
CAISSE = os.environ.get('CAISSE_HTML', os.path.join(ICI, '..', '..', 'caisse.html'))
ARR = os.path.join(ICI, 'arrondi.js')
OK = []
def ok(c, m):
    assert c, m; OK.append(m); print('  ✓', m)

async def ouvrir(b, vw, vh, lg='fr', avec=True, sombre=False):
    ctx = await b.new_context(viewport={'width': vw, 'height': vh}, color_scheme='dark' if sombre else 'light', has_touch=vw < 500)
    await ctx.add_init_script("window.__phxSansImpression=true; localStorage.setItem('phx_caisse_lg','%s')" % lg)
    pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    async def fwd(route):
        data = urllib.request.urlopen(urllib.request.Request('http://localhost:8788', data=(route.request.post_data or '').encode(), method='POST')).read()
        await route.fulfill(status=200, body=data, headers={'Content-Type': 'application/json'})
    await pg.route('https://script.google.com/**', fwd)
    await pg.route('https://fonts.googleapis.com/**', lambda r: r.abort())
    await pg.route('https://fonts.gstatic.com/**', lambda r: r.abort())
    await pg.goto('file://' + os.path.abspath(CAISSE)); await pg.wait_for_timeout(1200)
    await pg.click('#lgQui button[data-qui="Bastien"]')
    for d in '1234': await pg.click(f'#lgPave button[data-num="{d}"]')
    await pg.click('#lgPave button[data-num="ok"]'); await pg.wait_for_timeout(800)
    if avec: await pg.add_script_tag(path=ARR)
    return ctx, pg, errs

async def table_avec(pg, n_plats):
    J = pg.evaluate
    ref = await J("D.plan.tables.filter(t=>t.places>0)[2].ref")
    await pg.click(f'button[data-ref="{ref}"]'); await pg.wait_for_timeout(200); await pg.click('#okTable'); await pg.wait_for_timeout(200)
    simple = "p=>!(p.mods||[]).length && !(p.ret||[]).length && !p.duo && p.cat!=='Menus' && !p.libre && p.prix>0"
    pid = await J(f"D.produits.find(p=>({simple})(p)&&D.serv[p.cat]==='plat').id")
    cat = await J(f"D.produits.find(p=>p.id==='{pid}').cat")
    await pg.click('#btnAjouter'); await pg.wait_for_timeout(200)
    await J(f"document.querySelector('button[data-cat=\"{cat}\"]').click()"); await pg.wait_for_timeout(150)
    for _ in range(n_plats):
        await J(f"document.querySelector('button[data-prod=\"{pid}\"]').click()"); await pg.wait_for_timeout(150)
        if await pg.locator('#okProd:visible').count(): await pg.locator('#okProd').click(); await pg.wait_for_timeout(150)
    await J(f"TREF='{ref}'; aller('table')"); await pg.wait_for_timeout(250)
    return ref, await J(f"resteTable('{ref}')")

async def addition(pg, mode, montant=None):
    await pg.click('#btnAddition'); await pg.wait_for_timeout(300)
    if montant is not None:
        await pg.click('[data-am="montant"]'); await pg.wait_for_timeout(150); await pg.fill('#mtRegl', montant)
    await pg.click(f'[data-paie="{mode}"]'); await pg.wait_for_timeout(300)
    # Depuis le 15/12 l'encaissement sûr (#45) est dans la caisse : ce test rouvre la même table avec les mêmes plats,
    # il demande donc « Nouveaux clients ? ». On répond comme la salle : encaisser.
    if await pg.locator('#pan [data-sur="encaisse"]').count():
        await pg.click('#pan [data-sur="encaisse"]'); await pg.wait_for_timeout(300)

def attendus(mt, deja):
    base = mt // 500 * 500 + 500
    v = [base + 500 * i for i in range(3)]; m50 = mt // 5000 * 5000 + 5000
    if m50 not in v: v.append(m50)
    return [x for x in v if x not in deja and x - mt <= mt]

async def valider_bas(b, avec=True, vw=390, vh=640):
    ctx, pg, errs = await ouvrir(b, vw, vh, avec=avec)
    ref, mt = await table_avec(pg, 3)
    await addition(pg, 'carte')
    y = await pg.evaluate("(()=>{const r=document.querySelector('#pan [data-okpb]').getBoundingClientRect(); return r.bottom + document.querySelector('#pan').scrollTop})()")
    await ctx.close(); return y

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        if os.environ.get('SANS'):
            ctx, pg, errs = await ouvrir(b, 820, 1180, avec=False); ref, mt = await table_avec(pg, 3)
            await addition(pg, 'carte')
            ok(await pg.locator('[data-arr]').count() == 0, 'témoin sans le script : aucun bouton d’arrondi (caisse actuelle)')
            await b.close(); print(f'\n{len(OK)} vérifications (témoin).'); return

        # 1. Tablette, carte : boutons, ordre, un appui, Valider
        ctx, pg, errs = await ouvrir(b, 820, 1180)
        ref, mt = await table_avec(pg, 3)
        await addition(pg, 'carte')
        esp = await pg.evaluate("[...document.querySelectorAll('#pan [data-esp]')].map(b=>[b.dataset.esp, !!b.dataset.arr, b.textContent])")
        ok(esp[0][0] == '%.2f' % (mt / 100) and not esp[0][1], f'« Compte juste » reste le 1er bouton (total {mt/100:.2f} €) : les tests du kit qui le cliquent restent valables')
        deja = [round(float(e[0]) * 100) for e in esp if not e[1]]
        arr = [round(float(e[0]) * 100) for e in esp if e[1]]
        ok(arr == attendus(mt, deja), f'arrondis proposés : {[a/100 for a in arr]}')
        ok(all(a > mt and a % 500 == 0 for a in arr) and len(set(arr + deja)) == len(arr + deja), 'tous au-dessus du total, multiples de 5 €, sans doublon avec +1/+2/+5')
        if os.environ.get('CAPTURES'): await pg.wait_for_timeout(3500); await pg.screenshot(path=os.path.join(ICI, 'capture-tablette.png'))
        cible = arr[1]
        await pg.click(f'#pan [data-arr][data-esp="{cible/100:.2f}"]'); await pg.wait_for_timeout(200)
        ecr = await pg.inner_text('#pan .ecr')
        ok(('%.2f' % (cible / 100)).replace('.', ',') in ecr, f'un appui sur {cible/100:.0f} € remplit le pavé ({ecr.splitlines()[0]})')
        val = await pg.inner_text('#pan [data-okpb]')
        ok(('%.2f' % ((cible - mt) / 100)).replace('.', ',') in val, f'Valider annonce le pourboire : « {val} »')
        ok(await pg.locator('#pan [data-arr]').count() == len(arr), 'les arrondis sont redessinés une seule fois après l’appui (pas de doublon)')
        ok(await pg.evaluate("S.ventes.length") == 0 and await pg.evaluate(f"!!S.tables['{ref}']"), 'rien n’est encaissé sans appui sur Valider')
        await pg.click('#pan [data-okpb]'); await pg.wait_for_timeout(700)
        v = await pg.evaluate("S.ventes[S.ventes.length-1]")
        pa = v['paiements'][0]
        ok(v['total'] == mt and pa.get('pourboire') == cible - mt and pa['mode'] == 'carte' and pa['montant'] == mt and pa.get('recu') == cible,
           f'ticket : total {mt/100:.2f} €, pourboire {(cible-mt)/100:.2f} € à part, carte {mt/100:.2f} € (addition inchangée)')
        ok(not await pg.evaluate(f"!!S.tables['{ref}']"), 'table soldée')
        z = await pg.evaluate("calculeJour()")
        ok(z['pourboires'] == cible - mt, f'Z : pourboires {z["pourboires"]/100:.2f} €')
        # 2. Effacer après un arrondi, puis compte juste : pas de pourboire
        ref2, mt2 = await table_avec(pg, 2)
        await addition(pg, 'carte')
        await pg.locator('#pan [data-arr]').first.click(); await pg.wait_for_timeout(150)
        for _ in range(8): await pg.click('#pan [data-cn="C"]'); await pg.wait_for_timeout(40)
        ok(await pg.locator('#pan [data-okpb][disabled]').count() == 1, 'pavé vidé après un arrondi : Valider désactivé')
        ok(await pg.locator('#pan [data-arr]').count() >= 3, 'les arrondis restent proposés pendant la frappe')
        await pg.locator('#pan [data-esp]').first.click(); await pg.click('#pan [data-okpb]'); await pg.wait_for_timeout(600)
        v = await pg.evaluate("S.ventes[S.ventes.length-1]")
        ok(v['total'] == mt2 and not v['paiements'][0].get('pourboire'), 'compte juste après coup : aucun pourboire')
        # 3. Faute de frappe : alerte, sans blocage
        ref3, mt3 = await table_avec(pg, 3)
        await addition(pg, 'carte')
        for d in str(mt3 // 100 * 10 + 10): await pg.click(f'#pan [data-cn="{d}"]'); await pg.wait_for_timeout(30)
        al = pg.locator('#pan .arrondi-alerte')
        ok(await al.count() == 1 and 'vérifie' in await al.inner_text(), f'faute de frappe (un zéro de trop) : alerte « {await al.inner_text()} »')
        ok(await pg.locator('#pan [data-okpb]:not([disabled])').count() == 1, 'l’alerte ne bloque pas Valider (décision humaine)')
        for _ in range(8): await pg.click('#pan [data-cn="C"]')
        await pg.locator('#pan [data-arr]').first.click(); await pg.wait_for_timeout(150)
        ok(await al.count() == 0, 'montant corrigé : alerte disparue')
        await pg.evaluate(f"fermerFeuille(); TREF='{ref3}'; aller('table')"); await pg.wait_for_timeout(250)
        # 4. Espèces : pas de doublon avec les billets, rendu juste
        await addition(pg, 'especes')
        esp = await pg.evaluate("[...document.querySelectorAll('#pan [data-esp]')].map(b=>[round(parseFloat(b.dataset.esp)*100), !!b.dataset.arr])".replace('round(', 'Math.round('))
        billets = [e[0] for e in esp if not e[1]]; arr = [e[0] for e in esp if e[1]]
        ok(not set(billets) & set(arr) and arr == attendus(mt3, billets), f'espèces : billets {[x/100 for x in billets]} + arrondis {[x/100 for x in arr]} sans doublon')
        for d in '500': await pg.click(f'#pan [data-cn="{d}"]'); await pg.wait_for_timeout(30)
        pos = await pg.evaluate("""(()=>{const a=document.querySelector('#pan .arrondi-alerte'); if(!a) return null;
           const n=a.nextElementSibling; return {avantPb: !!(n && n.dataset.okpb && /rien/.test(n.textContent)), sousPave: !!(a.previousElementSibling && a.previousElementSibling.classList.contains('pave'))};})()""")
        ok('413,30' in await pg.inner_text('#pan') and pos and pos['avantPb'], f'espèces : 500 € reçus pour {mt3/100:.2f} € → « À rendre 413,30 € » ; l’alerte se place juste au-dessus de « Pourboire · rien à rendre » ({pos})')
        for _ in range(8): await pg.click('#pan [data-cn="C"]')
        await pg.locator('#pan [data-arr]').first.click(); await pg.wait_for_timeout(150)
        txt = await pg.inner_text('#pan')
        ok(('%.2f' % ((arr[0] - mt3) / 100)).replace('.', ',') in txt, f'rendu affiché {(arr[0]-mt3)/100:.2f} €')
        await pg.click('#pan [data-okesp]'); await pg.wait_for_timeout(600)
        v = await pg.evaluate("S.ventes[S.ventes.length-1]")
        ok(v['paiements'][0]['mode'] == 'especes' and v['total'] == mt3 and not v['paiements'][0].get('pourboire') and v['paiements'][0].get('rendu') == arr[0] - mt3, 'espèces : monnaie rendue, pas de pourboire inventé')
        # 5. Règlement partiel (20 €) : arrondis calculés sur le montant du règlement
        ref4, mt4 = await table_avec(pg, 3)
        await addition(pg, 'carte', '20')
        arr = await pg.evaluate("[...document.querySelectorAll('#pan [data-arr]')].map(b=>Math.round(parseFloat(b.dataset.esp)*100))")
        ok(arr == [3000, 3500], f'règlement partiel 20 € : arrondis {[a/100 for a in arr]} (25 € = bouton +5 € déjà présent ; 50 € retiré, pourboire plus grand que le règlement)')
        await pg.click('#pan [data-esp]'); await pg.click('#pan [data-okpb]'); await pg.wait_for_timeout(500)
        ok(await pg.evaluate(f"resteTable('{ref4}')") == mt4 - 2000, 'reste à payer juste après un règlement partiel')
        ok(not errs, 'aucune erreur JavaScript (tablette)' + (' : ' + '; '.join(errs) if errs else ''))
        await ctx.close()

        # 6. Langues de l'équipe + téléphone 390 / 320 px sombre
        for lg, vw, mot in [('es', 390, 'Redondeo'), ('pt', 390, 'Arredondar'), ('ar', 390, 'تقريب'), ('fr', 320, 'Arrondi')]:
            ctx, pg, errs = await ouvrir(b, vw, 760, lg=lg, sombre=(vw == 320))
            ref, mt = await table_avec(pg, 4)
            await addition(pg, 'carte')
            lab = await pg.evaluate("[...document.querySelectorAll('#pan [data-arr]')].map(b=>b.getAttribute('aria-label')+'|'+b.title)")
            ok(lab and all(mot in x for x in lab), f'{lg.upper()} à {vw} px : « {mot} » lu sur chaque bouton (aria-label, title)')
            deb = await pg.evaluate("""() => { const W = document.documentElement.clientWidth; const r = [];
              document.querySelectorAll('#pan [data-arr]').forEach(e => { const b = e.getBoundingClientRect(); if (b.width && (b.left < -1 || b.right > W + 1)) r.push(e.tagName + ':' + e.textContent); }); return r; }""")
            ok(not deb, f'{lg.upper()} à {vw} px : aucun bouton hors de l’écran' + (' ' + str(deb) if deb else ''))
            hs = await pg.evaluate("[...document.querySelectorAll('#pan [data-arr]')].map(b=>b.getBoundingClientRect().height)")
            ok(min(hs) >= 36, f'{lg.upper()} à {vw} px : boutons d’au moins 36 px de haut ({min(hs):.0f} px)')
            if vw == 320 and os.environ.get('CAPTURES'): await pg.wait_for_timeout(3500); await pg.screenshot(path=os.path.join(ICI, 'capture-telephone.png'))
            await pg.locator('#pan [data-arr]').last.click(); await pg.click('#pan [data-okpb]'); await pg.wait_for_timeout(500)
            ok(await pg.evaluate("S.ventes.length") == 1, f'{lg.upper()} : encaissé au toucher')
            ok(not errs, f'{lg.upper()} : aucune erreur JavaScript')
            await ctx.close()

        # 6 bis. Téléphone court 390×640 : Valider pas plus bas qu'avant le script
        sans = await valider_bas(b, avec=False); avec = await valider_bas(b, avec=True)
        ok(avec <= sans + 50, f'390×640 : bas du bouton Valider {avec:.0f} px avec les arrondis, {sans:.0f} px sans (une rangée de plus au plus ; Valider dépassait déjà l’écran de 640 px avant)')
        tab = await valider_bas(b, avec=True, vw=820, vh=1180)
        ok(tab <= 1180, f'tablette 820×1180 : Valider visible sans défiler (bas à {tab:.0f} px)')

        # 7. Script chargé deux fois : pas de double rangée
        ctx, pg, errs = await ouvrir(b, 820, 1180)
        await pg.add_script_tag(path=ARR)
        ref, mt = await table_avec(pg, 1)
        await addition(pg, 'carte')
        ok(await pg.locator('#pan [data-arr]').count() == len(attendus(mt, [mt, mt+100, mt+200, mt+500])), 'script chargé deux fois : pas de boutons en double')
        await ctx.close()
        await b.close()
    print(f'\n{len(OK)} vérifications parcours arrondi passées.')
asyncio.run(main())
