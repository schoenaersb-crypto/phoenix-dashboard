/* Labo — « Il reste des tables ? » (prototype, 25/12/2026)
   Idée : sur la plateforme TheFork, 38 % des réservations se font moins de
   3 h avant le repas (TheFork Radar 2027, rapporté le 22/12/2026). Quand la
   salle est vide, l'équipe publie en un appui un petit message en 4 langues
   (statut WhatsApp, Facebook, post Google, discussion WhatsApp) : service et
   date du jour, tables libres, un vrai atout de la maison, et le WhatsApp.
   Rien ne part seul : la page ouvre le partage du téléphone, la personne
   choisit l'appli et appuie elle-même sur Publier / Envoyer.
   Aucune donnée inventée : horaires de cuisine, fermetures, jours complets et
   numéro viennent de data/infos.json du site public ; prix du lunch de
   lunch.json ; le nombre de tables est celui que la personne choisit. */
(function (racine, fabrique) {
  if (typeof module === 'object' && module.exports) module.exports = fabrique();
  else racine.Places = fabrique();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var JOUR_FERME = 3;                                   /* mercredi */
  var MARGE = 60;                                       /* message proposé jusqu'à 1 h avant la fermeture de la cuisine */
  var PRIX_LUNCH = { fr: '17,90 €', es: '17,90 €', en: '€17.90', nl: '€ 17,90' };   /* lunch.json : 3 services 17,90 € */
  var LANGUES = ['fr', 'es', 'en', 'nl'];
  /* Copie de secours de data/infos.json du site (25/12/2026), utilisée seulement si le site ne répond pas. */
  var SECOURS = {
    telephone_affiche: '+34 744 62 29 75', telephone_wa: '34744622975',
    horaires: { blocs: [{}, { lignes: [{ jours: { fr: 'Déjeuner' }, heures: '12:00 – 15:00' }, { jours: { fr: 'Dîner' }, heures: '18:00 – 22:00' }] }] },
    fermetures_exceptionnelles: { dates: [{ date: '2026-12-24', motif: 'complet' }, { date: '2026-12-25', motif: 'ferme' },
      { date: '2026-12-31', motif: 'complet' }, { date: '2027-01-01', motif: 'ferme' }] }
  };

  function hm(s) { var m = /^(\d{1,2}):(\d{2})$/.exec(String(s).trim()); return m ? parseInt(m[1], 10) * 60 + parseInt(m[2], 10) : null; }

  /* Règles lues dans infos.json : services de cuisine, jours sans réservation, téléphone. */
  function regles(infos, brut) {
    var r = { services: {}, bloque: {}, tel: null, wa: null, ok: false, fermLues: false, complet: false };
    if (!infos || typeof infos !== 'object') return r;
    if (typeof infos.telephone_affiche === 'string' && /^\+[\d ]{8,}$/.test(infos.telephone_affiche)) r.tel = infos.telephone_affiche;
    if (typeof infos.telephone_wa === 'string' && /^\d{8,15}$/.test(infos.telephone_wa)) r.wa = infos.telephone_wa;
    var blocs = (infos.horaires && infos.horaires.blocs) || [];
    blocs.forEach(function (b) {
      (b && b.lignes || []).forEach(function (l) {
        var nom = String(l && l.jours && l.jours.fr || '').toLowerCase();
        var k = /d[ée]jeuner/.test(nom) ? 'midi' : (/d[îi]ner/.test(nom) ? 'soir' : null);
        var m = /(\d{1,2}:\d{2})\s*[–-]\s*(\d{1,2}:\d{2})/.exec(String(l && l.heures || ''));
        if (!k || !m) return;
        var o = hm(m[1]), f = hm(m[2]);
        if (o != null && f != null && f > o) r.services[k] = { ouvre: o, ferme: f };
      });
    });
    var fe = infos.fermetures_exceptionnelles;
    r.fermLues = !!(fe && Array.isArray(fe.dates));
    var dates = r.fermLues ? fe.dates : [];
    dates.forEach(function (d) {
      if (!d || !/^\d{4}-\d{2}-\d{2}$/.test(String(d.date))) return;
      var sv = Array.isArray(d.services) && d.services.length
        ? d.services.map(function (s) { return s === 'diner' ? 'soir' : (s === 'dejeuner' || s === 'déjeuner' ? 'midi' : null); }).filter(Boolean)
        : ['midi', 'soir'];
      if (!sv.length) sv = ['midi', 'soir'];
      var motif = d.motif === 'complet' ? 'complet' : 'ferme';
      sv.forEach(function (s) { (r.bloque[d.date] = r.bloque[d.date] || {})[s] = motif; });
    });
    r.complet = !!(r.services.midi && r.services.soir && r.wa && r.tel && r.fermLues);
    if (brut) { r.ok = r.complet; return r; }
    /* Site lu mais partiel : on garde tout ce qu'il dit (surtout ses fermetures) et on ne prend
       dans la copie de secours que ce qui manque. Rien de lisible : non retenu. */
    var lu = !!(r.services.midi || r.services.soir || r.wa || r.tel || r.fermLues);
    if (!lu) return r;
    var S = REGLES_SECOURS;
    if (!r.services.midi) r.services.midi = S.services.midi;
    if (!r.services.soir) r.services.soir = S.services.soir;
    if (!r.tel) r.tel = S.tel;
    if (!r.wa) r.wa = S.wa;
    if (!r.fermLues) r.bloque = S.bloque;
    r.ok = true;
    return r;
  }
  var REGLES_SECOURS = regles(SECOURS, true);

  /* Heure de Madrid, quel que soit le fuseau du téléphone. */
  function madrid(d) {
    var f = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit',
      day: '2-digit', hour: '2-digit', minute: '2-digit', weekday: 'short', hour12: false });
    var p = {}; f.formatToParts(d).forEach(function (x) { p[x.type] = x.value; });
    var h = parseInt(p.hour, 10) % 24;
    var js = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }[p.weekday];
    return { iso: p.year + '-' + p.month + '-' + p.day, jour: js, minutes: h * 60 + parseInt(p.minute, 10), jj: p.day + '/' + p.month };
  }

  /* Ce que la page peut proposer maintenant. */
  function etat(maintenant, R) {
    R = R && R.ok ? R : REGLES_SECOURS;
    var m = madrid(maintenant);
    if (m.jour === JOUR_FERME) return { ferme: true, raison: 'mercredi', jour: m };
    var b = R.bloque[m.iso] || {};
    if (b.midi === 'ferme' && b.soir === 'ferme') return { ferme: true, raison: 'exceptionnel', jour: m };
    var s = {}, pourquoi = {};
    ['midi', 'soir'].forEach(function (k) {
      if (b[k]) { s[k] = false; pourquoi[k] = b[k]; return; }
      s[k] = m.minutes <= R.services[k].ferme - MARGE;
      if (!s[k]) pourquoi[k] = 'passe';
    });
    var choix = s.midi ? 'midi' : (s.soir ? 'soir' : null);
    /* Lunch le dimanche : non affiché (QG.md « le dimanche (pas de lunch) ») tant que Bastien ne l'a pas confirmé. */
    return { ferme: false, jour: m, services: s, pourquoi: pourquoi, choix: choix, lunch: m.jour !== 0, regles: R };
  }

  var JOURS = {
    fr: ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'],
    es: ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'],
    en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
    nl: ['zondag', 'maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag']
  };
  function h(l, min) {
    var H = Math.floor(min / 60), M = min % 60;
    if (l === 'en') { var h12 = H % 12 || 12; return h12 + (M ? ':' + ('0' + M).slice(-2) : '') + (H < 12 ? ' am' : ' pm'); }
    return H + (M ? (l === 'nl' ? '.' : ':') + ('0' + M).slice(-2) : '');
  }
  function plage(l, S) {
    if (l === 'fr') return h(l, S.ouvre) + ' h – ' + h(l, S.ferme) + ' h';
    if (l === 'es') return h(l, S.ouvre) + '–' + h(l, S.ferme) + ' h';
    if (l === 'en') return h(l, S.ouvre) + '–' + h(l, S.ferme);
    return h(l, S.ouvre) + '–' + h(l, S.ferme) + ' uur';
  }
  var T = {
    fr: { midi: 'ce midi', soir: 'ce soir',
          quelques: 'Il nous reste des tables {s}, {d} ({h}).', n1: 'Plus qu\'une table {s}, {d} ({h}).', n: 'Plus que {n} tables {s}, {d} ({h}).',
          terrasse: 'Terrasse ouverte.', resa: 'Réservez sur WhatsApp',
          pierre: 'Viandes cuites sur pierre de lave', pates: 'Pâtes fraîches maison', mer: 'Fruits de mer',
          lunch: 'Lunch du chef en 3 services, {p}' },
    es: { midi: 'este mediodía', soir: 'esta noche',
          quelques: 'Nos quedan mesas {s}, {d} ({h}).', n1: 'Solo nos queda una mesa {s}, {d} ({h}).', n: 'Solo nos quedan {n} mesas {s}, {d} ({h}).',
          terrasse: 'Terraza abierta.', resa: 'Reserva por WhatsApp',
          pierre: 'Carnes a la piedra volcánica', pates: 'Pasta fresca casera', mer: 'Marisco',
          lunch: 'Menú del chef de 3 platos, {p}' },
    en: { midi: 'for lunch today', soir: 'tonight',
          quelques: 'We still have tables {s}, {d} ({h}).', n1: 'Just one table left {s}, {d} ({h}).', n: 'Only {n} tables left {s}, {d} ({h}).',
          terrasse: 'Terrace open.', resa: 'Book on WhatsApp',
          pierre: 'Meats cooked on hot lava stone', pates: 'Homemade fresh pasta', mer: 'Seafood',
          lunch: 'Chef\'s 3-course lunch, {p}' },
    nl: { midi: 'vanmiddag', soir: 'vanavond',
          quelques: 'We hebben {s} ({d}, {h}) nog tafels vrij.', n1: 'We hebben {s} ({d}, {h}) nog maar één tafel vrij.', n: 'We hebben {s} ({d}, {h}) nog maar {n} tafels vrij.',
          terrasse: 'Terras open.', resa: 'Reserveer via WhatsApp',
          pierre: 'Vlees op hete lavasteen', pates: 'Huisgemaakte verse pasta', mer: 'Zeevruchten',
          lunch: 'Driegangenlunch van de chef, {p}' }
  };
  var ATOUTS = ['pierre', 'pates', 'mer', 'lunch'];

  /* Une valeur de tables acceptée : 'quelques' ou un entier de 1 à 30. */
  function tablesOk(t) {
    if (t === 'quelques') return true;
    return typeof t === 'number' && t === Math.floor(t) && t >= 1 && t <= 30;
  }

  function ligne(l, o, e) {
    var L = T[l];
    var tpl = o.tables === 'quelques' ? L.quelques : (o.tables === 1 ? L.n1 : L.n.replace('{n}', o.tables));
    var d = JOURS[l][e.jour.jour] + ' ' + e.jour.jj;
    var t = tpl.replace('{s}', L[o.service]).replace('{d}', d).replace('{h}', plage(l, e.regles.services[o.service]));
    var at = (o.atouts || []).filter(function (a) { return ATOUTS.indexOf(a) >= 0 && (a !== 'lunch' || (o.service === 'midi' && e.lunch)); })
      .map(function (a) { return L[a].replace('{p}', PRIX_LUNCH[l]); });
    if (at.length) t += ' ' + at.join(' · ') + '.';
    if (o.terrasse) t += ' ' + L.terrasse;
    return t;
  }

  /* Le message complet. Renvoie { ok, texte, lignes } ou { ok:false, erreur }. */
  function message(o, maintenant, R) {
    o = o || {};
    var e = etat(maintenant || new Date(), R);
    if (e.ferme) return { ok: false, erreur: e.raison === 'mercredi' ? 'ferme_mercredi' : 'ferme_exceptionnel' };
    if (o.service !== 'midi' && o.service !== 'soir') return { ok: false, erreur: 'service' };
    if (!e.services[o.service]) return { ok: false, erreur: e.pourquoi[o.service] === 'passe' ? 'trop_tard' : (e.pourquoi[o.service] === 'complet' ? 'complet' : 'ferme_service') };
    if (!tablesOk(o.tables)) return { ok: false, erreur: 'tables' };
    var langs = LANGUES.filter(function (l) { return (o.langues || LANGUES).indexOf(l) >= 0; });
    if (!langs.length) return { ok: false, erreur: 'langues' };
    var vus = {}, at = (o.atouts || []).filter(function (a) { if (vus[a]) return false; vus[a] = 1; return true; });
    var o2 = { service: o.service, tables: o.tables, atouts: at, terrasse: !!o.terrasse };
    var lignes = langs.map(function (l) { return { lang: l, texte: ligne(l, o2, e) }; });
    var R2 = e.regles;
    var resa = '📲 ' + langs.map(function (l) { return T[l].resa; }).join(' / ') + ' : ' + R2.tel + ' · wa.me/' + R2.wa;
    var texte = 'Brasserie Phoenix · Torrevieja\n\n' + lignes.map(function (x) { return x.texte; }).join('\n') + '\n\n' + resa;
    return { ok: true, texte: texte, lignes: lignes, entete: 'Brasserie Phoenix · Torrevieja', resa: resa, service: o.service, jour: e.jour.iso };
  }

  return { madrid: madrid, etat: etat, message: message, regles: regles, tablesOk: tablesOk,
           LANGUES: LANGUES, ATOUTS: ATOUTS, REGLES_SECOURS: REGLES_SECOURS, PRIX_LUNCH: PRIX_LUNCH };
}));
