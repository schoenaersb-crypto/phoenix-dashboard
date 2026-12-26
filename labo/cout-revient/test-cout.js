/* node labo/cout-revient/test-cout.js — moteur du coût de revient (prix fictifs, noms d'articles Makro réels). */
'use strict';
var C = require('./cout.js');
var n = 0, ko = 0;
function ok(c, m) { n++; if (!c) { ko++; console.log('ÉCHEC : ' + m); } }
function proche(a, b, m) { ok(Math.abs(a - b) < 1e-6, m + ' (' + a + ' au lieu de ' + b + ')'); }
function ct(article, format) { return C.contenu({ article: article, format: format }); }

/* 1. Contenu d'un colis, sur des libellés réels du catalogue Makro */
var cas = [
  ['SOLOMILLO VACA 2,8-3,3KG VC GDB', '1 KILO', 'kg', 1],
  ['ZANAHORIA MC C-35/45 MM 5KG', '1 BOLSA', 'kg', 5],
  ['CEBOLLINO MC MJ 125G', '1 BANDEJA', 'kg', 0.125],
  ['NATA LIG COCINA 15% MC BT 1.5L', '1 BOTELLA', 'l', 1.5],
  ['LECHE ENT ASTURIANA BT 1.5L', '6 PACK', 'l', 9],
  ['QSO BURRATA 125GX8 MC (I)', '1 BANDEJA', 'kg', 1],
  ['CARPACCIO VA ARG MPM10X80GCONG', '1 CAJA', 'kg', 0.8],
  ['TARTA FINA MANZANA MC 12X100GR', '1 ESTUCHE', 'kg', 1.2],
  ['PATATA LV MON/SOP MC 60/80 12K', '1 CAJA', 'kg', 12],
  ['COBERTURA GOTA BCA 30% MC 2.5K', '1 BOLSA', 'kg', 2.5],
  ['OSTRA JOLIE MAUGER CRIA N2 24PZ/CJ FR', '1 CAJA', 'piece', 24],
  ['GELATINA HOJAS VAHINE 9UDS', '1 BLISTER', 'piece', 9],
  ['PEPINO HOLANDES MC PZ', '1 PIEZA', 'piece', 1],
  ['MELON MC SAPO C-6 PZ/KG', '1 KILO', 'kg', 1],
  ['BRANDY TORRES 5 AÑOS 70CL', '1 BOTELLA', 'l', 0.7],
  ['ALIOLI AJONG RIOBA BIBER 300ML', '1 UNIDAD', 'l', 0.3],
  ['AJO BCO EXTRA MC C-60/65MM MA1KG', '1 MALLA', 'kg', 1],
  ['CEBOLLA CHALOTA MC C-20/40 500 G', '1 MALLA', 'kg', 0.5],
  ['PAN DE MOLDE BRIOCHE 600GR METRO CHEF', '1 BOLSA', 'kg', 0.6],
  ['PATO MAGRET 3*400 GR MTK', '1 KILO', 'kg', 1],
  ['QSO ROQUEFORT 1/2PZ CANTOREL', '1 KILO', 'kg', 1],
  ['GAMBON 10/20 A BORDO MC 2KG', '1 CAJA', 'kg', 2]
];
cas.forEach(function (c) { var r = ct(c[0], c[1]); ok(r.base === c[2], c[0] + ' : base ' + r.base); proche(r.qte, c[3], c[0] + ' : quantité'); ok(!r.doute, c[0] + ' : pas de doute attendu (' + r.doute + ')'); });

/* 2. Cas douteux : jamais deviné, compté en colis avec un avertissement */
[['AZAFRAN HEBRA POTE 4SB 0,4G', '5 CAJA'], ['PUERRO MC MJ (5/6 UDS)', '1 MANOJO'], ['LECHE CONDENSADA ENTERA MC 900', '1 UNIDAD'],
 ['BROTE DE GUISANTE BJ', '1 BANDEJA'], ['SOLOMILLO VACA 2,8-3,3KG VC', '1 UNIDAD'], ['MIX 200G Y 1KG', '1 BOLSA']].forEach(function (c) {
  var r = ct(c[0], c[1]); ok(r.base === 'unite' && !!r.doute, c[0] + ' devrait être « colis » avec doute (' + r.base + ')');
});

