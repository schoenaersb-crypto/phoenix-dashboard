/* node labo/allergie-plat/test-allergie.js — logique seule, sans navigateur, données fictives. */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
let n = 0, ko = 0;
function ok(c, m){ n++; if(c) console.log('  ✓', m); else { ko++; console.log('  ✗', m); } }
function charge(lg){
  const g = { LG: lg || 'fr', document: { addEventListener(){}, getElementById(){ return null; } },
    optionsTexte(l){ const r = []; if(l.retraits && l.retraits.length) r.push('sans ' + l.retraits.join(', ')); return { g: l.note || '', r: r.join(' · ') }; },
    dessinerFeuille(){}, validerProduit(){}, feuilleLigne(){} };
  g.optionsBon = function(l){ return g.optionsTexte(l); };   // comme dans la caisse : optionsBon appelle optionsTexte
  g.window = g;
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'allergie.js'), 'utf8').replace('typeof window !== \'undefined\' ? window : globalThis', 'window'), g);
  return g;
}
const g = charge(), A = g.PHX_ALG_PLAT;
ok(A.CODES.length === 14, '14 allergènes réglementaires (UE 1169/2011, annexe II)');
for (const lg of Object.keys(A.LAB)) ok(A.CODES.every(c => A.LAB[lg][c] && A.LAB[lg][c].trim()), 'libellés complets en ' + lg);
for (const k of Object.keys(A.TXT)) ok(['fr','es','pt','ar','en','nl'].every(l => A.TXT[k][l]), 'texte « ' + k + ' » dans les 6 langues');
ok(A.texteBon([]) === '', 'aucune allergie → rien');
ok(A.texteBon(undefined) === '' && A.texteBon('gluten') === '' && A.texteBon(null) === '', 'valeur abîmée → rien, sans planter');
ok(A.texteBon(['fruits_coque', 'gluten']) === 'ALLERGIE : gluten, fruits à coque', 'ordre réglementaire, en français');
ok(A.texteBon(['gluten', 'gluten', 'xx', '<script>']) === 'ALLERGIE : gluten', 'doublons et codes inconnus écartés');
ok(A.cle(['lait', 'oeufs']) === A.cle(['oeufs', 'lait', 'lait']), 'même liste = même clé (bouton Prévenir masqué après envoi)');
let o = g.optionsBon({ retraits: ['oignons'], alg: ['sesame'] });
ok(o.r === 'ALLERGIE : sésame · sans oignons', 'allergie en tête des retraits');
o = g.optionsBon({ retraits: [], alg: ['lait'] });
ok(o.r === 'ALLERGIE : lait', 'allergie seule');
o = g.optionsBon({ retraits: ['oignons'] });
ok(o.r === 'sans oignons', 'plat sans allergie : inchangé');
o = g.optionsBon({ retraits: [], note: 'bien cuit' });
ok(o.r === '' && o.g === 'bien cuit', 'précision libre inchangée');
ok(g.optionsTexte({ retraits: ['oignons'], alg: ['sesame'] }).r === 'sans oignons', 'hors cuisine/salle (addition, ticket client, vente) : jamais l’allergie');
ok(A.TXT.qte.fr.replace(/\{n\}/g, 2).indexOf('2 plats') > 0, 'quantité 2 : le texte le dit');
const g2 = charge('ar');
ok(g2.optionsBon({ alg: ['poisson'] }).r === 'ALLERGIE : poisson', 'caisse en arabe : le bon reste en français');
const g3 = charge('de');
ok(g3.PHX_ALG_PLAT.texteBon(['lupin']) === 'ALLERGIE : lupin', 'langue inconnue → repli français');
// Chargé deux fois : une seule enveloppe
const g4 = charge(); const src = fs.readFileSync(path.join(__dirname, 'allergie.js'), 'utf8').replace('typeof window !== \'undefined\' ? window : globalThis', 'window');
vm.runInNewContext(src, g4);
ok(g4.optionsBon({ alg: ['soja'] }).r === 'ALLERGIE : soja', 'script chargé deux fois : pas d’allergie en double');
const t0 = Date.now(); for (let i = 0; i < 20000; i++) g.optionsBon({ retraits: ['a'], alg: A.CODES }); 
ok(Date.now() - t0 < 500, '20 000 lignes décrites en ' + (Date.now() - t0) + ' ms');
console.log(ko ? `ÉCHEC ${ko}/${n}` : `OK ${n}/${n}`); process.exit(ko ? 1 : 0);
