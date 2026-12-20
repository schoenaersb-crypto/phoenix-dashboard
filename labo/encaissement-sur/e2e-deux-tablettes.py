# python3 labo/encaissement-sur/e2e-deux-tablettes.py — vrai Phoenix Relais (relais/relais-source.js) + 2 tablettes. SANS=1 : témoin, sans le script.
import shutil, socket, subprocess, sys, tempfile
from commun import *
AVEC = not os.environ.get('SANS')
def relais():
    s = socket.socket(); s.bind(('127.0.0.1', 0)); port = s.getsockname()[1]; s.close(); d = tempfile.mkdtemp()
    src = open(RACINE + '/relais/relais-source.js', encoding='utf8').read().replace('__TABLES__', open(RACINE + '/relais/tables.js', encoding='utf8').read(), 1)
    src = src.replace('https://schoenaersb-crypto.github.io/phoenix-dashboard/', 'https://127.0.0.1:9/')      # jamais la caisse en ligne
    open(d + '/relais.js', 'w', encoding='utf8').write(src)
    ko = {'ip': '127.0.0.1', 'port': 9}; json.dump({'port': port, 'imprimantes': {'cuisine': ko, 'bar': ko, 'caisse': {'alias': 'bar'}}}, open(d + '/config.json', 'w'))
    for f in ('caisse.html', 'lunch.json', 'degustation.json'): shutil.copy(RACINE + '/' + f, d)
    return subprocess.Popen(['node', 'relais.js'], cwd=d, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL), f'http://localhost:{port}/caisse.html', d
