# python3 labo/encaissement-sur/e2e-encaissement.py — parcours réel dans caisse.html (CAISSE_HTML pour une autre version, CAPTURES=1).
import re
from commun import *
URL = 'https://caisse.test/caisse.html'
# la table revient telle qu'elle était juste avant l'encaissement
GARDE = "r=>{window.__c=JSON.stringify(S.tables[r])}"; REVIENT = "r=>{S.tables[r]=JSON.parse(window.__c); sauve(); TREF=r; aller('table')}"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx, pg = await page(b, URL); J = pg.evaluate
        # — parcours normal : rien ne change —
        ref, mt = await commande(pg); await J(GARDE, ref)
        await paie(pg, 'carte'); ok(await pg.locator('.pave:visible').count() == 1 and not await pg.locator('[data-sur]').count(), 'première addition : le pavé habituel, aucune question')
        await finit(pg, mt); ok(await J("S.ventes.length") == 1 and not await J("r=>!!S.tables[r]", ref), 'table encaissée normalement')
        no = await J("S.ventes[0].no"); brut = await J("JSON.stringify(S.ventes)")
        # — la table revient —
        await J(REVIENT, ref); await pg.wait_for_timeout(250); await paie(pg, 'carte')
        txt = await pg.inner_text('#pan'); ok('déjà encaissée' in txt and 'deuxième fois' in txt and not await pg.locator('.pave:visible').count(), 'table revenue : « Table déjà encaissée », le pavé ne s’ouvre pas')
        ok(await J("eur(S.ventes[0].total)") in txt and 'Carte' in txt, 'montant, heure et moyen du premier paiement affichés')
        if os.environ.get('CAPTURES'): await pg.wait_for_timeout(3500); await pg.screenshot(path=ICI + '/capture-deja-encaissee.png')
        await sur(pg, 'retour'); await pg.wait_for_timeout(200); ok(await J("VUE") == 'table' and await J("r=>!!S.tables[r]", ref), '« Retour » : la table reste, rien de perdu')
        await paie(pg, 'especes'); await sur(pg, 'libere'); await pg.wait_for_timeout(300)
        ok(not await J("r=>!!S.tables[r]", ref) and await J("S.ventes.length") == 1 and await J("calculeJour().ca") == mt, '« Libérer » : table libre, une seule vente, CA juste')
        ok(await J("S.journal.filter(j=>j.type==='doublon_evite').length") == 1, 'trace au journal (qui, quand, quel ticket)')
        # — remettre une table libérée —
        await J("aller('jour')"); await pg.wait_for_timeout(200); await pg.click('[data-surrem]'); await pg.wait_for_timeout(250)
        ok(await J("r=>resteTable(r)", ref) == mt and not await pg.locator('[data-surrem]').count(), '« Remettre » dans Journée : la table revient entière')
        await J("r=>{TREF=r;aller('table')}", ref); await paie(pg, 'carte'); await sur(pg, 'libere')
        # — dessert ajouté ensuite, copie avec un paiement partiel déjà dans le ticket —
        await J(REVIENT, ref); await ajoute(pg, 1, 1); await J("r=>{TREF=r;aller('table')}", ref); await pg.wait_for_timeout(200); des = await J("r=>S.tables[r].lignes.slice(-1)[0].pu", ref)
        await J("r=>{S.tables[r].paiements=JSON.parse(JSON.stringify(S.ventes[0].paiements)); S.tables[r].lignes.slice(-1)[0].offert=false; S.tables[r].lignes[0].offert=true; sauve(); aller('add')}", ref); await pg.wait_for_timeout(200)
        ok(await J("r=>resteTable(r)", ref) == 0 and await pg.locator('[data-paie="carte"]').is_disabled(), 'l’ancien paiement couvre tout : Carte et Espèces grisés'); await pg.click('[data-sur="voir"]'); await pg.wait_for_timeout(200)
        ok('pas encore payés' in (await pg.inner_text('#pan')).lower() and not await pg.locator('[data-sur="libere"]').count(), 'un plat en plus : il est nommé et « Libérer » n’est pas proposé')
        nj = await J("S.journal.filter(j=>j.type==='annulation').length"); await sur(pg, 'garder')
        ok(await J("r=>resteTable(r)", ref) == des and await J("S.journal.filter(j=>j.type==='annulation').length") == nj, '« Garder seulement ces plats » : reste le dessert, sans fausse annulation au Z')
        await pg.click('[data-paie="carte"]'); await pg.wait_for_timeout(200); ok(await pg.locator('.pave:visible').count() == 1, 'le dessert s’encaisse normalement, sans nouvelle question')
        await J("r=>{delete S.tables[r]; fermerFeuille(); sauve(); aller('plan')}", ref)
        # — offert / supprimé avant de payer, puis vieille copie ; acompte ; double appui —
        for quoi, fait in (('offert', "r=>{const l=S.tables[r].lignes[0]; l.offert=true; sauve()}"), ('supprimé', "r=>{TREF=r; MOTIF='Test'; annuleLigne(S.tables[r].lignes[0].id)}")):
            r3, m3 = await commande(pg, 5 if quoi == 'offert' else 6, 2, 2); await J(GARDE, r3); await J(fait, r3); await J("r=>{TREF=r; aller('table')}", r3); await pg.wait_for_timeout(150)
            await paie(pg, 'carte'); await finit(pg, await J("r=>resteTable(r)", r3)); await J(REVIENT, r3); await paie(pg, 'carte')
            ok(await pg.locator('[data-sur="libere"]').count() == 1, f'plat {quoi} avant de payer : la vieille copie est reconnue, rien n’est réclamé'); await sur(pg, 'retour')
        await J("aller('add')"); await pg.click('#mAcompte'); await pg.wait_for_timeout(200); ok('déjà encaissée' in await pg.inner_text('#pan'), 'bouton Acompte : même question')
        await J("document.querySelector('[data-sur=\"libere\"]').click()"); ok(await J("r=>!!S.tables[r]", r3), 'double appui (moins de 0,6 s) : ignoré, la table reste')
        await sur(pg, 'encaisse'); ok(await pg.locator('#acOk:visible').count() == 1, '« Encaisser quand même » ouvre l’acompte demandé')
        await J("()=>{fermerFeuille(); for(const r in S.tables) delete S.tables[r]; S.ventes=S.ventes.slice(0,1); sauve(); aller('plan')}")
        # — vrais nouveaux clients, mêmes plats —
        ref2, mt2 = await commande(pg); ok(ref2 == ref, 'même table rouverte pour de nouveaux clients')
        await paie(pg, 'especes'); ok('Est-ce la même' in await pg.inner_text('#pan') and await pg.locator('#pan .go:not(.sec)').get_attribute('data-sur') == 'encaisse', 'mêmes plats le même jour : une question, et le bouton doré est le geste sans risque')
        await sur(pg, 'encaisse'); await pg.wait_for_timeout(300)
        ok(await pg.locator('.pave:visible').count() == 1 and await J("MODE_PAIE") == 'especes', '« Nouveaux clients » : le pavé du bon moyen s’ouvre en un appui')
        await J("fermerFeuille()"); await pg.click('[data-paie="carte"]'); await pg.wait_for_timeout(200)
        ok(await pg.locator('.pave:visible').count() == 1, 'la question n’est posée qu’une fois')
        await J("fermerFeuille()"); await pg.click('[data-paie="especes"]'); await pg.wait_for_timeout(200); await finit(pg, mt2, 150)
        ok(await J("S.ventes.length") == 2, 'deuxième vente enregistrée'); no2 = await J("S.ventes[1].no")
        # — corriger : carte → espèces —
        await J("aller('jour')"); await pg.wait_for_timeout(250); z0 = await J("calculeJour()")
        ok(await pg.locator('[data-surcor]').count() == 2 and await pg.locator('[data-tann]').count() == 2, '« Corriger » à côté de « Annuler » sur chaque ticket')
        await pg.click(f'[data-surcor="{no}"]'); await pg.wait_for_timeout(200); ok(await pg.locator('#surOk').is_disabled(), 'rien de changé : Valider reste gris')
        await pg.click('[data-surch="especes"]'); ok(await pg.locator('#surOk').is_enabled(), 'Espèces choisi : Valider s’allume')
        if os.environ.get('CAPTURES'): await pg.wait_for_timeout(3500); await pg.screenshot(path=ICI + '/capture-corriger.png')
        await pg.click('#surOk'); await pg.wait_for_timeout(250); z = await J("calculeJour()")
        ok(z['paiements'].get('carte', 0) == 0 and z['paiements']['especes'] == mt + mt2 and z['ca'] == z0['ca'] and z['tva'] == z0['tva'], 'Z recalculé : tout en espèces, CA et TVA inchangés')
        ok(await J("JSON.stringify(S.ventes.slice(0,1))") == brut, 'vente d’origine intacte au caractère près')
        ok('corrigé' in await pg.inner_text('#jourCorps'), 'ticket marqué « corrigé »')
        # — partagé + pourboire —
        await pg.click(f'[data-surcor="{no}"]'); await pg.click('[data-surch="deux"]'); ok(await pg.locator('#surOk').is_disabled(), 'partagé sans montant : Valider gris')
        for faux in ('abc', str(mt // 100 + 1), '0'):
            await pg.fill('#surCarte', faux); ok(await pg.locator('#surOk').is_disabled() and 'vérifier' in await pg.inner_text('#surApres'), f'part carte « {faux} » refusée')
        await pg.fill('#surCarte', '10'); await pg.fill('#surPbE', '2,50')
        ok(await pg.input_value('#surCarte') == '10' and await pg.input_value('#surPbE') == '2,50', 'les montants tapés ne s’effacent pas')
        await pg.click('#surOk'); await pg.wait_for_timeout(250); z = await J("calculeJour()")
        ok(z['paiements'] == {'carte': 1000, 'especes': mt + mt2 - 1000} and z['pbMode'] == {'especes': 400}, 'partagé 10 € carte, pourboires 2,50 + 1,50 € en espèces')
        ok(z['serveurs']['Test']['mt'] == mt + mt2, '« Encaissé par » inchangé')
        await pg.click(f'[data-surcor="{no}"]'); await pg.fill('#surPbC', '3'); await pg.click('#surOk'); await pg.wait_for_timeout(200); await pg.click(f'[data-surcor="{no}"]')
        ok(await pg.locator('#surOk').is_disabled() and (await J("calculeJour()"))['pbMode'] == {'carte': 300, 'especes': 400}, 'pourboires carte et espèces gardés tous les deux, Valider gris à la réouverture')
        await pg.fill('#surPbC', '25000'); ok(await pg.locator('#surOk').is_disabled(), 'pourboire plus grand que le ticket : refusé'); await pg.fill('#surPbC', ''); await pg.click('#surOk'); await pg.wait_for_timeout(200)
        # — Z imprimé, noms longs —
        await J("S.journal.filter(j=>j.type==='paiement_corrige').forEach(j=>{j.table='Terraza 12'; j.qui='Prenom Tres Long'})")
        L = await J("texteZ(calculeJour(),'X',0)"); larg = await J("LARG")
        ok(all(len(l) <= larg for l in L) and any('Paiements corriges' in l for l in L) and any('liberees' in l for l in L), 'bas du Z : corrections et tables libérées, sur la largeur du papier')
        # — espèces validées par quelqu'un d'autre pendant la saisie —
        await pg.click(f'[data-surcor="{no2}"]'); await pg.click('[data-surch="carte"]')
        await J("no=>S.journal.push({ts:Date.now(),qui:'Autre',type:'ticket_annule',table:'',detail:no,montant:0,motif:'test'}) && sauve()", no2)
        n = await J("S.journal.length"); await pg.click('#surOk'); await pg.wait_for_timeout(250)
        ok(await J("S.journal.length") == n, 'ticket annulé ailleurs pendant la saisie : correction refusée')
        # — rechargement puis Z réel —
        await pg.wait_for_timeout(300); await pg.reload(); await pg.wait_for_timeout(1200); await pg.add_script_tag(path=SCRIPT); await pg.add_script_tag(path=SCRIPT)
        pp = (await J("calculeJour()"))['paiements']; assert pp == {'carte': 1000, 'especes': mt - 1000}, (pp, await J("JSON.stringify([S.ventes.map(v=>v.no),S.journal.map(j=>[j.type,j.detail,j.ts])])"))
        ok(True, 'après rechargement (et script chargé deux fois) : correction gardée')
        await pg.evaluate("()=>{MOI={nom:'Test'}; CAISSE_SAISIE=''; feuilleZ()}"); await pg.evaluate("el('okZ').click()"); await pg.evaluate("el('okZ').click()"); await pg.wait_for_timeout(700)
        zs = [e for e in pg.envois if e.get('action') == 'caisse_z']
        ok(len(zs) == 1 and zs[0]['z']['paiements'] == {'carte': 1000, 'especes': mt - 1000} and zs[0]['ventes'][0]['paiements'][0]['mode'] == 'carte' and len(zs[0]['ventes']) == 1, 'le Z envoyé au classeur porte les bons montants carte / espèces')
        ok(await J("S.ventes.length") == 0, 'journée remise à zéro comme d’habitude'); ok(not pg.errs, 'aucune erreur JavaScript ' + str(pg.errs)); await ctx.close()
        # — langues et petits écrans —
        for lg, mot, vw, sombre in (('es', 'Mesa ya cobrada', 390, False), ('pt', 'Mesa já cobrada', 390, False), ('ar', 'تم تحصيل', 390, False), ('fr', 'déjà encaissée', 320, True)):
            ctx, pg = await page(b, URL, vw, 640, lg, sombre=sombre); J = pg.evaluate
            ref, mt = await commande(pg); await J(GARDE, ref); await paie(pg); await finit(pg, mt); await J(REVIENT, ref); await pg.wait_for_timeout(200); await paie(pg)
            ok(mot in await pg.inner_text('#pan') and await deborde(pg) == 0, f'{lg} {vw} px : question traduite, rien ne déborde')
            await sur(pg, 'libere'); await J("aller('jour')"); await pg.wait_for_timeout(200)
            ok(await pg.evaluate("[...document.querySelectorAll('#jourCorps .zl *')].filter(e=>{const r=e.getBoundingClientRect(); return r.right>innerWidth+1||r.left<-1}).length") == 0, f'{lg} {vw} px : ligne du ticket avec deux boutons, rien ne déborde')
            await pg.click('[data-surcor]'); await pg.click('[data-surch="deux"]'); await pg.fill('#surCarte', '5')
            ok(await deborde(pg) == 0 and await pg.locator('#surOk').is_enabled(), f'{lg} {vw} px : correction utilisable')
            await pg.locator('#surOk').scroll_into_view_if_needed(); await pg.click('#surOk'); await pg.wait_for_timeout(200)
            ok((await J("calculeJour()"))['paiements'] == {'carte': 500, 'especes': mt - 500} and not pg.errs, f'{lg} {vw} px : correction enregistrée'); await ctx.close()
        await b.close()
    print(f'\n{len(OK)} vérifications encaissement sûr (parcours) passées.')
asyncio.run(main())
