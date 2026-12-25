/* node labo/places-ce-soir/test-places.js — aucune donnée réelle, aucun envoi */
'use strict';
var P = require('./places.js'), fs = require('fs'), path = require('path');
var n = 0, ko = 0;
function ok(c, m) { n++; if (!c) { ko++; console.log('ÉCHEC : ' + m); } }
function at(s) { return new Date(s); }               /* heures données en UTC (Z) */

/* Heure de Madrid */
ok(P.madrid(at('2026-12-26T19:30:00Z')).minutes === 20 * 60 + 30, 'hiver UTC+1');
ok(P.madrid(at('2027-07-02T19:30:00Z')).minutes === 21 * 60 + 30, 'été UTC+2');
ok(P.madrid(at('2027-03-28T00:59:00Z')).minutes === 1 * 60 + 59, 'avant changement d\'heure');
ok(P.madrid(at('2027-03-28T01:00:00Z')).minutes === 3 * 60, 'après changement d\'heure');
ok(P.madrid(at('2026-12-26T23:30:00Z')).iso === '2026-12-27', 'minuit à Madrid avant UTC');

/* Règles du site : vraie copie locale de data/infos.json si présente */
var INFOS = '/home/claude/brasserie-phoenix-site/docs/data/infos.json', VRAI = null;
if (fs.existsSync(INFOS)) {
  VRAI = P.regles(JSON.parse(fs.readFileSync(INFOS, 'utf8')));
  ok(VRAI.ok && VRAI.services.midi.ouvre === 720 && VRAI.services.midi.ferme === 900 && VRAI.services.soir.ouvre === 1080 && VRAI.services.soir.ferme === 1320, 'horaires cuisine lus dans le vrai infos.json');
  ok(VRAI.wa === '34744622975' && VRAI.tel === '+34 744 62 29 75', 'téléphone lu dans le vrai infos.json');
  ok(JSON.stringify(VRAI.bloque) === JSON.stringify(P.REGLES_SECOURS.bloque), 'copie de secours = site du jour (sinon la mettre à jour)');
}
function regle(dates, extra) { var o = { telephone_affiche: '+34 744 62 29 75', telephone_wa: '34744622975',
  horaires: { blocs: [{ lignes: [{ jours: { fr: 'Jeudi – Lundi' }, heures: '11:00 – 00:00' }] }, { lignes: [{ jours: { fr: 'Déjeuner' }, heures: '12:00 – 15:00' }, { jours: { fr: 'Dîner' }, heures: (extra || '18:00 – 22:00') }] }] },
  fermetures_exceptionnelles: { dates: dates || [] } }; return P.regles(o); }