/* 3. Prix par unité de base */
var arts = [
  { code: '1', article: 'TEST FILET', format: '1 KILO', prix: 30, premier: 28 },
  { code: '2', article: 'TEST SAUCE 1L', format: '1 BRIK', prix: '11,70', premier: '10,70' },
  { code: '3', article: 'TEST PATATE 5KG', format: '1 SACO', prix: 5, premier: 5 },
  { code: '4', article: 'TEST HUITRE 24PZ/CJ', format: '1 CAJA', prix: 24, premier: 24 },
  { code: '5', article: 'TEST LAIT BT 1.5L', format: '6 PACK', prix: 9, premier: 9 },
  { code: '6', article: 'TEST POTE 4SB 0,4G', format: '5 CAJA', prix: 10, premier: 10 },
  { code: '7', article: 'TEST ILLISIBLE', format: '1 KILO', prix: 'abc' }
];
var ix = C.indexer(arts);
proche(ix['2'].parBase, 11.7, 'sauce : prix au litre, virgule décimale');
proche(ix['2'].premierParBase, 10.7, 'sauce : premier prix');
proche(ix['3'].parBase, 1, 'patate : 5 € / 5 kg');
proche(ix['5'].parBase, 1, 'lait : 9 € / 9 litres');
proche(ix['4'].parBase, 1, 'huître : 1 € pièce');
proche(ix['6'].parBase, 2, 'colis douteux : prix / nombre de colis du format');
ok(ix['7'].ok === false, 'prix illisible refusé');

/* 4. Fiche complète */
var carte = [{ id: 'p', nom: 'Plat test', cat: 'Plats', prix: 22 }, { id: 'q', nom: 'Plat TVA 21', cat: 'Plats', prix: 12.1, tva: 21 },
  { id: 'libre', nom: 'Sélection', cat: 'Plats', prix: 0 }];
var r = C.calculer({ plat: 'p', lignes: [{ code: '1', qte: 200, unite: 'g', perte: 20 }, { code: '2', qte: 5, unite: 'cl' }, { code: '3', qte: 0.25, unite: 'kg' }] }, ix, carte);
ok(r.ok, 'fiche complète : ok ' + r.erreurs.join(','));
proche(r.cout, 0.2 / 0.8 * 30 + 0.05 * 11.7 + 0.25, 'coût = filet avec 20 % de perte + sauce + patate');
proche(r.prixHT, 20, 'prix HT = 22 / 1,10');
proche(r.pct, Math.round(1000 * r.cout / 20) / 10, 'coût matière en %');
proche(r.marge, Math.round((20 - r.cout) * 100) / 100, 'marge brute');
proche(r.ecart, Math.round((0.25 * 2 + 0.05 * 1) * 100) / 100, 'écart depuis le premier prix : filet +2 €/kg et sauce +1 €/l');

/* portions : une sauce faite pour 10 */
var r10 = C.calculer({ plat: 'p', portions: 10, lignes: [{ code: '2', qte: 1, unite: 'l' }] }, ix, carte);
proche(r10.cout, 1.17, 'recette pour 10 portions');
var r0 = C.calculer({ plat: 'p', portions: 0, lignes: [{ code: '2', qte: 1, unite: 'l' }] }, ix, carte);
proche(r0.cout, 11.7, 'portions 0 ou vide = 1');
var rq = C.calculer({ plat: 'q', lignes: [{ code: '3', qte: 1, unite: 'kg' }] }, ix, carte);
proche(rq.prixHT, 10, 'TVA de la caisse respectée (21 %)');
proche(C.calculer({ plat: 'p', lignes: [{ code: '1', qte: '150,5', unite: 'g' }] }, ix, carte).cout, 0.1505 * 30, 'quantité tapée avec une virgule');

