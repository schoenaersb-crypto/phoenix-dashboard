#!/usr/bin/env node
// Lunch à valider : décide s'il faut écrire à Bastien aujourd'hui et prépare le mail (chantiers 21f63n7rup et mwp625lhho).
// Lecture seule : lit lunch-propose.json et lunch.json, n'envoie rien. L'agent Évolution du QG envoie le mail (voir QG.md).
//   node outils/relance-lunch.js [--valide] [--deja-dossier] [--deja-relance] [--maintenant=AAAA-MM-JJTHH:MM]
// Heure = heure de Madrid. Sortie : {envoyer, type: 'dossier'|'relance'|null, raison, objet, html}
'use strict';
const fs = require('fs'), path = require('path');
const BOITE = 'brasseriephoenixrestaurant@gmail.com';

function maintenantMadrid(d) {            // "AAAA-MM-JJTHH:MM" à Madrid
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Madrid', dateStyle: 'short', timeStyle: 'short' }).format(d || new Date()).replace(' ', 'T');
}
const jourSemaine = j => new Date(j + 'T12:00:00Z').getUTCDay();      // 0 = dimanche
const plus = (j, n) => new Date(Date.parse(j + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const ech = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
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

function decider(p, lunch, maintenant, o) {
  o = o || {};
  const non = raison => ({ envoyer: false, type: null, raison });
  const jour = maintenant.slice(0, 10), js = jourSemaine(jour);
  if (js !== 1 && js !== 2) return non('rien à envoyer ce jour-là (lundi : dossier, mardi : relance)');
  const jeudi = plus(jour, 4 - js);
  const plats = p && Array.isArray(p.plats) ? p.plats : [];
  if (!p || !p.semaine || !p.entree || !p.dessert || plats.length !== 2 || plats.some(x => !x || !x.type || !x.nom)) return non('lunch-propose.json incomplet : le mettre à jour d’abord');
  if (p.du !== jeudi) return non('lunch-propose.json ne porte pas la semaine du ' + jeudi + ' : le mettre à jour d’abord');
  const s = semaineDates(p.semaine), caisse = semaineDates(lunch && lunch.semaine);
  if (!s || s.du !== p.du || s.au !== p.au) return non('lunch-propose.json : « semaine », « du » et « au » ne concordent pas, le mettre à jour d’abord');
  if (caisse && caisse.au >= p.au) return non('lunch déjà en caisse');
  if (o.valide) return non('déjà validé par Bastien');
  if (js === 1 && o.dejaDossier) return non('dossier déjà envoyé à Bastien');
  if (js === 2 && o.dejaRelance) return non('relance déjà envoyée');
  const type = js === 1 ? 'dossier' : 'relance';
  return Object.assign({ envoyer: true, type, raison: js === 1 ? 'dossier du lundi à copier à Bastien' : 'lunch pas encore validé le mardi' }, mail(p, type));
}

function mail(p, type) {
  const objetOk = 'Je valide le lunch ' + p.semaine + ' — Dossier production Phoenix';
  const lien = 'mailto:' + BOITE + '?subject=' + encodeURIComponent(objetOk) + '&body=' + encodeURIComponent(['Je valide ce lunch, semaine ' + p.semaine + '.', 'Entrée : ' + p.entree].concat(p.plats.map(x => x.type + ' : ' + x.nom), 'Dessert : ' + p.dessert, 'Validation de Bastien depuis le mail').join('\r\n'));
  const ligne = (t, v) => '<p style="margin:0 0 10px"><b>' + ech(t) + ' :</b> ' + ech(v) + '</p>';
  const html = '<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.45;color:#222;max-width:560px">' +
    '<p style="margin:0 0 12px"><b>' + (type === 'relance' ? 'Pas encore validé : le' : 'Le') + ' lunch ' + ech(p.semaine) + ' attend ton accord avant mercredi 10 h 23.</b></p>' +
    ligne('Entrée', p.entree) + p.plats.map(x => ligne(x.type, x.nom)).join('') + ligne('Dessert', p.dessert) +
    '<p style="margin:16px 0"><a href="' + ech(lien) + '" style="display:inline-block;background:#8a6d2f;color:#fff;padding:13px 20px;border-radius:8px;text-decoration:none"><b>Valider ce lunch</b></a></p>' +
    '<p style="margin:0 0 10px">Ou réponds « je valide » à ce mail. Un changement ? Écris-le dans ta réponse.</p>' +
    '<p style="margin:0;color:#666;font-size:14px">Sans réponse, le site et la caisse gardent le lunch actuel. Message automatique : il ne vaut pas validation.' +
    (type === 'dossier' ? ' Le dossier complet est en pièce jointe.' : '') + '</p></div>';
  return { objet: (type === 'relance' ? 'À valider avant mercredi 10 h 23 — lunch ' : 'Lunch à valider — ') + p.semaine, html };
}

module.exports = { decider, mail, maintenantMadrid, semaineDates };
if (require.main === module) {
  const a = process.argv.slice(2), lire = f => JSON.parse(fs.readFileSync(path.join(__dirname, '..', f), 'utf8'));
  const m = a.find(x => x.startsWith('--maintenant='));
  const faux = a.filter(x => x !== m && !['--valide', '--deja-dossier', '--deja-relance'].includes(x));
  if (faux.length || (m && !/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(m.slice(13)))) { console.error('Option inconnue ou date illisible : ' + (faux.join(' ') || m)); process.exit(2); }
  console.log(JSON.stringify(decider(lire('lunch-propose.json'), lire('lunch.json'), m ? m.slice(13) : maintenantMadrid(),
    { valide: a.includes('--valide'), dejaDossier: a.includes('--deja-dossier'), dejaRelance: a.includes('--deja-relance') }), null, 1));
}
