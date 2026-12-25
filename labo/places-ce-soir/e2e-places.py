# python3 labo/places-ce-soir/e2e-places.py — page dans Chromium (iPhone 13, 320 px sombre), aucun envoi
import asyncio, os, sys, urllib.parse
from playwright.async_api import async_playwright

ICI = os.path.dirname(os.path.abspath(__file__))
URL = 'file://' + os.path.join(ICI, 'index.html')
CAP = os.environ.get('CAPTURES', '')
n = 0; ko = 0
def ok(c, m):
    global n, ko
    n += 1
    if not c:
        ko += 1; print('ÉCHEC : ' + m)

PARTAGE = """window.__part = []; navigator.share = function(d){ window.__part.push(d.text); return Promise.resolve(); };"""

async def page(b, quand, dev=None, dark=False, init='', w=None):
    ctx = await b.new_context(**(dev or {}), color_scheme='dark' if dark else 'light', **({'viewport': {'width': w, 'height': 640}} if w else {}))
    pg = await ctx.new_page()
    erreurs = []
    pg.on('pageerror', lambda e: erreurs.append(str(e)))
    if init: await pg.add_init_script(init)
    await pg.goto(URL + '?exemple=1&maintenant=' + urllib.parse.quote(quand))
    return ctx, pg, erreurs

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        iphone = p.devices['iPhone 13']

        # 1. Samedi 17 h à Madrid : soir proposé, partage en 1 appui
        ctx, pg, err = await page(b, '2026-12-26T16:00:00Z', iphone, init=PARTAGE)
        ok(await pg.locator('[data-service="soir"]').get_attribute('aria-pressed') == 'true', 'soir présélectionné à 17 h')
        ok(await pg.locator('[data-service="midi"]').is_disabled(), 'midi grisé à 17 h')
        ok(await pg.locator('#bas').is_hidden() and 'Combien de tables' in await pg.locator('#apercu').inner_text(), 'rien à partager tant que les tables ne sont pas choisies')
        await pg.click('[data-tables="quelques"]')
        ap = await pg.locator('#apercu').inner_text()
        ok('Il nous reste des tables ce soir, samedi 26/12' in ap and 'esta noche, sábado 26/12' in ap and 'tonight, Saturday 26/12' in ap and 'vanavond (zaterdag 26/12' in ap, 'aperçu 4 langues datées')
        ok(await pg.locator('#apercu [lang="nl"]').count() == 1 and await pg.locator('#apercu [lang="es"]').count() == 1, 'langue marquée sur chaque ligne')
        await pg.click('#partager')
        part = await pg.evaluate('window.__part')
        ok(len(part) == 1 and __import__('re').sub(r'\n+', '\n', part[0]) == __import__('re').sub(r'\n+', '\n', ap), 'texte partagé = aperçu, en 2 appuis')
        ok('Brasserie Phoenix · Torrevieja' in part[0] and 'wa.me/34744622975' in part[0], 'texte complet')
        if CAP: await pg.screenshot(path=os.path.join(CAP, 'places-iphone.png'), full_page=False)
        # tout tient sans défiler horizontalement ; bouton Partager visible sans défiler
        ok(await pg.evaluate('document.documentElement.scrollWidth <= innerWidth'), 'pas de débordement iPhone')
        cs = await pg.evaluate("[getComputedStyle(document.getElementById('partager')).backgroundColor, getComputedStyle(document.getElementById('partager')).color]")
        ok(cs == ['rgb(22, 54, 74)', 'rgb(255, 255, 255)'], 'Partager blanc sur bleu marine (contraste 12:1)')
        bb = await pg.locator('#partager').bounding_box()
        ok(bb and bb['y'] + bb['height'] <= iphone['viewport']['height'] and bb['height'] >= 44, 'Partager visible et assez grand')
        # 3 tables + fruits de mer + terrasse : 3 appuis
        await pg.click('[data-tables="3"]'); await pg.click('[data-atout="mer"]'); await pg.click('[data-terrasse="1"]')
        ap = await pg.locator('#apercu').inner_text()
        ok('Plus que 3 tables ce soir' in ap and 'Fruits de mer' in ap and 'Terrasse ouverte.' in ap, 'choix repris dans le texte')
        ok('Lunch' not in ap and not await pg.locator('[data-atout="lunch"]').count(), 'pas de lunch le soir')
        # langue retirée puis toutes retirées
        for l in ['fr', 'es', 'en']: await pg.click('[data-langue="%s"]' % l)
        ap = await pg.locator('#apercu').inner_text()
        ok('ce soir' not in ap and 'vanavond' in ap, 'NL seul')
        await pg.click('[data-langue="nl"]')
        ok('au moins une langue' in await pg.locator('#apercu').inner_text() and await pg.locator('#bas').is_hidden(), 'aucune langue : boutons cachés')
        ok(not err, 'aucune erreur JavaScript : ' + ';'.join(err))
        await ctx.close()

        # 2. Mémoire : atouts et langues gardés au rechargement
        ctx, pg, err = await page(b, '2026-12-26T16:00:00Z', iphone)
        await pg.click('[data-tables="2"]'); await pg.click('[data-atout="pates"]'); await pg.click('[data-langue="es"]')
        await pg.reload()
        ap = await pg.locator('#apercu').inner_text()
        ok(await pg.locator('[data-tables="quelques"]').get_attribute('aria-pressed') == 'false', 'nombre de tables jamais gardé')
        await pg.click('[data-tables="2"]')
        ap = await pg.locator('#apercu').inner_text()
        ok('Pâtes fraîches maison' in ap and 'esta noche' not in ap, 'choix gardés après rechargement')
        await ctx.close()

        # 3. Samedi midi : lunch proposé, 17,90 €
        ctx, pg, err = await page(b, '2026-12-26T10:30:00Z', iphone)
        ok(await pg.locator('[data-service="midi"]').get_attribute('aria-pressed') == 'true', 'midi à 11 h 30')
        await pg.click('[data-tables="4"]'); await pg.click('[data-atout="lunch"]')
        ok('Lunch du chef en 3 services, 17,90 €' in await pg.locator('#apercu').inner_text(), 'lunch annoncé le midi')
        await pg.click('[data-service="soir"]')
        ok('17,90' not in await pg.locator('#apercu').inner_text(), 'passage au soir : lunch retiré')
        await ctx.close()

        # 4. Dimanche midi : pas de bouton lunch
        ctx, pg, err = await page(b, '2026-12-27T10:30:00Z', iphone)
        ok(await pg.locator('[data-atout="lunch"]').count() == 0, 'dimanche : pas de lunch')
        await ctx.close()

        # 5. Mercredi, 25/12, 1/1 et 21 h 30 : rien à partager
        for quand, attendu, lib in [('2026-12-30T17:00:00Z', 'mercredi', 'mercredi'), ('2026-12-25T17:00:00Z', 'exceptionnelle', '25/12'),
                                    ('2027-01-01T11:00:00Z', 'exceptionnelle', '01/01'), ('2026-12-26T20:30:00Z', 'Trop tard', '21 h 30'),
                                    ('2026-12-31T16:00:00Z', 'Complet aujourd', '31/12 complet')]:
            ctx, pg, err = await page(b, quand, iphone, init=PARTAGE)
            t = await pg.locator('main').inner_text()
            ok(attendu in t and await pg.locator('#bas').is_hidden(), lib + ' : aucun bouton de partage')
            await ctx.close()

        # 6. L'heure passe pendant que la page est ouverte : appui refusé, page remise à jour
        ctx = await b.new_context(**iphone); pg = await ctx.new_page()
        await pg.add_init_script(PARTAGE)
        await pg.clock.install(time=__import__('datetime').datetime(2026, 12, 26, 19, 59, 0, tzinfo=__import__('datetime').timezone.utc))
        await pg.goto(URL)
        await pg.click('[data-tables="quelques"]')
        ok(await pg.locator('#bas').is_visible(), '20 h 59 : partage possible')
        await pg.clock.set_system_time(__import__('datetime').datetime(2026, 12, 26, 20, 2, 0, tzinfo=__import__('datetime').timezone.utc))
        await pg.click('#partager')
        ok(await pg.evaluate('window.__part.length') == 0, '21 h 02 : rien partagé')
        ok('Trop tard' in await pg.locator('main').inner_text(), 'page remise à l\'heure')
        await ctx.close()
        ctx = await b.new_context(**iphone); pg = await ctx.new_page()
        await pg.clock.install(time=__import__('datetime').datetime(2026, 12, 26, 19, 59, 0, tzinfo=__import__('datetime').timezone.utc))
        await pg.goto(URL)
        await pg.clock.fast_forward('03:00')
        ok(await pg.locator('#bas').is_hidden() and 'Trop tard' in await pg.locator('main').inner_text(), 'page laissée ouverte : se met à l\'heure seule')
        await ctx.close()
        ctx = await b.new_context(**iphone); pg = await ctx.new_page()
        await pg.add_init_script(PARTAGE)
        await pg.clock.install(time=__import__('datetime').datetime(2026, 12, 26, 12, 58, 0, tzinfo=__import__('datetime').timezone.utc))
        await pg.goto(URL)
        await pg.click('[data-tables="2"]')
        ok(await pg.locator('[data-service="midi"]').get_attribute('aria-pressed') == 'true', '13 h 58 : midi choisi')
        await pg.clock.fast_forward('04:00')
        ok(await pg.locator('[data-service="soir"]').get_attribute('aria-pressed') == 'false' and await pg.locator('#bas').is_hidden(), 'midi passé : pas de bascule silencieuse vers le soir')
        ok('plus possible' in await pg.locator('#avert').inner_text(), 'avertissement affiché')
        await pg.click('[data-service="soir"]')
        ok(await pg.locator('#bas').is_visible() and 'ce soir' in await pg.locator('#apercu').inner_text(), 'soir choisi à la main')
        n0 = await pg.evaluate('document.activeElement && document.activeElement.dataset.service')
        await pg.clock.fast_forward('02:00')
        ok(await pg.evaluate('document.activeElement && document.activeElement.dataset.service') == n0, 'pas de redessin inutile chaque minute (focus gardé)')
        await ctx.close()

        # 6b. Page restée ouverte la nuit : rien de la veille n'est reproposé
        ctx = await b.new_context(**iphone); pg = await ctx.new_page()
        await pg.add_init_script(PARTAGE)
        await pg.clock.install(time=__import__('datetime').datetime(2026, 12, 26, 19, 30, 0, tzinfo=__import__('datetime').timezone.utc))
        await pg.goto(URL)
        await pg.click('[data-tables="3"]'); await pg.click('[data-terrasse="1"]')
        await pg.clock.fast_forward('40:00')
        ok('Trop tard' in await pg.locator('main').inner_text(), '21 h 10 : trop tard')
        await pg.clock.fast_forward('14:00:00')
        ok(await pg.locator('#bas').is_hidden(), 'lendemain 11 h 10 : rien de prêt à partager')
        ok(await pg.locator('[data-tables="3"]').get_attribute('aria-pressed') == 'false' and await pg.locator('[data-terrasse="1"]').get_attribute('aria-pressed') == 'false', 'tables et terrasse de la veille oubliées')
        await pg.click('[data-tables="2"]')
        ok('dimanche 27/12' in await pg.locator('#apercu').inner_text(), 'nouveau jour daté')
        await pg.reload()
        ok(await pg.locator('[data-terrasse="1"]').get_attribute('aria-pressed') == 'false', 'terrasse jamais gardée au rechargement')
        await ctx.close()

        # 6c. Soir fermé sur le site, midi passé : bonne raison affichée (en ligne)
        ctx = await b.new_context(**iphone); pg = await ctx.new_page()
        import json as _j2
        inf2 = _j2.load(open('/home/claude/brasserie-phoenix-site/docs/data/infos.json', encoding='utf-8'))
        inf2['fermetures_exceptionnelles']['dates'].append({'date': '2026-12-26', 'motif': 'ferme', 'services': ['diner']})
        html2 = open(os.path.join(ICI, 'index.html'), encoding='utf-8').read(); js2 = open(os.path.join(ICI, 'places.js'), encoding='utf-8').read()
        async def route6(r):
            u = r.request.url
            if u.endswith('places.js'): await r.fulfill(body=js2, content_type='application/javascript')
            elif u.endswith('/data/infos.json'): await r.fulfill(body=_j2.dumps(inf2), content_type='application/json')
            else: await r.fulfill(body=html2, content_type='text/html')
        await pg.route('https://schoenaersb-crypto.github.io/**', route6)
        await pg.clock.install(time=__import__('datetime').datetime(2026, 12, 26, 14, 0, 0, tzinfo=__import__('datetime').timezone.utc))
        await pg.goto('https://schoenaersb-crypto.github.io/phoenix-dashboard/labo/places-ce-soir/')
        await pg.wait_for_timeout(400)
        ok('Fermé ce soir' in await pg.locator('main').inner_text(), 'soir fermé : « Fermé ce soir », pas « Trop tard »')
        await ctx.close()

        # 7. Sans navigator.share : WhatsApp en secours ; Copier
        ctx = await b.new_context(**iphone); pg = await ctx.new_page()
        await pg.add_init_script("delete Navigator.prototype.share; window.__nav=[];")
        await pg.goto(URL + '?maintenant=2026-12-26T16:00:00Z')
        await pg.click('[data-tables="quelques"]')
        req = []
        async def rwa(r):
            req.append(r.request.url); await r.fulfill(body='ok', content_type='text/html')
        await pg.route('https://wa.me/**', rwa)
        await pg.click('#partager'); await pg.wait_for_timeout(400)
        ok(req and req[0].startswith('https://wa.me/?text=') and 'Brasserie%20Phoenix' in req[0], 'sans partage natif : WhatsApp avec le texte')
        await ctx.close()
        ctx = await b.new_context(**iphone, permissions=['clipboard-read', 'clipboard-write']); pg = await ctx.new_page()
        await pg.goto(URL + '?maintenant=2026-12-26T16:00:00Z')
        await pg.click('[data-tables="1"]')
        await pg.click('#copier'); await pg.wait_for_timeout(300)
        ok('Copié' in await pg.locator('#toast').inner_text(), 'copie confirmée')
        await ctx.close()

        # 8. 320 px sombre, stockage bloqué
        ctx, pg, err = await page(b, '2026-12-26T16:00:00Z', None, dark=True, w=320,
                                  init="Object.defineProperty(window,'localStorage',{get(){throw new Error('bloqué')}});")
        await pg.click('[data-tables="5"]')
        ok(await pg.locator('#apercu').count() == 1 and 'Brasserie Phoenix' in await pg.locator('#apercu').inner_text(), 'marche sans stockage')
        await pg.click('[data-atout="mer"]')
        ok('Fruits de mer' in await pg.locator('#apercu').inner_text(), 'choix sans stockage')
        ok(await pg.evaluate('document.documentElement.scrollWidth <= 320'), 'pas de débordement à 320 px')
        bg = await pg.evaluate("getComputedStyle(document.body).backgroundColor")
        ok(bg == 'rgb(15, 30, 40)', 'thème sombre appliqué')
        if CAP: await pg.screenshot(path=os.path.join(CAP, 'places-320-sombre.png'), full_page=True)
        ok(not err, 'aucune erreur JS sans stockage : ' + ';'.join(err))
        await ctx.close()

        # 9. En ligne (https), ?maintenant ignoré
        ctx = await b.new_context(**iphone); pg = await ctx.new_page()
        html = open(os.path.join(ICI, 'index.html'), encoding='utf-8').read()
        js = open(os.path.join(ICI, 'places.js'), encoding='utf-8').read()
        import json as _j
        inf = _j.load(open('/home/claude/brasserie-phoenix-site/docs/data/infos.json', encoding='utf-8'))
        inf['fermetures_exceptionnelles']['dates'].append({'date': '2026-12-26', 'motif': 'ferme'})
        site = _j.dumps(inf)
        async def route(r):
            u = r.request.url
            if u.endswith('places.js'): await r.fulfill(body=js, content_type='application/javascript')
            elif u.endswith('/brasserie-phoenix-site/data/infos.json'): await r.fulfill(body=site, content_type='application/json')
            else: await r.fulfill(body=html, content_type='text/html')
        await pg.route('https://schoenaersb-crypto.github.io/**', route)
        await pg.clock.install(time=__import__('datetime').datetime(2026, 12, 26, 16, 0, 0, tzinfo=__import__('datetime').timezone.utc))
        await pg.goto('https://schoenaersb-crypto.github.io/phoenix-dashboard/labo/places-ce-soir/?maintenant=2026-12-30T17:00:00Z')
        await pg.wait_for_timeout(500)
        t = await pg.locator('main').inner_text()
        ok('mercredi' not in t, 'en ligne : ?maintenant ignoré')
        ok('exceptionnelle' in t, 'en ligne : fermeture lue dans infos.json (26/12 fictif)')
        await ctx.close()

        # 10. Site injoignable en ligne : liste de secours, page utilisable
        ctx = await b.new_context(**iphone); pg = await ctx.new_page()
        async def route2(r):
            u = r.request.url
            if u.endswith('places.js'): await r.fulfill(body=js, content_type='application/javascript')
            elif '/brasserie-phoenix-site/' in u: await r.abort()
            else: await r.fulfill(body=html, content_type='text/html')
        await pg.route('https://schoenaersb-crypto.github.io/**', route2)
        await pg.clock.install(time=__import__('datetime').datetime(2026, 12, 26, 16, 0, 0, tzinfo=__import__('datetime').timezone.utc))
        await pg.goto('https://schoenaersb-crypto.github.io/phoenix-dashboard/labo/places-ce-soir/')
        await pg.wait_for_timeout(500)
        await pg.click('[data-tables="quelques"]')
        ok(await pg.locator('#bas').is_visible() and 'copie de secours' in await pg.locator('main').inner_text() and not await pg.locator('#partager').is_disabled(), 'site injoignable : secours, partage possible')
        await ctx.close()
        # 11. Site lent : boutons bloqués pendant la lecture, débloqués à 6 s au plus
        ctx = await b.new_context(**iphone); pg = await ctx.new_page()
        async def route3(r):
            u = r.request.url
            if u.endswith('places.js'): await r.fulfill(body=js, content_type='application/javascript')
            elif '/brasserie-phoenix-site/' in u:
                await asyncio.sleep(30); 
                try: await r.abort()
                except Exception: pass
            else: await r.fulfill(body=html, content_type='text/html')
        await pg.route('https://schoenaersb-crypto.github.io/**', route3)
        await pg.clock.install(time=__import__('datetime').datetime(2026, 12, 26, 16, 0, 0, tzinfo=__import__('datetime').timezone.utc))
        await pg.goto('https://schoenaersb-crypto.github.io/phoenix-dashboard/labo/places-ce-soir/')
        await pg.click('[data-tables="2"]')
        ok(await pg.locator('#partager').is_disabled() and await pg.locator('#lecture').count() == 1, 'lecture du site en cours : partage bloqué')
        await pg.clock.fast_forward(6500)
        ok(not await pg.locator('#partager').is_disabled() and await pg.locator('#lecture').count() == 0, 'après 6 s : partage débloqué (secours)')
        await ctx.close()
        await b.close()
    print((str(ko) + ' échec(s) sur ' + str(n)) if ko else (str(n) + ' vérifications page « places ce soir » passées.'))
    sys.exit(1 if ko else 0)

asyncio.run(main())