/* 5. Jamais compté quand c'est faux */
function bloque(f, m) { var x = C.calculer(f, ix, carte); ok(!x.ok && x.pct === undefined, m + ' : doit bloquer'); return x; }
bloque({ plat: 'p', lignes: [{ code: '1', qte: 1, unite: 'piece' }] }, 'pièce sur un article au kilo');
bloque({ plat: 'p', lignes: [{ code: '4', qte: 100, unite: 'g' }] }, 'grammes sur des huîtres à la pièce');
bloque({ plat: 'p', lignes: [{ code: '2', qte: 100, unite: 'g' }] }, 'grammes sur une sauce au litre');
bloque({ plat: 'p', lignes: [{ code: '1', qte: '', unite: 'g' }] }, 'quantité vide');
bloque({ plat: 'p', lignes: [{ code: '1', qte: -5, unite: 'g' }] }, 'quantité négative');
bloque({ plat: 'p', lignes: [{ code: '999', qte: 5, unite: 'g' }] }, 'article inconnu');
bloque({ plat: 'p', lignes: [{ code: '7', qte: 5, unite: 'g' }] }, 'article au prix illisible');
bloque({ plat: 'p', lignes: [{ code: '1', qte: 5, unite: 'g', perte: 100 }] }, 'perte de 100 %');
bloque({ plat: 'p', lignes: [] }, 'fiche vide');
bloque({ plat: 'inconnu', lignes: [{ code: '1', qte: 5, unite: 'g' }] }, 'plat absent de la carte');
bloque({ plat: 'libre', lignes: [{ code: '1', qte: 5, unite: 'g' }] }, 'prix libre en caisse');
var mix = bloque({ plat: 'p', lignes: [{ code: '1', qte: 200, unite: 'g' }, { code: '999', qte: 5, unite: 'g' }] }, 'une ligne fausse sur deux');
ok(mix.erreurs.length === 1 && /ligne 2/.test(mix.erreurs[0]), 'l\'erreur dit quelle ligne');
var dt = C.calculer({ plat: 'p', lignes: [{ code: '6', qte: 1, unite: 'unite' }] }, ix, carte);
ok(dt.ok && dt.doutes.length === 1, 'colis douteux : calculé mais signalé « à vérifier »');

/* 6. Repère réglable */
ok(C.niveau(30, 30) === 'ok' && C.niveau(30.1, 30) === 'surveiller' && C.niveau(35, 30) === 'surveiller' && C.niveau(35.1, 30) === 'haut', 'niveaux autour du repère');
ok(C.niveau(NaN, 30) === 'inconnu' && C.niveau(null, 30) === 'inconnu', 'pas de couleur sans chiffre');

/* 7. Export au format de l'onglet « Fiches stock » : fiches complètes et sans doute seulement */
var ex = C.versFichesStock([{ plat: 'p', lignes: [{ code: '1', qte: 200, unite: 'g', perte: 20 }] },
  { plat: 'q', portions: 4, lignes: [{ code: '4', qte: 8, unite: 'piece' }] },
  { plat: 'p', lignes: [{ code: '1', qte: 200, unite: 'g' }, { code: '1', qte: '', unite: 'g' }] },
  { plat: 'retire', lignes: [{ code: '1', qte: 100, unite: 'g' }] },
  { plat: 'p', lignes: [{ code: '6', qte: 1, unite: 'unite' }] },
  { plat: 'p', lignes: [] }], ix, carte);
