// node labo/encaissement-sur/test-encaissement.js — calculs purs, données fictives, montants en centimes.
const E = require('./encaissement.js'); const assert = require('assert'); let n = 0;
const ok = (c, m) => { assert(c, m); n++; console.log('  ✓ ' + m); };
const H = 3600e3, t0 = new Date('2026-12-10T13:00:00').getTime();
const jourDe = ts => { const d = new Date(ts); if (d.getHours() < 5) d.setDate(d.getDate() - 1); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
const L = (nom, pu, qte = 1, offert = false) => ({ nom, pu, qte, offert });
const plats = [L('Plat A', 2000), L('Boisson B', 300, 2)];
const V = (o = {}) => Object.assign({ no: 'X-1', ts: t0 + 2 * H, table: 'T2', total: 2600, ouvertA: t0, encaisse: 'Client 1', lignes: plats, paiements: [{ mode: 'carte', montant: 2600, recu: 2600, rendu: 0, pourboire: 0, ts: t0 + 2 * H, qui: 'P1' }] }, o);
const T = (o = {}) => Object.assign({ ref: 'T2', ts: t0, paiements: [] }, o);
const D = (tb, lig, ventes, now = t0 + 3 * H, ann) => E.doublon(tb, lig, ventes, jourDe, now, ann);

// — table déjà encaissée —
let d = D(T(), plats, [V()]); ok(d && d.genre === 'sur' && d.liberable, 'même heure d’ouverture : double certain, table libérable');
ok(D(T({ ref: 'T5' }), plats, [V()]).genre === 'sur', 'reconnue même si la copie porte un autre numéro de table');
ok(D(T({ ts: t0 + 9, tsOuvert: t0 }), plats, [V()]).genre === 'sur', 'table transférée (tsOuvert) : reconnue');
ok(D(T(), [plats[0]], [V()]).liberable, 'copie plus ancienne (plats en moins) : libérable');
d = D(T(), plats.concat(L('Dessert C', 900)), [V()]); ok(!d.liberable && d.plus.length === 1 && d.plus[0].nom === 'Dessert C' && d.plus[0].qte === 1, 'un dessert en plus : jamais libérée, le dessert est nommé');
d = D(T(), [plats[0], L('Boisson B', 300, 3)], [V()]); ok(!d.liberable && d.plus[0].qte === 1, 'une boisson de plus du même nom : comptée');
ok(D(T(), [L('Plat A', 2000), plats[1]], [V({ lignes: [L('Plat A', 2000, 1, true), plats[1]] })]).liberable, 'plat offert juste avant de payer : pas présenté comme impayé');
ok(D(T(), [L('Plat A', 2000), plats[1]], [V({ lignes: [L('Plat A', 1600), plats[1]] })]).liberable, 'plat remisé de 20 % : pas présenté comme impayé');
ok(D(T(), plats.concat(L('Dessert C', 900)), [V()], undefined, [{ nom: 'Dessert C', qte: 1 }]).liberable, 'plat supprimé avant de payer : pas présenté comme impayé');
d = D(T(), [Object.assign(L('Plat A', 2000), { ts: t0 + H, id: 1 }), Object.assign(L('Plat A', 2000), { ts: t0 + 2.5 * H, id: 2 })], [V({ lignes: [L('Plat A', 2000, 2)] })]); ok(!d.liberable && d.plus[0].id === 2, 'même plat recommandé après le paiement : impayé, jamais libéré');
d = D(T(), plats.concat(L('Dessert C', 900)), [V(), V({ no: 'X-2', ts: t0 + 2.2 * H, lignes: [L('Dessert C', 900)] })]); ok(d.liberable, 'payée en deux tickets : les deux sont pris en compte');
const S1 = E.supprimes([{ type: 'annulation', table: 'T2', ts: t0 + H, detail: '2× Salade — chèvre — Erreur' }, { type: 'annulation', table: 'T3', ts: t0 + H, detail: '1× Autre — Test' }, { type: 'annulation', table: 'T2', ts: t0 + 9 * H, detail: '1× Tard — Test' }], 'T2', t0, t0 + 2 * H);
ok(S1.length === 1 && S1[0].qte === 2 && S1[0].nom === 'Salade — chèvre', 'suppressions lues dans le journal : bonne table, avant la vente');
ok(E.doubles([V(), V({ no: 'X-2' })]).length === 1 && !E.doubles([V(), V({ no: 'X-2', ouvertA: t0 + 1 })]).length, 'deux ventes de la même table signalées, deux tables différentes non');
ok(!E.doubles([V(), V({ no: 'X-2', lignes: [L('Dessert C', 900)] })]).length, 'dessert payé à part : pas signalé comme double');
ok(D(T(), [L('Boisson B', 300), L('Boisson B', 300), plats[0]], [V()]).liberable, 'mêmes plats saisis en lignes séparées : reconnus');
ok(D(T({ paiements: [{ ts: t0 + 2 * H, montant: 2600, mode: 'carte' }] }), plats, [V()]).liberable, 'copie avec un paiement déjà dans le ticket : libérable');
ok(!D(T({ paiements: [{ ts: t0 + 2.5 * H, montant: 500, mode: 'carte' }] }), plats, [V()]).liberable, 'nouveau paiement sur la table : jamais libérée');
d = D(T({ ts: t0 + 2.9 * H }), plats, [V()]); ok(d && d.genre === 'peutetre', 'table rouverte, mêmes plats, même jour : simple question');
ok(!D(T({ ts: t0 + 2.9 * H }), [plats[0]], [V()]), 'table rouverte, plats différents : aucune question');
ok(!D(T({ ref: 'T3', ts: t0 + 2.9 * H }), plats, [V()]), 'autre table, mêmes plats : aucune question');
ok(!D(T({ ts: t0 + 24 * H }), plats, [V()], t0 + 25 * H), 'lendemain, journée non clôturée : aucune question');
ok(D(T({ ts: new Date('2026-12-11T00:30:00').getTime() }), plats, [V({ ts: new Date('2026-12-10T23:50:00').getTime() })], new Date('2026-12-11T01:00:00').getTime()).genre === 'peutetre', 'après minuit, même service : question posée');
ok(!D(T({ ts: new Date('2026-12-11T05:30:00').getTime() }), plats, [V({ ts: new Date('2026-12-10T23:50:00').getTime() })], new Date('2026-12-11T06:00:00').getTime()), 'après 5 h : nouveau jour de service');
ok(!D(T({ ts: 5 }), [L('Plat A', 0, 1, true)], [V({ total: 0, lignes: [L('Plat A', 0, 1, true)], ouvertA: 1 })]), 'ticket à 0 € : pas de question');
ok(!D(T(), [], [V()]) && !D(null, plats, [V()]) && !D(T(), plats, []), 'table vide, absente, aucune vente : rien');
ok(!D(T({ ts: undefined }), [plats[0]], [V({ ouvertA: undefined })]), 'heure d’ouverture absente des deux côtés : pas de faux « certain »');

// — répartir —
const P = (mode, montant, qui = 'P1', pb = 0, ts = 1) => ({ mode, montant, recu: montant + pb, rendu: 0, pourboire: pb, ts, qui });
let r = E.repartit([P('carte', 2600)], 0, 0, 0); ok(r.length === 1 && r[0].mode === 'especes' && r[0].montant === 2600 && r[0].recu === 2600, 'carte → espèces');
r = E.repartit([P('carte', 2600)], 1000, 0, 0); ok(E.part(r, 'carte') === 1000 && E.part(r, 'especes') === 1600, 'carte → 10 + 16 espèces');
r = E.repartit([P('carte', 1000, 'P1'), P('especes', 1600, 'P2')], 2600, 0, 0); ok(r.every(p => p.mode === 'carte') && r.filter(p => p.qui === 'P2')[0].montant === 1600, 'chaque personne garde le montant encaissé');
r = E.repartit([P('acompte', 5000), P('carte', 2600)], 0, 0, 0); ok(r[0].mode === 'acompte' && r[0].montant === 5000 && E.part(r, 'especes') === 2600, 'l’acompte ne bouge pas');
r = E.repartit([P('carte', 2600, 'P1', 400)], 0, 0, 400); ok(E.pourb(r, 'especes') === 400 && E.pourb(r, 'carte') === 0 && r[0].recu === 3000, 'le pourboire suit le seul moyen utilisé');
r = E.repartit([P('carte', 2600)], 1000, 300, 100); ok(E.pourb(r, 'carte') === 300 && E.pourb(r, 'especes') === 100, 'pourboires carte et espèces gardés séparément');
r = E.repartit([P('carte', 2600)], 1000, 0, 200); ok(E.pourb(r, 'especes') === 200 && E.pourb(r) === 200, 'partagé : pourboire du côté choisi');
for (const [c, pb] of [[-1, 0], [2601, 0], [NaN, 0], [10.5, 0], [2600, -5], [2600, null], [2600, 2601], [0, 100], ['5', 0]]) ok(E.repartit([P('carte', 2600)], c, pb, 0) === null, 'refusé : ' + c + ' / ' + pb);
ok(E.repartit([P('acompte', 5000)], 0, 0, 0) === null, 'ticket payé par acompte seul : rien à corriger');
let bon = 0; for (let i = 0; i < 2000; i++) { const ps = [...Array(1 + i % 4)].map((_, k) => P(k % 2 ? 'carte' : 'especes', 1 + (i * 37 + k * 911) % 9000, 'P' + k)); const tot = E.aCorriger(ps), c = (i * 101) % (tot + 1); const q = E.repartit(ps, c, 0, 0); if (E.part(q, 'carte') === c && E.aCorriger(q) === tot && q.every(p => p.montant > 0)) bon++; }
ok(bon === 2000, '2 000 répartitions : total et part carte toujours exacts');

// — saisie —
ok(E.lit('12,5') === 1250 && E.lit('12.50 €') === 1250 && E.lit('') === 0 && E.lit('0,29') === 29 && E.lit('1 200') === 120000, 'montants tapés lus');
ok(['abc', '1,2,3', '-5', '12,555', '1e3'].every(x => E.lit(x) === null), 'montants illisibles refusés');

// — corrections lues dans le journal —
const j = (ts, ps, no = 'X-1') => ({ ts, type: 'paiement_corrige', detail: no, paiements: ps });
const v = V(), avant = JSON.stringify(v);
let a = E.applique([v], [j(1, [P('especes', 2600)])]); ok(a[0].paiements[0].mode === 'especes' && a[0].corrige && JSON.stringify(v) === avant, 'correction appliquée, vente d’origine intacte');
a = E.applique([v], [j(9, [P('carte', 1000), P('especes', 1600)]), j(5, [P('especes', 2600)])]); ok(E.part(a[0].paiements, 'carte') === 1000, 'deux corrections : la plus récente gagne, quel que soit l’ordre');
ok(E.applique([v], [j(1, [P('especes', 9999)])])[0] === v, 'correction qui ne retombe pas sur le total : ignorée');
ok(E.applique([v], [{ ts: 1, type: 'paiement_corrige', detail: 'X-1' }, j(1, [P('especes', 2600)], 'X-2')])[0] === v, 'correction abîmée ou d’un autre ticket : ignorée');
console.log('\n' + n + ' vérifications encaissement sûr passées.');
