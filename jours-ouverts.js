/* Jours sans réservation, lus dans la même liste que le site public (data/infos.json).
   Le moteur refuse aussi ces jours : ici, le client le sait avant d'envoyer. */
(function (racine, fabrique) {
  if (typeof module === 'object' && module.exports) module.exports = fabrique();
  else racine.JoursOuverts = fabrique();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var SOURCE = '/brasserie-phoenix-site/data/infos.json';
  var dates = [{ date: '2026-12-31', motif: 'complet' }, { date: '2027-01-01', motif: 'ferme' }];
  var T = {
    fr: { mercredi: 'Nous sommes fermés le mercredi. Choisissez un autre jour.', ferme: 'Nous sommes fermés ce jour-là. Choisissez un autre jour.', complet: 'Nous sommes complets ce jour-là. Choisissez un autre jour.', passe: 'Cette heure est déjà passée. Choisissez-en une autre.' },
    es: { mercredi: 'Cerramos los miércoles. Elija otro día.', ferme: 'Ese día estamos cerrados. Elija otro día.', complet: 'Ese día estamos completos. Elija otro día.', passe: 'Esa hora ya ha pasado. Elija otra.' },
    en: { mercredi: 'We are closed on Wednesdays. Please choose another day.', ferme: 'We are closed that day. Please choose another day.', complet: 'We are fully booked that day. Please choose another day.', passe: 'That time has already passed. Please choose another one.' },
    nl: { mercredi: 'Op woensdag zijn we gesloten. Kies een andere dag.', ferme: 'Die dag zijn we gesloten. Kies een andere dag.', complet: 'Die dag zijn we volzet. Kies een andere dag.', passe: 'Dat uur is al voorbij. Kies een ander uur.' }
  };
  function madrid(quand) {
    var o = {};
    new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false })
      .formatToParts(quand || new Date()).forEach(function (p) { o[p.type] = p.value; });
    return { jour: o.year + '-' + o.month + '-' + o.day, heure: (o.hour === '24' ? '00' : o.hour) + ':' + o.minute };
  }
  /* '' = on peut réserver ; sinon mercredi, ferme, complet ou passe */
  function motif(date, heure, quand) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) return '';
    var p = date.split('-'), m = madrid(quand);
    if (new Date(Date.UTC(+p[0], +p[1] - 1, +p[2], 12)).getUTCDay() === 3) return 'mercredi';
    var service = parseInt(heure, 10) >= 17 ? 'diner' : 'dejeuner';
    var x = dates.filter(function (j) { return j.date === date && (!j.services || (heure && j.services.indexOf(service) >= 0)); })[0];
    if (x) return x.motif === 'complet' ? 'complet' : 'ferme';
    return heure && date === m.jour && heure <= m.heure ? 'passe' : '';
  }
  function texte(langue, date, heure, quand) { var k = motif(date, heure, quand); return k ? (T[langue] || T.fr)[k] : ''; }
  function charge(apres) {
    return fetch(SOURCE, { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      var l = j && j.fermetures_exceptionnelles && j.fermetures_exceptionnelles.dates;
      if (Array.isArray(l)) { dates = l; if (apres) apres(); }
    }).catch(function () {});
  }
  return { madrid: madrid, motif: motif, texte: texte, charge: charge };
}));