ok(ex.lignes.length === 2, 'export : 2 lignes de fiches complètes (' + ex.lignes.length + ')');
ok(ex.lignes[0][0] === 'Plat test' && ex.lignes[0][1] === 'TEST FILET' && ex.lignes[0][2] === 0.25 && /kg brut par portion \(perte comprise\) ; code Makro 1 ; perte 20 %/.test(ex.lignes[0][3]), 'export : plat, article, quantité brute, note ' + JSON.stringify(ex.lignes[0]));
ok(ex.lignes[1][2] === 2 && /piece/.test(ex.lignes[1][3]), 'export : 8 huîtres pour 4 = 2 par portion');
ok(ex.refusees.length === 3, 'export : fiche à quantité vide, plat retiré, colis douteux refusés (' + JSON.stringify(ex.refusees) + ')');
ok(ex.refusees.some(function (x) { return /plat retire/.test(x.nom) && /introuvable/.test(x.raison); }), 'plat retiré : nommé et expliqué, jamais de colonne Plat vide');
ok(ex.refusees.some(function (x) { return /à vérifier/.test(x.raison); }), 'doute : refusé avec la raison');

/* 7 bis. Retours du juge : rien de faux présenté comme sûr */
var ix2 = C.indexer([{ code: 'z', article: 'ZERO 1KG', format: '1 BOLSA', prix: 0, premier: 0 },
  { code: 'n', article: 'SANS PREMIER 1KG', format: '1 BOLSA', prix: 4 }, { code: 'z0', article: 'PREMIER ZERO 1KG', format: '1 BOLSA', prix: 4, premier: 0 }]);
ok(!C.calculer({ plat: 'p', lignes: [{ code: 'z', qte: 200, unite: 'g' }] }, ix2, carte).ok, 'prix Makro 0 € refusé');
var sp = C.calculer({ plat: 'p', lignes: [{ code: 'n', qte: 1, unite: 'kg' }] }, ix2, carte);
ok(sp.ok && sp.ecart === null, 'premier prix absent : écart inconnu (null), pas +0,00 €');
ok(C.calculer({ plat: 'p', lignes: [{ code: 'z0', qte: 1, unite: 'kg' }] }, ix2, carte).ecart === null, 'premier prix 0 : écart inconnu');
['', '0', 'abc', -2].forEach(function (v) { ok(!C.calculer({ plat: 'p', portions: v, lignes: [{ code: '2', qte: 1, unite: 'l' }] }, ix, carte).ok, 'portions « ' + v + ' » : fiche incomplète'); });
['abc', -50].forEach(function (v) { ok(!C.calculer({ plat: 'p', lignes: [{ code: '1', qte: 100, unite: 'g', perte: v }] }, ix, carte).ok, 'perte « ' + v + ' » : refusée'); });
ok(C.calculer({ plat: 'p', lignes: [{ code: '1', qte: 100, unite: 'g', perte: '' }] }, ix, carte).ok, 'perte vide = 0 %');
var dt2 = C.calculer({ plat: 'p', lignes: [{ code: '6', qte: 1, unite: 'unite' }] }, ix, carte);
ok(dt2.ok && dt2.fiable === false, 'doute : chiffre calculé mais marqué non fiable');
ok(C.calculer({ plat: 'p', lignes: [{ code: '1', qte: 100, unite: 'g' }] }, ix, carte).fiable === true, 'fiche propre : fiable');
var lib = C.calculer({ plat: 'libre', prixRef: '33', lignes: [{ code: '1', qte: 100, unite: 'g' }] }, ix, carte);
ok(lib.ok && lib.prixRef && Math.abs(lib.prixHT - 30) < 1e-9, 'prix libre + prix de référence 33 € TTC = 30 € HT');
ok(!C.calculer({ plat: 'libre', prixRef: 'x', lignes: [{ code: '1', qte: 100, unite: 'g' }] }, ix, carte).ok, 'prix de référence illisible refusé');
ok(/prix de référence/.test(C.calculer({ plat: 'libre', lignes: [{ code: '1', qte: 100, unite: 'g' }] }, ix, carte).erreurs.join()), 'prix libre sans référence : on dit quoi faire');

