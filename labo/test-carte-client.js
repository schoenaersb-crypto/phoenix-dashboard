// node labo/test-carte-client.js — calcul de la remise du Club, montants en centimes, données fictives.
const a = require('assert'), c = require('../carte-client.js'); let n = 0; const ok = (x, y, m) => { a.deepStrictEqual(x, y, m); n++; };
const l = [{ nom: 'Magret', cat: 'Plats', pu: 2900, qte: 2 }, { nom: 'Mojito', cat: 'Cocktails', pu: 990, qte: 1 }, { nom: 'LUNCH', cat: 'Lunch', pu: 1790, qte: 1 }, { nom: 'Café', cat: 'Cafés & thé', pu: 280, qte: 2 }, { nom: 'Thé', cat: 'Cafés & thé', pu: 350, qte: 1, offert: true }];
const R = { parEuro: 1, palier: 100, valeur: 5, sauf: ['Cocktails'] }, promo = (regle, u = true) => ({ utilisable: u, regle });
const q = (x, li = l) => { const r = c.choisit(Object.assign({ points: 0, regles: R }, x), li, 2); return [r.quoi, r.mt, r.pts]; };
ok(q({ promo: promo({ t: 'pct', v: 10, sauf: ['Lunch'] }) }), ['promo', 636, 0], '-10 % hors lunch et hors alcool');
ok(q({ promo: promo({ t: 'art', cats: ['Cafés & thé'], max: 1 }) }), ['promo', 280, 0], 'un café');
ok(q({ promo: promo({ t: 'art', cats: ['Desserts'], max: 1 }) }), ['', 0, 0], 'pas de dessert sur l’addition');
ok(q({ promo: promo({ t: 'pct', v: 10 }, false) }), ['', 0, 0], 'promotion pas encore utilisable');
ok(q({ points: 99 }), ['', 0, 0]); ok(q({ points: 250 }), ['points', 1000, 200]);
ok(q({ points: 5000 }, [l[0]]), ['points', 5500, 1100], 'jamais plus que l’addition');
ok(q({ points: 500, promo: promo({ t: 'pct', v: 10 }) }), ['points', 2500, 500], 'jamais les deux, le plus avantageux');
ok(q({ points: 100, choix: 'non' }), ['', 0, 0]); ok(q({ points: 500 }, [l[1]]), ['', 0, 0], 'alcool seul');
ok(c.gagne(8650, R), 86); ok(c.codeLu('https://x/#ABC234'), 'ABC234'); ok(c.codeLu('abc'), '');
console.log(n + ' calculs de remise du Club justes.');
