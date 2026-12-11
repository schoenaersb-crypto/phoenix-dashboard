/* node labo/checklist/test-checklist.js */
var C = require('./checklist.js');
var ok = 0, ko = 0;
function t(nom, cond) { if (cond) ok++; else { ko++; console.log('ÉCHEC : ' + nom); } }
function eq(nom, a, b) { var A = JSON.stringify(a), B = JSON.stringify(b); t(nom + ' (' + A + ' ≠ ' + B + ')', A === B); }

/* Jour de service à Madrid, coupure 5 h, changement d'heure */
eq('00:30 UTC = 01:30 Madrid → veille', C.jourService('2026-12-11T00:30:00Z'), '2026-12-10');
eq('04:30 UTC = 05:30 Madrid → jour', C.jourService('2026-12-11T04:30:00Z'), '2026-12-11');
eq('été : 02:30 UTC = 04:30 Madrid → veille', C.jourService('2026-07-15T02:30:00Z'), '2026-07-14');
eq('été : 03:30 UTC = 05:30 Madrid → jour', C.jourService('2026-07-15T03:30:00Z'), '2026-07-15');
eq('nuit du changement d\'heure (25/10)', C.jourService('2026-10-25T03:30:00Z'), '2026-10-25');
eq('31/12 → 1/1 à 2 h', C.jourService('2027-01-01T01:00:00Z'), '2026-12-31');
t('jour valide', C.jourValide('2026-12-11'));
t('jour invalide 31/02', !C.jourValide('2026-02-31'));
t('jour invalide texte', !C.jourValide('11/12/2026'));
t('mercredi 9/12', C.estMercredi('2026-12-09'));
t('jeudi 10/12 pas mercredi', !C.estMercredi('2026-12-10'));

/* Échéances */
var lundi = { id: 'h', moment: 'fermeture', type: 'case', freq: 'semaine', jour: 1, nom: 'Hotte' };
var merc = { id: 'w', moment: 'fermeture', type: 'case', freq: 'semaine', jour: 3, nom: 'Le mercredi' };
var m9 = { id: 'm', moment: 'ouverture', type: 'case', freq: 'mois', jour: 9, nom: 'Détartrage' };
var m31 = { id: 'm31', moment: 'ouverture', type: 'case', freq: 'mois', jour: 31, nom: 'Fin de mois' };
eq('hebdo lundi vu le vendredi 11/12 → lundi 7/12', C.echeancePeriode(lundi, '2026-12-11'), '2026-12-07');
eq('hebdo lundi vu le lundi 14/12', C.echeancePeriode(lundi, '2026-12-14'), '2026-12-14');
eq('hebdo mercredi → reporté au jeudi', C.echeancePeriode(merc, '2026-12-11'), '2026-12-10');
eq('mensuel le 9 (mercredi) → jeudi 10/12', C.echeancePeriode(m9, '2026-12-11'), '2026-12-10');
eq('mensuel le 9 vu le 5/01 → 10/12', C.echeancePeriode(m9, '2027-01-05'), '2026-12-10');
eq('mensuel 31 ramené au 28', C.echeancePeriode(m31, '2027-02-28'), '2027-02-28');
eq('fin de période mensuelle', C.finPeriode(m9, '2026-12-10'), '2027-01-09'.replace('09', '09'));
eq('fin hebdo', C.finPeriode(lundi, '2026-12-07'), '2026-12-14');
eq('passage d\'année mensuel', C.echeancePeriode({ freq: 'mois', jour: 15 }, '2027-01-03'), '2026-12-15');

