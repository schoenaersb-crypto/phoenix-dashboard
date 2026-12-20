// Lunch affiché sur le site public, comparé au menu proposé (chantier mwp625lhho). Une seule règle de comparaison pour
// outils/relance-lunch.js (mails) et qg.html (carte « Lunch à valider »). Lecture seule ; jamais chargé par la caisse.
(function (racine) {
  'use strict';
  const MOIS = ['janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin', 'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre'];
  // « du 17 au 22 décembre 2026 » → { du: '2026-12-17', au: '2026-12-22' } ; null si le texte n'est pas complet (jamais de date devinée)
  function semaineDates(t) {
    const x = String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/\s+/g, ' ');
    const m = /^du (\d{1,2})(?:er)?(?: ([a-z]+))?(?: (\d{4}))? au (\d{1,2})(?:er)? ([a-z]+) (\d{4})$/.exec(x);
    if (!m) return null;
    const m2 = MOIS.indexOf(m[5]), m1 = m[2] ? MOIS.indexOf(m[2]) : m2;
    if (m1 < 0 || m2 < 0) return null;
    const a2 = +m[6], a1 = m[3] ? +m[3] : (m1 > m2 ? a2 - 1 : a2), j = (a, mo, d) => a + '-' + String(mo + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0');
    return { du: j(a1, m1, m[1]), au: j(a2, m2, m[4]) };
  }

  // Mots qui comptent, sans accents ni pluriel : « Croquettes champignons et manchego » → croquette, champignon, manchego
  const VIDES = ['les', 'des', 'aux', 'par', 'sur', 'une', 'son', 'ses', 'avec', 'dans', 'sous', 'pour'];
  const mots = t => String(t || '').toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae').normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/).filter(x => x.length > 2 && !VIDES.includes(x)).map(x => x.replace(/[sx]$/, ''));
  // Un plat du bandeau (souvent raccourci) est le même si TOUS ses mots sont dans le plat proposé
  const memePlat = (site, propose) => { const a = mots(site), b = mots(propose); return a.length > 0 && a.every(x => b.includes(x)); };

  // « entrée · plat A ou plat B · dessert » → 4 plats. Plus d'un « ou », ou un autre découpage : on garde les morceaux tels quels
  function decoupe(t) {
    const x = t.split('·').map(y => y.trim()).filter(Boolean);
    const choix = x.length === 3 ? x[1].split(/\s+ou\s+/i) : [];
    return choix.length === 2 && choix.every(Boolean) ? [x[0], choix[0], choix[1], x[2]] : x;
  }

  // Lit le bandeau du site (annonces.json) et le compare à la proposition. Au moindre doute on ne suppose rien.
  //   meme : même menu · ecart : autre menu pour des jours de la même semaine · autre-semaine · sans-date : semaine inconnue
  //   absent : aucun lunch affiché · illisible : site en panne, ou une annonce parle de lunch sans qu'on sache la lire
  function lireSite(brut, p) {
    let j; try { j = typeof brut === 'string' ? JSON.parse(brut) : brut; } catch (e) { j = null; }
    if (!j || typeof j !== 'object' || !Array.isArray(j.annonces)) return { etat: 'illisible' };
    if (j.actif === false) return { etat: 'absent' };
    const vus = [];
    for (const a of j.annonces) {
      if (!a || a.actif === false || !/lunch|formule du midi|menu du jour|d[ée]jeuner|almuerzo/i.test(JSON.stringify(a.texte || ''))) continue;
      const texte = a.texte && typeof a.texte.fr === 'string' ? a.texte.fr.trim() : '';
      const m = /formule\s+lunch([^:]*):\s*(.+)$/is.exec(texte), plats = m ? decoupe(m[2]) : [], q = p.plats;
      if (plats.length < 3) { vus.push({ etat: 'illisible', texte }); continue; }
      const tete = m[1].replace(/\([^)]*\)/g, '').replace(/\b(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)\s+/gi, '');
      const flou = x => memePlat(x, q[0].nom) && memePlat(x, q[1].nom);      // « patate douce » seule convient aux deux plats : on ne conclut pas
      const pareil = plats.length === 4 && !flou(plats[1]) && !flou(plats[2]) && memePlat(plats[0], p.entree) && memePlat(plats[3], p.dessert) &&
        ((memePlat(plats[1], q[0].nom) && memePlat(plats[2], q[1].nom)) || (memePlat(plats[1], q[1].nom) && memePlat(plats[2], q[0].nom)));
      const d = /du\s+\d{1,2}(?:er)?(?:\s+\p{L}+)?(?:\s+\d{4})?\s+au\s+\d{1,2}(?:er)?\s+\p{L}+(\s+\d{4})?/iu.exec(tete);
      const essais = !d ? [] : (d[1] ? [d[0]] : [d[0] + ' ' + p.au.slice(0, 4), d[0] + ' ' + p.du.slice(0, 4)]).map(semaineDates).filter(Boolean);
      if (!essais.length && /\d/.test(tete)) { vus.push({ etat: 'illisible', texte }); continue; }      // une date est écrite, mais pas lisible
      const touche = essais.some(s => s.du <= p.au && s.au >= p.du), exacte = essais.some(s => s.du === p.du && s.au === p.au);
      const etat = !essais.length ? (pareil ? 'meme' : 'sans-date') : !touche ? 'autre-semaine' : pareil && exacte ? 'meme' : 'ecart';
      vus.push({ etat, texte, plats });
    }
    for (const e of ['ecart', 'illisible', 'meme', 'sans-date', 'autre-semaine']) { const v = vus.find(x => x.etat === e); if (v) return v; }
    return { etat: 'absent' };
  }

  const api = { semaineDates, lireSite };
  if (typeof module === 'object' && module.exports) module.exports = api; else racine.LunchSite = api;
})(typeof self !== 'undefined' ? self : this);