/* Fermetures et jours complets */
ok(P.etat(at('2026-12-30T11:00:00Z')).ferme && P.etat(at('2026-12-30T11:00:00Z')).raison === 'mercredi', 'mercredi fermé');
ok(P.etat(at('2026-12-25T11:00:00Z')).raison === 'exceptionnel', '25/12 fermé');
ok(P.etat(at('2027-01-01T17:00:00Z')).raison === 'exceptionnel', '01/01 fermé');
var c31 = P.etat(at('2026-12-31T10:00:00Z'));
ok(!c31.ferme && !c31.services.midi && !c31.services.soir && c31.choix === null && c31.pourquoi.soir === 'complet', '31/12 complet : aucun service proposé');
ok(P.message({ service: 'soir', tables: 2 }, at('2026-12-31T16:00:00Z')).erreur === 'complet', '31/12 soir : message refusé (complet)');
var Rd = regle([{ date: '2027-01-08', motif: 'complet', services: ['diner'] }]);
var e8 = P.etat(at('2027-01-08T10:00:00Z'), Rd);
ok(e8.services.midi && !e8.services.soir && e8.pourquoi.soir === 'complet', 'soir seul complet : midi reste possible');
ok(P.etat(at('2027-01-08T13:30:00Z'), Rd).choix === null, 'soir complet après 14 h : plus rien');
var Rf = regle([{ date: '2027-01-08', motif: 'ferme', services: ['dejeuner'] }]);
ok(!P.etat(at('2027-01-08T10:00:00Z'), Rf).services.midi && P.etat(at('2027-01-08T10:00:00Z'), Rf).choix === 'soir', 'midi fermé seul : soir proposé');
ok(P.etat(at('2027-01-01T17:00:00Z'), regle([])).ferme === false, 'site sans le 01/01 : la secours ne bloque plus');
ok(P.etat(at('2027-01-06T17:00:00Z'), regle([{ date: '2027-01-06', motif: 'ferme' }])).ferme, 'nouvelle fermeture lue sur le site');
var Rh = regle([], '19:00 – 23:00');
ok(Rh.services.soir.ferme === 1380 && P.etat(at('2026-12-26T21:00:00Z'), Rh).services.soir, 'horaires changés sur le site : suivis (22 h encore possible)');
ok(/19–23 uur/.test(P.message({ service: 'soir', tables: 2 }, at('2026-12-26T16:00:00Z'), Rh).texte), 'heures du site dans le texte');
ok(!P.regles(null).ok && !P.regles({}).ok && !P.regles({ horaires: 'x' }).ok, 'infos illisibles : non retenues');
var Rp = P.regles({ fermetures_exceptionnelles: { dates: [{ date: '2026-12-28', motif: 'ferme' }] } });
ok(Rp.ok && !Rp.complet && P.etat(at('2026-12-28T10:00:00Z'), Rp).ferme, 'site partiel (sans horaires) : sa fermeture du 28/12 est gardée');
ok(Rp.services.soir.ferme === 1320 && Rp.wa === '34744622975', 'site partiel : horaires et numéro repris de la secours');
ok(P.etat(at('2026-12-31T10:00:00Z'), Rp).services.soir === true, 'site partiel : sa liste de fermetures remplace la secours (31/12 absent : ouvert)');
var Rp2 = P.regles({ telephone_affiche: '+34 744 62 29 75', telephone_wa: '34744622975' });
ok(Rp2.ok && P.etat(at('2026-12-31T10:00:00Z'), Rp2).choix === null, 'site sans liste de fermetures : celles de la secours gardées');
var dup = P.message({ service: 'soir', tables: 2, atouts: ['pierre', 'pierre'], langues: ['fr', 'fr'] }, at('2026-12-26T16:00:00Z'));
ok((dup.texte.match(/pierre de lave/g) || []).length === 1 && dup.lignes.length === 1, 'atouts et langues en double : une seule fois');
ok(P.etat(at('2026-12-31T10:00:00Z'), P.regles({})).choix === null, 'règles invalides : copie de secours utilisée');
ok(P.message({ service: 'soir', tables: 2 }, at('2026-12-30T17:00:00Z')).erreur === 'ferme_mercredi', 'pas de message un mercredi');

/* Services et heures limites (1 h avant fermeture) */
var e = P.etat(at('2026-12-26T10:00:00Z'));         /* sam 11:00 */
ok(e.choix === 'midi' && e.services.midi && e.services.soir, 'samedi 11 h : midi proposé');
ok(P.etat(at('2026-12-26T13:00:00Z')).services.midi, '14:00 pile : midi encore possible');
ok(!P.etat(at('2026-12-26T13:01:00Z')).services.midi && P.etat(at('2026-12-26T13:01:00Z')).choix === 'soir', '14:01 : soir');
ok(P.etat(at('2026-12-26T20:00:00Z')).services.soir, '21:00 pile : soir possible');
ok(P.etat(at('2026-12-26T20:01:00Z')).choix === null, '21:01 : plus rien');
ok(P.message({ service: 'soir', tables: 2 }, at('2026-12-26T20:30:00Z')).erreur === 'trop_tard', 'trop tard refusé');
ok(P.message({ service: 'midi', tables: 2 }, at('2026-12-26T15:00:00Z')).erreur === 'trop_tard', 'midi après coup refusé');

