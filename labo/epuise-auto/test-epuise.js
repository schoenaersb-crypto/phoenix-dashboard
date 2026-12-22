// node labo/epuise-auto/test-epuise.js — calcul seul (aucune page, aucune donnée réelle).
const path = require('path');
global.window = undefined;
require(path.join(__dirname, 'epuise-auto.js'));
const E = globalThis.PHX_EPUISE_AUTO;
let n = 0;
function ok(c, m){ if(!c){ console.error('  ✗', m); process.exit(1); } n++; console.log('  ✓', m); }
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);

let r = E.calcule({ p12: 1 }, {}, '2026-12-22');
ok(eq(r.remettre, []) && r.vu.p12 === '2026-12-22', 'épuisé vu pour la première fois : gardé, daté du jour');
r = E.calcule({ p12: 1 }, { p12: '2026-12-22' }, '2026-12-22');
ok(eq(r.remettre, []), 'même jour de service : reste épuisé');
r = E.calcule({ p12: 1 }, { p12: '2026-12-22' }, '2026-12-23');
ok(eq(r.remettre, ['p12']) && !r.vu.p12, 'jour suivant : remis en vente, oublié');
r = E.calcule({ p12: 1 }, { p12: '2026-12-15' }, '2026-12-23');
ok(eq(r.remettre, ['p12']), 'journée restée ouverte une semaine : remis en vente');
r = E.calcule({ 'opt:gratin': { n: 3 } }, { 'opt:gratin': '2026-12-22' }, '2026-12-23');
ok(eq(r.remettre, ['opt:gratin']), 'compteur « il en reste 3 » de la veille : effacé aussi');
r = E.calcule({ 'opt:gratin': { n: 0 } }, {}, '2026-12-23');
ok(eq(r.remettre, []) && r.vu['opt:gratin'], 'compteur à 0 (= épuisé) vu aujourd’hui : gardé');
r = E.calcule({ a: 1, b: 1 }, { a: '2026-12-22' }, '2026-12-23');
ok(eq(r.remettre, ['a']) && r.vu.b === '2026-12-23', 'deux épuisés : seul celui de la veille revient, le nouveau reste');
r = E.calcule({}, { a: '2026-12-20' }, '2026-12-23');
ok(eq(r.vu, {}) && eq(r.remettre, []), 'remis « Dispo » à la main : la mémoire l’oublie');
r = E.calcule({ a: 1 }, { a: 'n’importe quoi' }, '2026-12-23');
ok(eq(r.remettre, []) && r.vu.a === '2026-12-23', 'mémoire illisible : on repart d’aujourd’hui (jamais d’effacement au hasard)');
r = E.calcule({ a: 1 }, { a: '2027-01-05' }, '2026-12-23');
ok(eq(r.remettre, []) && r.vu.a === '2026-12-23', 'date du futur (horloge fausse) : rien n’est effacé');
r = E.calcule({ a: 1 }, { a: '2026-12-22' }, '');
ok(eq(r.remettre, []), 'jour inconnu : rien n’est effacé');
r = E.calcule({ a: 0, b: null }, {}, '2026-12-23');
ok(eq(r.vu, {}) && eq(r.remettre, []), 'valeurs vides ignorées');
r = E.calcule(null, null, '2026-12-23');
ok(eq(r.remettre, []), 'état absent : aucune erreur');
r = E.calcule({ a: 1 }, { a: '2026-12-31' }, '2027-01-01');
ok(eq(r.remettre, ['a']), 'passage d’année');
const big = {}, vu = {}; for(let i = 0; i < 2000; i++){ big['p' + i] = 1; vu['p' + i] = i % 2 ? '2026-12-22' : '2026-12-23'; }
const t0 = Date.now(); r = E.calcule(big, vu, '2026-12-23');
ok(r.remettre.length === 1000 && Date.now() - t0 < 100, '2 000 produits en ' + (Date.now() - t0) + ' ms');
console.log(n + ' vérifications vertes');