/* À faire */
var liste = [
  { id: 'f', moment: 'ouverture', type: 'temp', temp: 'frigo', nom: 'Frigo' },
  { id: 'c', moment: 'ouverture', type: 'temp', temp: 'congelateur', nom: 'Congélateur' },
  { id: 'd', moment: 'ouverture', type: 'case', nom: 'DLC' },
  { id: 'x', moment: 'ouverture', type: 'case', nom: 'Désactivé', actif: false },
  lundi, m9,
  { id: 'e', moment: 'fermeture', type: 'case', nom: 'Feux' }
];
eq('mercredi : rien', C.aFaire(liste, '2026-12-09', 'ouverture', {}).length, 0);
eq('date invalide : rien', C.aFaire(liste, 'n/a', 'ouverture', {}).length, 0);
var o = C.aFaire(liste, '2026-12-11', 'ouverture', {});
eq('ouverture vendredi : frigo, congel, DLC, mensuel en retard', o.map(function (x) { return x.item.id; }), ['f', 'c', 'd', 'm']);
t('mensuel non fait = en retard', o[3].enRetard === true);
var cm = {}; cm[C.cle(m9, '2026-12-11')] = { fait: true };
var o2 = C.aFaire(liste, '2026-12-12', 'ouverture', cm);
t('mensuel fait le 11 reste fait le 12', o2.filter(function (x) { return x.item.id === 'm'; })[0].fait);
eq('quotidien : nouvelle case chaque jour', C.cle(liste[2], '2026-12-12'), 'd@2026-12-12');
var fe = C.aFaire(liste, '2026-12-11', 'fermeture', {});
eq('fermeture vendredi : hebdo lundi en retard + feux', fe.map(function (x) { return x.item.id + (x.enRetard ? '!' : ''); }), ['h!', 'e']);
var fl = C.aFaire(liste, '2026-12-14', 'fermeture', {});
eq('lundi 14 : nouvelle semaine, pas en retard', fl.map(function (x) { return x.item.id + (x.enRetard ? '!' : ''); }), ['h', 'e']);
var ch = {}; ch['h@2026-12-07'] = { fait: true };
eq('hebdo fait mardi reste fait vendredi', C.aFaire(liste, '2026-12-11', 'fermeture', ch)[0].fait, true);
t('mensuel pas visible avant son jour (le 5/12 → échéance du 10/11 dépassée ? non : période close)',
  C.aFaire([m9], '2026-12-05', 'ouverture', {}).length === 1 && C.aFaire([m9], '2026-12-05', 'ouverture', {})[0].echeance === '2026-11-09'.replace('09', '09'));

/* Températures */
eq('3,5 frigo ok', C.verdictTemp('frigo', '3,5').etat, 'ok');
eq('4 frigo ok (limite incluse)', C.verdictTemp('frigo', '4').etat, 'ok');
eq('4,1 frigo alerte', C.verdictTemp('frigo', '4,1').etat, 'alerte');
eq('-18 congel ok', C.verdictTemp('congelateur', '-18').etat, 'ok');
eq('−20 (signe unicode) ok', C.verdictTemp('congelateur', '−20').etat, 'ok');
eq('-15 congel alerte', C.verdictTemp('congelateur', '-15').etat, 'alerte');
eq('18 congel = signe oublié', C.verdictTemp('congelateur', '18').raison, 'signe');
eq('6 congel confirmé = alerte (panne consignable)', C.verdictTemp('congelateur', '6', true).etat, 'alerte');
eq('-30 frigo = douteux froid', C.verdictTemp('frigo', '-30').raison, 'froid');
eq('-30 frigo confirmé = ok', C.verdictTemp('frigo', '-30', true).etat, 'ok');
eq('-4 frigo ok sans question', C.verdictTemp('frigo', '-4').etat, 'ok');
eq('55 confirmé reste impossible', C.verdictTemp('frigo', '55', true).raison, 'impossible');
eq('0 congel alerte (pas un signe oublié)', C.verdictTemp('congelateur', '0').etat, 'alerte');
eq('55 frigo impossible', C.verdictTemp('frigo', '55').raison, 'impossible');
eq('« 3 °C » lu', C.verdictTemp('frigo', '3 °C').valeur, 3);
eq('« trois » illisible', C.verdictTemp('frigo', 'trois').etat, 'illisible');
eq('vide', C.verdictTemp('frigo', '  ').etat, 'vide');
eq('formule refusée', C.verdictTemp('frigo', '=1+2').etat, 'illisible');
eq('type inconnu', C.verdictTemp('four', '3').etat, 'illisible');
eq('-2 frigo ok', C.verdictTemp('frigo', '-2').etat, 'ok');