async def main():
    proc, url, d = relais(); await asyncio.sleep(1.5)
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            ca, A = await page(b, url, avec=AVEC, lettre='A'); cb, B = await page(b, url, avec=AVEC, lettre='B')
            ref, mt = await commande(A); await A.click('#btnEnvoyer'); await A.wait_for_timeout(600); await B.wait_for_timeout(3200)
            ok(await B.evaluate("r=>!!S.tables[r]", ref), 'la tablette B voit la table ouverte sur A')
            # B perd le wifi (ou s'endort) pendant qu'un geste part ; A encaisse ; B revient.
            await cb.set_offline(True); await B.evaluate("r=>{S.tables[r].addDemandee=true; sauve()}", ref); await B.wait_for_timeout(600)
            await A.evaluate("r=>{TREF=r; aller('table')}", ref); await paie(A); await finit(A, mt); await A.wait_for_timeout(700)
            ok(await A.evaluate("S.ventes.length") == 1 and not await A.evaluate("r=>!!S.tables[r]", ref), 'A encaisse : la table se ferme')
            await cb.set_offline(False); await B.evaluate("()=>{S.journal.push({ts:Date.now(),qui:'Test',type:'tiroir',detail:'',montant:0}); sauve()}"); await B.wait_for_timeout(600); await A.wait_for_timeout(3500)
            revenue = await A.evaluate("r=>!!S.tables[r]", ref)
            # Depuis la PR #46, B rapatrie l'état commun dès son retour : selon qui parle en premier au relais, la vieille copie
            # revient (le script la signale) ou ne revient pas du tout. Les deux sont justes ; le témoin SANS=1 garde l'ancien défaut.
            ok(revenue or AVEC, 'défaut reproduit : la table déjà payée revient sur A quand B retrouve le réseau' if revenue else 'la table déjà payée ne revient pas (synchro corrigée)')
            if not AVEC:
                await A.evaluate("r=>{TREF=r; aller('table')}", ref); await paie(A); await finit(A, mt)
                ok(await A.evaluate("calculeJour().ca") == 2 * mt, 'témoin sans le script : encaissée deux fois, CA doublé sans avertissement')
            else:
                if revenue:
                    await A.evaluate("r=>{TREF=r; aller('table')}", ref); await A.wait_for_timeout(200); await paie(A); ok('déjà encaissée' in await A.inner_text('#pan'), 'A : « Table déjà encaissée »')
                    await sur(A, 'libere'); await A.wait_for_timeout(600)
                await B.wait_for_timeout(3200)
                ok(not await A.evaluate("r=>!!S.tables[r]", ref) and not await B.evaluate("r=>!!S.tables[r]", ref), 'libérée sur A : elle disparaît aussi de B')
                ok([await x.evaluate("calculeJour().ca") for x in (A, B)] == [mt, mt], 'CA juste sur les deux tablettes')
                no = await A.evaluate("S.ventes[0].no"); await B.evaluate("aller('jour')"); await B.wait_for_timeout(200)
                await B.click(f'[data-surcor="{no}"]'); await B.click('[data-surch="especes"]'); await B.click('#surOk'); await B.wait_for_timeout(600); await A.wait_for_timeout(3200)
                ok(await A.evaluate("calculeJour().paiements") == {'especes': mt}, 'paiement corrigé sur B : le Z de A est juste aussi')
                # même ticket corrigé sur les deux en même temps
                await A.evaluate("aller('jour')"); await A.wait_for_timeout(200)
                for x, m in ((A, '5'), (B, '7')): await x.evaluate("aller('jour')"); await x.click(f'[data-surcor="{no}"]'); await x.click('[data-surch="deux"]'); await x.fill('#surCarte', m)
                await asyncio.gather(A.click('#surOk'), B.click('#surOk')); await A.wait_for_timeout(3500); await B.wait_for_timeout(3500)
                za, zb = [await x.evaluate("calculeJour().paiements") for x in (A, B)]
                ok(za == zb and sum(za.values()) == mt, 'corrigé des deux côtés en même temps : même résultat partout, total juste')
            if AVEC:
                # on encaisse sur la tablette qui revient du wifi (depuis la PR #46, elle rapatrie aussitôt la vente de l'autre : 2 ventes connues)
                r2, m2 = await commande(A, 4); await B.wait_for_timeout(3200); await cb.set_offline(True); await B.evaluate("r=>{S.tables[r].addDemandee=true; sauve()}", r2); await B.wait_for_timeout(500)
                await A.evaluate("r=>{TREF=r; aller('table')}", r2); await paie(A); await finit(A, m2); await A.wait_for_timeout(600); await cb.set_offline(False)
                await B.evaluate("r=>{sauve(); TREF=r; aller('table')}", r2); await B.wait_for_timeout(500); await B.click('#btnAddition'); await B.wait_for_timeout(200); await B.click('[data-paie="carte"]'); await B.wait_for_timeout(1200)
                ok('déjà encaissée' in await B.inner_text('#pan') and await B.evaluate("S.ventes.length") == 2, 'B, de retour du wifi, relit l’état commun et pose la question'); await sur(B, 'libere'); await A.wait_for_timeout(3200)
                # pavé ouvert sur les deux ; A valide, puis B
                r3, m3 = await commande(A, 6); await B.wait_for_timeout(3200)
                for x in (A, B): await x.evaluate("r=>{TREF=r; aller('table')}", r3); await paie(x); await x.wait_for_timeout(500)
                await finit(A, m3); await A.wait_for_timeout(700); await finit(B, m3); await B.wait_for_timeout(1500)
                ok([await x.evaluate("ventesValides().length") for x in (A, B)] == [3, 3], 'pavé ouvert sur les deux tablettes : la deuxième validation est arrêtée')
                await sur(B, 'libere') if await B.locator('[data-sur="libere"]:visible').count() else None
                # impossible à empêcher : B hors ligne encaisse aussi → signalé après coup
                r4, m4 = await commande(A, 7); await B.wait_for_timeout(3200); await cb.set_offline(True)
                for x in (A, B): await x.evaluate("r=>{TREF=r; aller('table')}", r4); await paie(x); await x.wait_for_timeout(600); await finit(x, m4); await x.wait_for_timeout(600)
                await cb.set_offline(False); await B.evaluate("sauve()"); await A.wait_for_timeout(3500); await A.evaluate("aller('jour')"); await A.wait_for_timeout(200)
                ok('encaissée deux fois' in (await A.inner_text('#jourCorps')).lower() and any('A VERIFIER' in l for l in await A.evaluate("texteZ(calculeJour(),'X',0)")), 'B encaisse hors ligne : double signalé dans Journée et en bas du Z')
                dern = await A.evaluate("S.ventes.slice(-1)[0].no"); await A.evaluate("no=>{window.prompt=()=>'double'; annuleTicket(no)}", dern); await A.wait_for_timeout(200)
                ok('encaissée deux fois' not in (await A.inner_text('#jourCorps')).lower() and await A.evaluate("calculeJour().ca") == mt + m2 + m3 + m4, 'ticket en trop annulé : signal disparu, CA juste')
            if AVEC:
                ok('encaissée deux fois' not in (await B.inner_text('#jourCorps')).lower(), 'B : pas de faux signal après l’annulation')
                # B encaisse hors ligne, revient, puis encaisse une AUTRE table : les deux ventes doivent arriver au relais
                r5, m5 = await commande(B, 8); r6, m6 = await commande(B, 9, 1, 1); await B.wait_for_timeout(1500); ca0 = await A.evaluate("calculeJour().ca"); await cb.set_offline(True)
                await B.evaluate("r=>{TREF=r; aller('table')}", r5); await paie(B); await B.wait_for_timeout(500); await finit(B, m5); await B.wait_for_timeout(700); await cb.set_offline(False)
                await B.evaluate("r=>{TREF=r; aller('table')}", r6); await paie(B); await B.wait_for_timeout(600); await finit(B, m6); await B.wait_for_timeout(4000); await A.wait_for_timeout(3000)
                ok(await A.evaluate("calculeJour().ca") == ca0 + m5 + m6, 'retour du wifi puis autre table : aucune vente perdue pour l’autre tablette')
                # paiement partiel pris sur B pendant que le pavé de A est ouvert sur le total
                for r in (r5, r6): await B.evaluate("r=>{if(S.tables[r]){delete S.tables[r]; sauve()}}", r)
                r7, m7 = await commande(A, 10); await B.wait_for_timeout(3200); await A.evaluate("r=>{TREF=r; aller('table')}", r7); await paie(A); await A.wait_for_timeout(500); n7 = await A.evaluate("S.ventes.length")
                await B.evaluate("r=>{TREF=r; aller('table')}", r7); await B.click('#btnAddition'); await B.click('[data-am="montant"]'); await B.fill('#mtRegl', '20'); await B.click('[data-paie="especes"]'); await B.wait_for_timeout(600); await finit(B, 2000); await B.wait_for_timeout(700)
                await finit(A, m7); await A.wait_for_timeout(3000)
                ok(await A.evaluate("S.ventes.length") == n7 and await A.evaluate("r=>resteTable(r)", r7) == m7 - 2000, 'paiement partiel pris sur B : A ne peut pas encaisser le total par-dessus')
                # pavé resté ouvert sur B, A encaisse, la synchro retire la table de B, puis B valide
                r8, m8 = await commande(A, 11); await B.wait_for_timeout(3200); await B.evaluate("()=>{window.__t=[]; if(!window.__o){window.__o=PHXtoast; PHXtoast=m=>{__t.push(m); __o(m)}}}")
                await B.evaluate("r=>{TREF=r; aller('table')}", r8); await paie(B); await B.wait_for_timeout(500); await A.evaluate("r=>{TREF=r; aller('table')}", r8); await paie(A); await A.wait_for_timeout(500); n8 = await A.evaluate("ventesValides().length"); await finit(A, m8); await B.wait_for_timeout(4000)
                await finit(B, m8); await B.wait_for_timeout(1200)
                ok(any('Déjà encaissée' in m for m in await B.evaluate("__t")) and not await B.locator('.pave:visible').count() and await A.evaluate("ventesValides().length") == n8 + 1, 'table payée par A, Valider sur B : message clair, pavé fermé, une seule vente')
                # table transférée : surtout ne pas dire qu'elle est payée
                await A.evaluate("fermerFeuille()"); await B.evaluate("()=>{__t=[]}"); await B.evaluate("r=>{TREF=r; aller('add')}", r7)
                await A.evaluate("r=>{TREF=r; transfere(D.plan.tables.filter(t=>t.places>0&&!S.tables[t.ref])[0].ref)}", r7); await A.wait_for_timeout(400)
                await B.evaluate("()=>{const x=document.querySelector('[data-paie=carte]'); if(x) x.click()}"); await B.wait_for_timeout(3500)
                ok(not any('éjà encaissée' in m for m in await B.evaluate("__t")), 'table transférée par l’autre tablette : jamais annoncée « déjà encaissée »')
            ok(not A.errs and not B.errs, 'aucune erreur JavaScript ' + str(A.errs + B.errs)); await b.close()
    finally: proc.kill(); shutil.rmtree(d, ignore_errors=True)
    print(f'\n{len(OK)} vérifications deux tablettes passées{"" if AVEC else " (témoin sans le script)"}.')
asyncio.run(main())
