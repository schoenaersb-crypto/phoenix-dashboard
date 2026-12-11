/* Labo 11/12/2026 — Checklist d'ouverture / fermeture et relevé des températures.
   Logique pure (aucun accès à la page) : testable avec node (test-checklist.js).
   Idée reprise de Lightspeed K-Series « Tasks » (What's New, juin 2026) : listes planifiées
   (jour, semaine, mois) + récapitulatif envoyé au gérant avec le taux de réalisation.
   Seuils de température : Real Decreto 3484/2000, art. 7.1 (comidas preparadas) —
   congelées ≤ -18 °C ; réfrigérées plus de 24 h ≤ 4 °C (≤ 8 °C si moins de 24 h). */
(function (racine) {
  'use strict';

  var SEUILS = { frigo: { max: 4 }, congelateur: { max: -18 } };
  var MOMENTS = ['ouverture', 'fermeture'];

  function pad(n) { return (n < 10 ? '0' : '') + n; }

  /* Jour de service à Madrid, coupure à 5 h (un relevé à 1 h du matin compte pour la veille). */
  function jourService(date) {
    var d = date instanceof Date ? date : new Date(date);
    var moins5 = new Date(d.getTime() - 5 * 3600 * 1000);
    var p = {};
    new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit' })
      .formatToParts(moins5).forEach(function (x) { p[x.type] = x.value; });
    return p.year + '-' + p.month + '-' + p.day;
  }

  function jourValide(j) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(j || ''))) return false;
    var d = new Date(j + 'T12:00:00Z');
    return !isNaN(d) && d.toISOString().slice(0, 10) === j;
  }
  function jourSemaine(j) { return new Date(j + 'T12:00:00Z').getUTCDay(); } /* 0 = dimanche */
  function estMercredi(j) { return jourSemaine(j) === 3; }
  function ajoute(j, n) { var d = new Date(j + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
  function ouvertSuivant(j) { return estMercredi(j) ? ajoute(j, 1) : j; }

  /* Date d'échéance d'un élément dans la période qui contient le jour j (ou null pour « tous les jours »). */
  function echeancePeriode(item, j) {
    if (item.freq === 'semaine') {
      var cible = Number(item.jour); /* 0..6 */
      var ecart = (jourSemaine(j) - cible + 7) % 7;
      return ouvertSuivant(ajoute(j, -ecart));
    }
    if (item.freq === 'mois') {
      var n = Math.min(Math.max(Number(item.jour) || 1, 1), 28);
      var deb = j.slice(0, 8) + pad(n);
      if (deb > j) { /* échéance du mois précédent */
        var m = new Date(j.slice(0, 8) + '01T12:00:00Z'); m.setUTCMonth(m.getUTCMonth() - 1);
        deb = m.toISOString().slice(0, 8) + pad(n);
      }
      return ouvertSuivant(deb);
    }
    return null;
  }

  /* Fin (exclue) de la période ouverte à l'échéance e : +7 jours, ou l'échéance du mois suivant. */
  function finPeriode(item, e) {
    if (item.freq === 'semaine') return ajoute(e, 7);
    var n = Math.min(Math.max(Number(item.jour) || 1, 1), 28);
    var m = new Date(e.slice(0, 8) + '01T12:00:00Z'); m.setUTCMonth(m.getUTCMonth() + 1);
    return ouvertSuivant(m.toISOString().slice(0, 8) + pad(n));
  }

  /* Clé sous laquelle on range la case cochée : par jour pour le quotidien, par échéance sinon. */
  function cle(item, j) {
    var e = echeancePeriode(item, j);
    return item.id + '@' + (e || j);
  }

  /* Éléments à montrer le jour j pour un moment. Un hebdo/mensuel non fait reste visible
     (« en retard ») jusqu'à la fin de sa période (7 jours / jusqu'à la prochaine échéance). */
  function aFaire(liste, j, moment, coches) {
    if (!jourValide(j) || estMercredi(j)) return [];
    coches = coches || {};
    return (liste || []).filter(function (it) {
      if (!it || it.moment !== moment || it.actif === false) return false;
      if (!it.freq || it.freq === 'jour') return true;
      var e = echeancePeriode(it, j);
      if (!e || e > j) return false;
      return j < finPeriode(it, e);
    }).map(function (it) {
      var k = cle(it, j), c = coches[k];
      var e = echeancePeriode(it, j);
      return { item: it, cle: k, fait: !!(c && c.fait), par: c && c.par || '', heure: c && c.heure || '',
        valeur: c && c.valeur, enRetard: !!(e && e < j && !(c && c.fait)), echeance: e };
    });
  }

  /* Lecture d'une température tapée au doigt : « 3,5 », « 3.5 », « -18 », « −18 », « 3 °C ». */
  function lireNombre(txt) {
    var s = String(txt == null ? '' : txt).trim().replace(/[−–—]/g, '-').replace(/\s*°?\s*c?$/i, '').replace(',', '.');
    if (!/^-?\d{1,3}(\.\d{1,2})?$/.test(s)) return null;
    return Number(s);
  }

  /* Verdict d'un relevé : ok / alerte (hors seuil) / douteux (signe oublié, frigo très froid, valeur impossible) / vide.
     confirme = la personne a relu et confirme la valeur : un « douteux » devient alors alerte (congélateur au-dessus de 0)
     ou ok (frigo très froid) ; une valeur impossible reste refusée. */
  function verdictTemp(type, txt, confirme) {
    if (txt == null || String(txt).trim() === '') return { etat: 'vide' };
    var v = lireNombre(txt);
    if (v === null) return { etat: 'illisible' };
    var s = SEUILS[type];
    if (!s) return { etat: 'illisible' };
    if (v < -40 || v > 40) return { etat: 'douteux', valeur: v, raison: 'impossible' };
    if (!confirme && type === 'congelateur' && v > 0) return { etat: 'douteux', valeur: v, raison: 'signe' };
    if (!confirme && type === 'frigo' && v < -5) return { etat: 'douteux', valeur: v, raison: 'froid' };
    if (v > s.max) return { etat: 'alerte', valeur: v, max: s.max };
    return { etat: 'ok', valeur: v, max: s.max };
  }

  /* Taux de réalisation d'un moment (éléments à faire ce jour-là). */
  function taux(lignes) {
    var tot = lignes.length, ok = lignes.filter(function (l) { return l.fait; }).length;
    return { faits: ok, total: tot, pct: tot ? Math.round(ok * 100 / tot) : null };
  }

  function jjmmaaaa(j) { return j.slice(8) + '/' + j.slice(5, 7) + '/' + j.slice(0, 4); }

  /* Récapitulatif texte du jour (pour WhatsApp / e-mail au gérant), dans la langue choisie.
     Un relevé confirmé garde ses relevés précédents (precedents) : le récap montre le dernier et signale l'alerte du jour. */
  function recap(liste, j, coches, T, nomItem) {
    T = T || function (k) { return k; };
    nomItem = nomItem || function (it) { return it.nom; };
    if (estMercredi(j)) return T('recap_ferme').replace('{j}', jjmmaaaa(j));
    var out = [T('recap_titre').replace('{j}', jjmmaaaa(j))];
    var alertes = [];
    MOMENTS.forEach(function (m) {
      var l = aFaire(liste, j, m, coches), t = taux(l);
      if (!t.total) return;
      out.push(T('m_' + m) + ' : ' + t.faits + '/' + t.total + ' (' + t.pct + ' %)');
      l.forEach(function (x) {
        var c = coches[x.cle];
        if (x.item.type === 'temp' && c) {
          (c.precedents || []).concat(x.fait ? [c] : []).forEach(function (r) {
            var v = verdictTemp(x.item.temp, r.valeur, true);
            if (v.etat === 'alerte') alertes.push('⚠ ' + nomItem(x.item) + ' : ' + String(r.valeur).replace('.', ',') + ' °C' + (r.heure ? ' (' + r.heure + ')' : '') + (r.action ? ' — ' + T(r.action) : ''));
          });
        }
        if (!x.fait) out.push('  ✗ ' + nomItem(x.item) + (x.enRetard ? ' (' + T('retard') + ')' : ''));
      });
    });
    if (out.length === 1) out.push(T('vide'));
    if (alertes.length) { out.push(T('recap_alertes')); out = out.concat(alertes); }
    else out.push(T('recap_temp_ok'));
    return out.join('\n');
  }

  /* Registre CSV (APPCC) de toutes les températures enregistrées, relevés précédents compris, y compris des appareils
     retirés de la liste (actif:false). Séparateur « ; » et virgule décimale (Excel espagnol). */
  function csvTemperatures(liste, coches, nomItem, T) {
    nomItem = nomItem || function (it) { return typeof it.nom === 'string' ? it.nom : (it.nom && it.nom.fr) || it.id; };
    T = T || function (k) { return k; };
    var parId = {}; (liste || []).forEach(function (it) { parId[it.id] = it; });
    var lignes = [['csv_jour', 'csv_heure', 'csv_appareil', 'csv_temp', 'csv_seuil', 'csv_verdict', 'csv_action', 'csv_par'].map(T)];
    var dec = function (n) { return n == null ? '' : String(n).replace('.', ','); };
    Object.keys(coches || {}).sort().forEach(function (k) {
      var c = coches[k], id = k.split('@')[0], it = parId[id];
      if (!it || it.type !== 'temp' || !c) return;
      (c.precedents || []).concat(c.fait ? [c] : []).forEach(function (r) {
        var v = verdictTemp(it.temp, r.valeur, true);
        lignes.push([r.jour || c.jour || k.split('@')[1], r.heure || '', nomItem(it), dec(v.valeur == null ? r.valeur : v.valeur),
          dec(SEUILS[it.temp].max), T('v_' + v.etat), r.action ? T(r.action) : '', r.par || '']);
      });
    });
    return lignes.map(function (l) {
      return l.map(function (x) {
        var s = String(x == null ? '' : x);
        if (/^[=+\-@]/.test(s) && !/^-?\d+(,\d+)?$/.test(s)) s = "'" + s; /* pas de formule dans le tableur */
        return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
      }).join(';');
    }).join('\r\n');
  }

  /* Ne garde que les 400 derniers jours (registre d'un an et plus). */
  function purge(coches, j) {
    var limite = ajoute(j, -400), out = {};
    Object.keys(coches || {}).forEach(function (k) { var d = k.split('@')[1]; if (!jourValide(d) || d >= limite) out[k] = coches[k]; });
    return out;
  }

  var api = { SEUILS: SEUILS, MOMENTS: MOMENTS, jourService: jourService, jourValide: jourValide, estMercredi: estMercredi,
    ajoute: ajoute, echeancePeriode: echeancePeriode, finPeriode: finPeriode, cle: cle, aFaire: aFaire, lireNombre: lireNombre,
    verdictTemp: verdictTemp, jjmmaaaa: jjmmaaaa, taux: taux, recap: recap, csvTemperatures: csvTemperatures, purge: purge };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else racine.Checklist = api;
})(this);