/* Taux et récap */
eq('taux vide = pas de pourcentage', C.taux([]).pct, null);
eq('taux 1/3', C.taux([{ fait: true }, {}, {}]), { faits: 1, total: 3, pct: 33 });
var co = {};
co['f@2026-12-11'] = { fait: true, valeur: 6, action: 'Porte refermée', par: 'A', heure: '11:02', precedents: [{ valeur: 7.5, par: 'B', heure: '10:00', action: 'a1', jour: '2026-12-11' }] };
co['c@2026-12-11'] = { fait: true, valeur: -19, par: 'A', heure: '11:03' };
var r = C.recap(liste, '2026-12-11', co);
t('récap : ouverture 2/4', /m_ouverture : 2\/4 \(50 %\)/.test(r));
t('récap : alerte frigo avec action', /⚠ Frigo : 6 °C \(11:02\) — Porte refermée/.test(r));
t('récap : relevé précédent en alerte gardé', /⚠ Frigo : 7,5 °C \(10:00\) — a1/.test(r));
t('récap : date jj/mm/aaaa', /11\/12\/2026/.test(r) || /recap_titre/.test(r));
t('récap : moment sans tâche omis', C.recap([{ id: 'z', moment: 'ouverture', type: 'case', nom: 'Z' }], '2026-12-11', {}).indexOf('m_fermeture') < 0);
t('récap : DLC non faite listée', /✗ DLC/.test(r));
t('récap : mensuel en retard marqué', /✗ Détartrage \(retard\)/.test(r));
t('récap mercredi', /recap_ferme/.test(C.recap(liste, '2026-12-09', {})) || C.recap(liste, '2026-12-09', {}) === 'recap_ferme');
var r2 = C.recap(liste, '2026-12-11', { 'c@2026-12-11': { fait: true, valeur: -19 } });
t('récap sans alerte', /recap_temp_ok/.test(r2));

/* CSV */
var csv = C.csvTemperatures(liste, co).split('\r\n');
eq('csv : en-tête + 3 relevés (précédent compris)', csv.length, 4);
t('csv : relevé précédent 7,5', csv.indexOf('2026-12-11;10:00;Frigo;7,5;4;v_alerte;a1;B') >= 0);
t('csv : congélateur -19 ok, nombre non échappé', csv.indexOf('2026-12-11;11:03;Congélateur;-19;-18;v_ok;;A') >= 0);
t('csv : frigo alerte avec action', csv.indexOf('2026-12-11;11:02;Frigo;6;4;v_alerte;Porte refermée;A') >= 0);
t('csv : virgule décimale', C.csvTemperatures(liste, { 'f@2026-12-11': { fait: true, valeur: 3.5 } }).indexOf(';3,5;4;') > 0);
t('csv : appareil retiré (actif:false) gardé', C.csvTemperatures([{ id: 'f', type: 'temp', temp: 'frigo', nom: 'F', actif: false, retire: true }], { 'f@2026-12-11': { fait: true, valeur: 2 } }).split('\r\n').length === 2);
t('csv : nom traduit de la liste d\'exemple', C.csvTemperatures([{ id: 'f', type: 'temp', temp: 'frigo', nom: { fr: 'Frigo cuisine', es: 'Nevera' } }], { 'f@2026-12-11': { fait: true, valeur: 2 } }).indexOf('Frigo cuisine') > 0);
var csv2 = C.csvTemperatures([{ id: 'f', type: 'temp', temp: 'frigo', nom: 'Frigo; "A"' }], { 'f@2026-12-11': { fait: true, valeur: 2, par: '=HYPERLINK("x")', jour: '2026-12-11' } });
t('csv : guillemets et ; échappés', csv2.indexOf('"Frigo; ""A"""') >= 0);
t('csv : formule neutralisée', csv2.indexOf("'=HYPERLINK") >= 0);
t('csv : cases ignorées', C.csvTemperatures(liste, { 'd@2026-12-11': { fait: true } }).split('\r\n').length === 1);

/* Purge */
var p = C.purge({ 'a@2025-01-01': {}, 'b@2026-12-01': {}, 'c@xx': {} }, '2026-12-11');
eq('purge > 400 jours', Object.keys(p).sort(), ['b@2026-12-01', 'c@xx']);

/* Volume : un an de relevés */
var gros = {}; var j = '2026-01-01';
for (var i = 0; i < 365; i++) { gros['f@' + j] = { fait: true, valeur: 3 }; gros['c@' + j] = { fait: true, valeur: -20 }; j = C.ajoute(j, 1); }
var t0 = Date.now(); var big = C.csvTemperatures(liste, gros); var dt = Date.now() - t0;
t('730 relevés en CSV < 200 ms (' + dt + ' ms)', dt < 200 && big.split('\r\n').length === 731);

console.log(ok + ' vérifications OK, ' + ko + ' échec(s)');
process.exit(ko ? 1 : 0);
