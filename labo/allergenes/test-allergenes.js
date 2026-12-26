/* node labo/allergenes/test-allergenes.js */
var fs = require('fs'), A = require('./allergenes.js'), n = 0, ko = 0;
function ok(c, m) { n++; if (!c) { ko++; console.log('ÉCHEC', m); } }
var D = JSON.parse(fs.readFileSync(__dirname + '/../../caisse.html', 'utf8').match(/var D = (\{.*?\});\n/)[1]);
ok(A.CODES.length === 14 && A.LISTE.every(function (l) { return l.length === 7 && l.every(Boolean); }), '14 allergènes, 6 langues');
ok(D.allergenes.map(function (a) { return a.c; }).join() === A.CODES.join(), 'mêmes codes et même ordre que la caisse');
Object.keys(A.LANGUES).forEach(function (lg) { ['titre', 'demander', 'aucun', 'note'].forEach(function (k) { ok(A.TXT[k][lg], k + ' ' + lg); }); });
var P = A.platsFixes(D);
ok(P.length > 40 && P.every(function (p) { return p.dest !== 'bar' && ['Lunch', 'Menus', 'Hors carte'].indexOf(p.cat) < 0; }), 'plats fixes ' + P.length);
ok(P.every(function (p) { return A.propose(p).indexOf('?') < 0; }), 'le « ? » de la caisse n\'est pas un allergène');
/* Registre vide : aucune supposition ne sort, dans aucune langue */
Object.keys(A.LANGUES).forEach(function (lg) { ok(A.lignesFiche(D, {}, lg).every(function (l) { return !l.sur && !l.numeros.length && l.texte === A.TXT.demander[lg]; }), 'registre vide ' + lg); });
P.forEach(function (p) { ok(p.cat === 'Salades' || A.nomRayon(p.cat, 'es') !== p.cat, 'rayon sans traduction : ' + p.cat); });
var p = P[0], r = A.confirmer({}, p, ['mollusques', 'gluten', 'xxx'], 'Clément', '2026-12-26');
ok(r.ok && r.reg[p.id].alg.join() === 'gluten,mollusques', 'ordre et codes inconnus');
ok(A.lignesFiche(D, r.reg, 'fr')[0].texte === '1 · 14', 'numéros');
ok(A.lignesFiche(D, r.reg, 'fr').filter(function (l) { return l.sur; }).length === 1, 'un seul confirmé');
ok(!A.confirmer({}, p, [], ' ', 'x').ok, 'prénom obligatoire');
var z = A.confirmer({}, p, [], 'C', 'x'); ok(A.lignesFiche(D, z.reg, 'es')[0].texte === 'Ninguno de los 14', 'aucun, si confirmé');
var p2 = Object.assign({}, p, { desc: (p.desc || '') + ', noisettes' });
ok(A.etat(p2, r.reg).etat === 'change' && A.etat(p, r.reg).etat === 'confirme', 'recette changée : à reconfirmer');
var D2 = Object.assign({}, D, { produits: D.produits.map(function (x) { return x.id === p.id ? p2 : x; }) });
ok(!A.lignesFiche(D2, r.reg, 'en')[0].sur, 'recette changée : plus annoncée');
ok(A.etat(p, { [p.id]: { alg: ['lait'], sig: A.empreinte(p) } }).etat === 'aconfirmer', 'sans ok explicite : pas confirmé');
ok(A.etat(p, { [p.id]: 'abîmé' }).etat === 'aconfirmer', 'registre abîmé');
console.log((n - ko) + ' / ' + n + ' vérifications' + (ko ? '' : ' — tout est vert')); process.exit(ko ? 1 : 0);