/* Contenu */
var r = P.message({ service: 'soir', tables: 'quelques', atouts: ['pierre'] }, at('2026-12-26T16:00:00Z'));
ok(r.ok, 'message ok');
ok(/^Brasserie Phoenix · Torrevieja/.test(r.texte), 'nom complet en tête');
ok((r.texte.match(/Phoenix/g) || []).length === 1 && /Brasserie Phoenix/.test(r.texte), 'Phoenix toujours précédé de Brasserie');
['Il nous reste des tables ce soir, samedi 26/12 (18 h – 22 h).', 'Nos quedan mesas esta noche, sábado 26/12 (18–22 h).',
 'We still have tables tonight, Saturday 26/12 (6 pm–10 pm).', 'We hebben vanavond (zaterdag 26/12, 18–22 uur) nog tafels vrij.'].forEach(function (s) {
  ok(r.texte.indexOf(s) >= 0, 'ligne datée : ' + s);
});
ok(r.texte.indexOf('+34 744 62 29 75') >= 0 && r.texte.indexOf('wa.me/34744622975') >= 0, 'numéro WhatsApp réel');
ok(r.texte.indexOf('Viandes cuites sur pierre de lave') >= 0 && r.texte.indexOf('Carnes a la piedra volcánica') >= 0, 'atout traduit');
ok(!/semi-gastro/i.test(r.texte) && !/3CM1/.test(r.texte), 'termes interdits absents');
var r1 = P.message({ service: 'soir', tables: 1 }, at('2026-12-26T16:00:00Z'));
ok(/Plus qu'une table ce soir/.test(r1.texte) && /Just one table left tonight/.test(r1.texte) && /nog maar één tafel vrij/.test(r1.texte), 'singulier');
var r4 = P.message({ service: 'midi', tables: 4, atouts: ['lunch', 'mer'], terrasse: true }, at('2026-12-26T10:00:00Z'));
ok(/Plus que 4 tables ce midi, samedi 26\/12 \(12 h – 15 h\)/.test(r4.texte) && /Solo nos quedan 4 mesas este mediodía/.test(r4.texte), 'pluriel midi');
ok(/Lunch du chef en 3 services, 17,90 €/.test(r4.texte) && /Chef's 3-course lunch, €17\.90/.test(r4.texte) && /Driegangenlunch van de chef, € 17,90/.test(r4.texte), 'prix du lunch au format de chaque langue');
ok(/Terrasse ouverte\./.test(r4.texte) && /Terras open\./.test(r4.texte) && /12 pm–3 pm/.test(r4.texte), 'terrasse + heures anglaises');
var rs = P.message({ service: 'soir', tables: 2, atouts: ['lunch'] }, at('2026-12-26T16:00:00Z'));
ok(rs.texte.indexOf('17,90') < 0, 'lunch jamais annoncé le soir');
var rd = P.message({ service: 'midi', tables: 2, atouts: ['lunch'] }, at('2026-12-27T10:00:00Z'));   /* dimanche */
ok(rd.ok && rd.texte.indexOf('17,90') < 0 && /domingo 27\/12/.test(rd.texte), 'dimanche : pas de lunch (à confirmer), date juste');
var rl = P.message({ service: 'soir', tables: 2, langues: ['nl', 'xx'] }, at('2026-12-26T16:00:00Z'));
ok(rl.ok && rl.lignes.length === 1 && rl.lignes[0].lang === 'nl' && /Reserveer via WhatsApp :/.test(rl.texte), 'une seule langue, langue inconnue ignorée');
var ro = P.message({ service: 'soir', tables: 2, langues: ['nl', 'fr'] }, at('2026-12-26T16:00:00Z'));
ok(ro.lignes[0].lang === 'fr', 'ordre des langues fixe');
ok(P.message({ service: 'soir', tables: 2, langues: [] }, at('2026-12-26T16:00:00Z')).erreur === 'langues', 'aucune langue refusée');
ok(P.message({ service: 'soir', tables: null }, at('2026-12-26T16:00:00Z')).erreur === 'tables', 'tables non choisies refusé');
ok(P.message({ service: 'soir', tables: 0 }, at('2026-12-26T16:00:00Z')).erreur === 'tables', '0 table refusé');
ok(P.message({ service: 'soir', tables: 2.5 }, at('2026-12-26T16:00:00Z')).erreur === 'tables', '2,5 tables refusé');
ok(P.message({ service: 'soir', tables: '3' }, at('2026-12-26T16:00:00Z')).erreur === 'tables', 'texte « 3 » refusé');
ok(P.message({ service: 'brunch', tables: 2 }, at('2026-12-26T16:00:00Z')).erreur === 'service', 'service inconnu');
ok(P.message({ service: 'soir', tables: 2, atouts: ['<img src=x>', 'mer'] }, at('2026-12-26T16:00:00Z')).texte.indexOf('<img') < 0, 'atout inconnu ignoré');
ok(r.texte.length < 1000, 'tient dans un statut (' + r.texte.length + ' car.)');
var rmin = P.message({ service: 'soir', tables: 2 }, at('2026-12-26T23:30:00Z'));
ok(rmin.ok === false || /dimanche 27\/12/.test(rmin.texte), '00 h 30 : jamais la date de la veille');

/* Prix du lunch toujours celui de lunch.json */
var lj = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'lunch.json'), 'utf8'));
ok(String(lj._commentaire).indexOf('lunch 17,90 €') >= 0 && lj.surprise === true, 'lunch.json annonce toujours 17,90 € (sinon mettre à jour PRIX_LUNCH)');

console.log(ko ? (ko + ' échec(s) sur ' + n) : (n + ' vérifications « places ce soir » passées.'));
process.exit(ko ? 1 : 0);