/* 7 bis. Articles d'autres fournisseurs, saisis à la main */
var M1 = C.ajouterManuel([], { article: 'Huile test 5L 2x3KG', fournisseur: 'GM Cash', prix: '10,00', contenu: '5', unite: 'l' }, '2026-12-01');
ok(M1.ok && !M1.maj && M1.liste.length === 1, 'article ajouté');
var PM = C.prixArticle(M1.liste[0]);
ok(PM.ok && PM.base === 'l' && PM.parBase === 2 && !PM.doute, 'contenu déclaré, le nom n\'est pas interprété');
var M2 = C.ajouterManuel(M1.liste, { article: ' HUILE  test 5l 2x3kg ', fournisseur: 'gm cash', prix: '12', contenu: '5', unite: 'l' }, '2026-12-20');
ok(M2.maj && M2.liste.length === 1 && M2.liste[0].prix === 12 && M2.liste[0].premier === 10, 'même article : prix mis à jour, premier prix gardé');
ok(C.ajouterManuel(M2.liste, { article: 'Huile test 5L 2x3KG', fournisseur: 'GM Cash', prix: '3', contenu: '1', unite: 'l' }).liste[0].premier === 3, 'contenu changé : pas de fausse hausse');
ok(C.ajouterManuel(M2.liste, { article: 'Huile test 5L 2x3KG', fournisseur: 'Autre', prix: '9', contenu: '5', unite: 'l' }).liste.length === 2, 'autre fournisseur : article distinct');
[{ article: '' }, { fournisseur: '' }, { prix: '0' }, { prix: 'abc' }, { contenu: '' }, { unite: 'x' }].forEach(function (o) {
  ok(!C.ajouterManuel([], Object.assign({ article: 'A', fournisseur: 'B', prix: '1', contenu: '1', unite: 'kg' }, o)).ok, 'refusé : ' + JSON.stringify(o));
});
[['g', 500, 'kg', 4], ['cl', 50, 'l', 4], ['ml', 500, 'l', 4], ['piece', 4, 'piece', 0.5]].forEach(function (u) {
  var p = C.prixArticle(C.ajouterManuel([], { article: 'A', fournisseur: 'B', prix: 2, contenu: u[1], unite: u[0] }).liste[0]);
  ok(p.base === u[2] && Math.abs(p.parBase - u[3]) < 1e-9, 'unité ' + u[0]);
});
var fm = { plat: 'm', lignes: [{ code: M2.liste[0].code, qte: 100, unite: 'ml' }] }, cm = [{ id: 'm', nom: 'M', cat: 'Plats', prix: 11 }];
var rm = C.calculer(fm, C.indexer(M2.liste), cm);
ok(rm.fiable && Math.abs(rm.cout - 0.24) < 1e-9 && Math.abs(rm.ecart - 0.04) < 1e-9, 'coût et hausse avec un article manuel');
ok(/autre fournisseur, gm cash/.test(C.versFichesStock([fm], C.indexer(M2.liste), cm).lignes[0][3]), 'export : pas présenté comme Makro');

/* 8. Volume : 176 plats × 8 lignes */
var big = []; for (var i = 0; i < 400; i++) big.push({ code: 'b' + i, article: 'ART ' + i + ' 1KG', format: '1 BOLSA', prix: 1 + i % 7 });
var ixb = C.indexer(big), carteb = [], t0 = Date.now(), tot = 0;
for (var k = 0; k < 176; k++) carteb.push({ id: 'x' + k, nom: 'X' + k, cat: 'Plats', prix: 20 });
carteb.forEach(function (p, k) { var f = { plat: p.id, lignes: [] }; for (var j = 0; j < 8; j++) f.lignes.push({ code: 'b' + ((k * 8 + j) % 400), qte: 100, unite: 'g' }); tot += C.calculer(f, ixb, carteb).cout; });
var ms = Date.now() - t0;
ok(ms < 200 && tot > 0, '176 fiches calculées en ' + ms + ' ms');

console.log((n - ko) + ' / ' + n + ' vérifications' + (ko ? ' — ' + ko + ' ÉCHEC(S)' : ' — tout est vert'));
process.exit(ko ? 1 : 0);
