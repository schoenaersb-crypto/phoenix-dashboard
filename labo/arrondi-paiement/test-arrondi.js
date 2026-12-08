// node labo/arrondi-paiement/test-arrondi.js
// Tous les montants ci-dessous sont FICTIFS (dépôt public).
const A = require('./arrondi.js');
let n = 0, ko = 0;
function ok(c, m){ n++; if(c) console.log('  ✓', m); else { ko++; console.log('  ✗', m); } }
const c = x => Math.round(x * 100);

// Exemples FACTICES (le dépôt est public : aucun montant réel de ticket ici).
// Le calcul de couverture sur les vrais tickets se fait hors dépôt (voir README).
const EXEMPLES = [[47.3,2.7],[88.1,6.9],[101.4,8.6],[56,4],[132.5,17.5],[73.2,1.8],[24.9,0.1],[210.6,9.4]];
const ACTUELS = mt => [mt, mt + 100, mt + 200, mt + 500];       // Compte juste, +1, +2, +5 (carte)
let avant = 0, apres = 0;
EXEMPLES.forEach(([t, p]) => {
  const mt = c(t), paye = mt + c(p);
  const a = ACTUELS(mt).includes(paye), b = a || A.montants(mt, ACTUELS(mt)).includes(paye);
  if(a) avant++; if(b) apres++;
});
console.log(`  · exemples factices payables en 1 appui : avant ${avant}/8, avec arrondi ${apres}/8`);
ok(avant === 0, 'exemples : avec les boutons actuels (+1/+2/+5), aucun en un appui');
ok(apres === 8, 'exemples : avec les arrondis, 8 sur 8 en un appui');

// cas de base
ok(JSON.stringify(A.montants(6340)) === JSON.stringify([6500,7000,7500,10000]), '63,40 € → 65, 70, 75, 100');
ok(JSON.stringify(A.montants(6000)) === JSON.stringify([6500,7000,7500,10000]), 'total rond 60 € → strictement au-dessus (65…), jamais « 60 »');
ok(JSON.stringify(A.montants(4990)) === JSON.stringify([5000,5500,6000]), '49,90 € → 50 inclus une seule fois (pas de doublon 50 €)');
ok(JSON.stringify(A.montants(15235)) === JSON.stringify([15500,16000,16500,20000]), '152,35 € → 155, 160, 165 + 200');
ok(JSON.stringify(A.montants(1)) === JSON.stringify([]), '0,01 € → aucun (chaque arrondi ferait un pourboire plus grand que l’addition)');
ok(JSON.stringify(A.montants(320)) === JSON.stringify([500]), 'petite note de 3,20 € → 5 € seulement (10, 15, 50 retirés)');
ok(JSON.stringify(A.montants(37760)) === JSON.stringify([38000,38500,39000,40000]), '377,60 € → 380, 385, 390 + 400');
// doublons avec les boutons existants
ok(!A.montants(6340, [6340,6440,6540,6840]).some(v => [6340,6440,6540,6840].includes(v)), 'jamais un montant déjà proposé par la caisse');
ok(JSON.stringify(A.montants(4500, [5000,10000])) === JSON.stringify([5500,6000]), 'espèces 45 € : billet 50 déjà là → 55, 60');
// tout strictement au-dessus, croissant, multiple de 5 €
let bon = true, sans = 0;
for(let mt = 1; mt <= 60000; mt += 37){ const v = A.montants(mt);
  if(!v.length){ sans++; if(mt >= 500) { bon = false; break; } continue; }
  if(v.some((x, i) => x <= mt || x % 500 || (i && x <= v[i-1]) || A.tropGrand(mt, x))) { bon = false; break; } }
ok(bon, 'totaux de 0,01 à 600 € : toujours > total, multiples de 5 €, croissants, jamais un montant qui déclencherait l’alerte');
ok(sans > 0, `sous 5 €, parfois aucun arrondi raisonnable (${sans} cas) : aucun bouton plutôt qu’un pourboire démesuré`);
ok(JSON.stringify(A.montants(1200)) === JSON.stringify([1500,2000]), '12 € → 15, 20 (25 et 50 retirés)');
// entrées invalides
['', null, undefined, 0, -500, NaN, Infinity, 'abc', 1e12].forEach(x =>
  ok(Array.isArray(A.montants(x)) && A.montants(x).length === 0, 'entrée invalide ' + String(x) + ' → aucun bouton'));
ok(A.montants('6340').length === 4, 'centimes en texte acceptés');
ok(JSON.stringify(A.montants(6340.4)) === JSON.stringify(A.montants(6340)), 'centimes non entiers arrondis');
// alerte pourboire énorme (faute de frappe 1100 au lieu de 110)
ok(A.tropGrand(10340, 110000) === true, '103,40 € payé 1 100 € (faute de frappe) → alerte');
ok(A.tropGrand(7230, 10000) === false, '72,30 → 100 € (pourboire de 38 %) → pas d’alerte');
ok(A.tropGrand(10340, 0) === false && A.tropGrand(0, 500) === false, 'rien saisi ou total nul → pas d’alerte');
ok(A.tropGrand(1000, 2000) === false && A.tropGrand(1000, 2001) === true, 'seuil exact : pourboire = addition → pas d’alerte ; un centime de plus → alerte');
// langues
['fr','es','pt','ar'].forEach(l => ok(A.LIB[l] && A.AV[l], 'libellés en ' + l));
// lenteur
const t0 = Date.now(); for(let i = 0; i < 100000; i++) A.montants(1000 + i); const ms = Date.now() - t0;
ok(ms < 500, `100 000 calculs en ${ms} ms`);
console.log(`\n${n - ko}/${n} vérifications arrondi passées.`);
process.exit(ko ? 1 : 0);
