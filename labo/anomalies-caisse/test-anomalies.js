/* node labo/anomalies-caisse/test-anomalies.js */
global.PHXAnomalies = require('./anomalies.js');
var A = global.PHXAnomalies, exemple = require('./donnees-exemple.js');
var n = 0, ko = 0;
function ok(c, m){ n++; if(!c){ ko++; console.log('ÉCHEC', m); } }
function T(s){ return Date.parse(s); }
var NOW = T('2026-12-01T21:00:00+01:00');
function codes(r){ return r.alertes.map(function(a){ return a.code; }); }
function v(no, ts, table, total, lignes, extra){
  var o = { no:no, ts:ts, jour:'2026-12-01', table:table, total:total, lignes:lignes||[{nom:'Plat',qte:1,pu:total}], paiements:[{mode:'carte',montant:total}] };
  for(var k in (extra||{})) o[k] = extra[k];
  return o;
}

/* 1. Motifs « test » mal tapés */
['Test','Tezt','Trst','TEST','test 2','Tests','Essai','Prueba','Proef','tést'].forEach(function(m){ ok(A.estMotifTest(m), 'motif test : ' + m); });
['Geste commercial','Erreur de saisie','Mauvaise table','Toast','Tart','','Client parti', null].forEach(function(m){ ok(!A.estMotifTest(m), 'pas un test : ' + m); });

/* 2. Jour de service à Madrid (coupure 5 h, changement d'heure du 25/10/2026) */
ok(A.jourService(T('2026-12-02T04:59:00+01:00')) === '2026-12-01', 'avant 5 h = veille');
ok(A.jourService(T('2026-12-02T05:00:00+01:00')) === '2026-12-02', '5 h = jour même');
ok(A.jourService(T('2026-10-25T04:30:00+01:00')) === '2026-10-24', 'nuit du changement d\'heure');
ok(A.jourService(T('2026-07-15T23:30:00Z')) === '2026-07-15', 'été : 01:30 Madrid = veille');

/* 3. Lecture de l'onglet Ventes caisse */
var F = A.depuisFeuille([
  ['Jour','Horodatage','Ticket','Table','Couverts','Serveur','Encaisse par','Brut','Remise','Offerts','Total','Especes','Carte','Pourboire','Lignes'],
  ['2026-11-15','16/11/2026 20:44:08','N-2','T6','2','A','A','155,2','0','0','155,2','0','155,2','0','1x Huîtres | 2x Vin'],
  ['2026-11-15','16/11/2026 20:44:31','N-3','T6','2','A','A','155,2','0','0','155,2','0','155,2','0','2x Vin | 1x Huîtres'],
  [], ['2026-11-15','pas une date','N-9','T1','2','A','A','1','0','0','1','1','0','0','x'],
  ['2026-07-10','10/07/2026 22:15:00','N-4','T2','2','A','A','10','0','0','10','10','0','12','1x Bière']
]);
ok(F.ventes.length === 3 && F.illisibles.length === 1 && F.illisibles[0].ligne === 5, 'lecture feuille ' + JSON.stringify(F.illisibles));
ok(F.ventes[0].ts === T('2026-11-16T20:44:08+01:00'), 'heure d\'hiver Madrid');
ok(F.ventes[2].ts === T('2026-07-10T22:15:00+02:00'), 'heure d\'été Madrid');
ok(F.ventes[0].total === 155.2 && F.ventes[2].pourboire === 12, 'nombres « 155,2 »');
var Fo = A.depuisFeuille([['Ticket','Lignes','Horodatage','Total','Table','Jour'],['Z-1','1x A','01/12/2026 13:00','9,5','T4','2026-12-01']]);
ok(Fo.ventes.length === 1 && Fo.ventes[0].total === 9.5 && Fo.ventes[0].table === 'T4', 'colonnes dans le désordre, sans secondes');
var rF = A.analyse({ ventes:F.ventes, joursClos:['2026-11-15'], maintenant:NOW });
ok(codes(rF).filter(function(c){ return c === 'doublon'; }).length === 1, 'doublon lignes dans le désordre ' + codes(rF));
ok(codes(rF).indexOf('sans_z') >= 0, 'jour 10/07 sans Z (11/15 clos) ' + codes(rF));
ok(rF.alertes.filter(function(a){ return a.code === 'sans_z'; }).length === 1, 'le jour clos n\'est pas signalé');
ok(codes(rF).indexOf('pourboire') >= 0, 'pourboire 120 %');

/* 4. Doublons */
var t0 = T('2026-12-01T20:00:00+01:00'), M = 60000;
function rv(list, j){ return A.analyse({ ventes:list, journal:j||[], maintenant:NOW }); }
ok(codes(rv([v('a',t0,'T1',50), v('b',t0+9*M,'T1',50)])).indexOf('doublon') >= 0, 'doublon à 9 min');
ok(codes(rv([v('a',t0,'T1',50), v('b',t0+11*M,'T1',50)])).indexOf('doublon') < 0, 'pas de doublon à 11 min');
ok(codes(rv([v('a',t0,'T1',50), v('b',t0+M,'T2',50)])).indexOf('doublon') < 0, 'autre table');
ok(codes(rv([v('a',t0,'T1',50), v('b',t0+M,'T1',50.1)])).indexOf('doublon') < 0, 'autre total');
ok(codes(rv([v('a',t0,'T1',50,[{nom:'X',qte:1}]), v('b',t0+M,'T1',50,[{nom:'Y',qte:1}])])).indexOf('doublon') < 0, 'autres plats');
ok(codes(rv([v('a',t0,'T1',0), v('b',t0+M,'T1',0)])).indexOf('doublon') < 0, 'tickets à 0 € ignorés');
ok(codes(rv([v('a',t0,'T1',50), v('b',t0+M,'T1',50), v('c',t0+2*M,'T1',50)])).filter(function(c){ return c === 'doublon'; }).length === 2, 'triple encaissement = 2 alertes');
ok(codes(rv([v('b',t0+M,'T1',50), v('a',t0,'T1',50)])).indexOf('doublon') >= 0, 'ordre d\'arrivée indifférent');
var rA = rv([v('a',t0,'T1',50), v('b',t0+M,'T1',50,null,{paiements:[{mode:'especes',montant:50}]})],
            [{ ts:t0+3*M, qui:'B', type:'ticket_annule', detail:'b', motif:'doublon' }]);
ok(codes(rA).indexOf('doublon') < 0 && codes(rA).indexOf('ticket_annule') >= 0, 'doublon déjà annulé : plus de doublon, annulation notée');
ok(rA.alertes.filter(function(a){ return a.code === 'ticket_annule'; })[0].niveau === 'rouge', 'annulation d\'un ticket espèces = rouge');
ok(rA.resume.tickets === 1 && rA.resume.ca === 50, 'ticket annulé hors CA');
var rA2 = rv([v('a',t0,'T1',50)], [{ ts:t0+3*M, qui:'B', type:'ticket_annule', detail:'a', motif:'' }]);
ok(rA2.alertes[0].niveau === 'orange' && /aucun/.test(rA2.alertes[0].detail), 'annulation carte = orange, motif aucun');
ok(codes(rv([], [{ ts:t0, qui:'B', type:'ticket_annule', detail:'inconnu' }])).indexOf('ticket_annule') >= 0, 'ticket annulé introuvable : signalé quand même');

ok(codes(rv([v('INT-E-1',t0,'T4',80), v('INT-X-1',t0+20000,'T4',80)])).indexOf('doublon') >= 0, 'deux tablettes encaissent la même table : doublon');

/* 5. Journée sans Z */
function vj(j){ return v('x'+j, T(j+'T21:00:00+01:00'), 'T1', 10, null, { jour:j }); }
ok(codes(rv([vj('2026-11-30')])).indexOf('sans_z') < 0, 'journée d\'hier : pas encore une alerte');
ok(codes(rv([vj('2026-11-29')])).indexOf('sans_z') >= 0, 'journée d\'avant-hier : alerte');
ok(codes(rv([vj('2026-30-07')])).indexOf('sans_z') < 0, 'date impossible ignorée');
var rZ = A.analyse({ ventes:[vj('2026-11-17'), vj('2026-11-28')], maintenant:NOW });
ok(rZ.alertes[0].code === 'sans_z' && /17\/11/.test(rZ.alertes[0].titre) && /2 tickets/.test(rZ.alertes[0].detail) === false, 'deux jours distincts = deux alertes');
ok(A.analyse({ ventes:[], ouvertA:T('2026-11-20T12:00:00+01:00'), maintenant:NOW }).alertes[0].code === 'sans_z', 'caisse ouverte sans vente depuis le 20/11');
ok(A.analyse({ ventes:[], ouvertA:T('2026-12-01T12:00:00+01:00'), maintenant:NOW }).alertes.length === 0, 'caisse ouverte aujourd\'hui');
ok(codes(A.analyse({ ventes:[vj('2026-11-29')], seuils:{ joursSansZ:5 }, maintenant:NOW })).indexOf('sans_z') < 0, 'seuil modifiable');

/* 6. Suppressions */
function ann(qui, motif, mt, k){ return { ts:t0+(k||0)*M, qui:qui, type:'annulation', table:'T1', detail:'1× Plat — '+motif, montant:mt }; }
var rT = rv([], [ann('A','Test',10), ann('A','Tezt',5), ann('B','Trst',2), ann('B','Erreur de saisie',3)]);
var aT = rT.alertes.filter(function(a){ return a.code === 'motif_test'; })[0];
ok(aT && aT.p.n === 3 && aT.montant === 17 && /A : 2, B : 1/.test(aT.detail), 'motif test : 3 plats, 17 €, par personne ' + (aT && aT.detail));
ok(codes(rv([], [1,2,3,4].map(function(k){ return ann('A','Erreur',5,k); }))).indexOf('annulations') < 0, '4 suppressions : rien');
ok(codes(rv([], [1,2,3,4,5].map(function(k){ return ann('A','Erreur',5,k); }))).indexOf('annulations') >= 0, '5 suppressions : alerte');
ok(codes(rv([], [ann('A','Client parti',100)])).indexOf('annulations') >= 0, '100 € supprimés : alerte');
ok(codes(rv([], [ann('A','Test',100)])).indexOf('annulations') < 0, 'les tests ne comptent pas deux fois');
ok(rv([], [ann('A','Menu — sans motif clair',8)]).alertes.length === 0, 'tiret dans le nom : motif = dernier segment');

/* 7. Offerts, remises, prix */
function j(type, mt, det){ return { ts:t0, qui:'A', type:type, table:'T7', detail:det||'1× Plat — Geste', montant:mt }; }
ok(codes(rv([v('a',t0,'T1',1000)], [j('offert',30)])).indexOf('gros_geste') >= 0, 'offert de 30 € = alerte');
ok(codes(rv([v('a',t0,'T1',1000)], [j('offert',29.99)])).indexOf('gros_geste') < 0, 'offert de 29,99 € = rien');
ok(codes(rv([v('a',t0,'T1',1000)], [j('remise',45)])).indexOf('gros_geste') >= 0, 'remise de table 45 €');
ok(codes(rv([v('a',t0,'T1',1000)], [j('prix_ligne',35,'1× Plat 50,00 → 15,00 — ami')])).indexOf('gros_geste') >= 0, 'prix baissé de 35 €');
var rP = rv([v('a',t0,'T1',1000)], [j('prix_ligne',-6,'1× Plat 12,00 → 18,00 — Prix carte')]);
ok(rP.alertes.length === 1 && rP.alertes[0].code === 'prix_monte' && rP.alertes[0].niveau === 'info', 'prix monté = info');
ok(codes(rv([v('a',t0,'T1',100)], [j('offert',6)])).indexOf('part_gestes') >= 0, '6 % de gestes');
ok(codes(rv([v('a',t0,'T1',100)], [j('offert',5)])).indexOf('part_gestes') < 0, '5 % pile : rien');
ok(codes(rv([], [j('offert',6)])).indexOf('part_gestes') < 0, 'pas de CA : pas de pourcentage (pas de division par 0)');

/* 8. Tiroir, pourboire */
var cash = v('c', t0, 'T1', 20, null, { paiements:[{mode:'especes',montant:20}] });
ok(codes(rv([cash], [{ ts:t0+M, qui:'A', type:'tiroir' }])).indexOf('tiroir') < 0, 'tiroir pendant un encaissement espèces');
ok(codes(rv([cash], [{ ts:t0+10*M, qui:'A', type:'tiroir' }, { ts:t0+20*M, qui:'B', type:'tiroir' }])).indexOf('tiroir') >= 0, 'tiroir seul');
var partage = v('p', t0+10*M, 'T5', 60, null, { paiements:[{mode:'especes',montant:30,ts:t0},{mode:'carte',montant:30,ts:t0+10*M}] });
ok(codes(rv([partage], [{ ts:t0+30000, qui:'A', type:'tiroir' }])).indexOf('tiroir') < 0, 'paiement partagé : tiroir à l\'heure du paiement espèces, pas du ticket');
ok(codes(rv([partage], [{ ts:t0+10*M, qui:'A', type:'tiroir' }])).indexOf('tiroir') >= 0, 'paiement partagé : tiroir au moment du paiement carte = signalé');
ok(codes(rv([v('a',t0,'T1',100,null,{ paiements:[{mode:'carte',montant:100,pourboire:21}] })])).indexOf('pourboire') >= 0, 'pourboire 21 %');
ok(codes(rv([v('a',t0,'T1',100,null,{ paiements:[{mode:'carte',montant:100,pourboire:20}] })])).indexOf('pourboire') < 0, 'pourboire 20 % : rien');

/* 8b. Centimes de la caisse (cts() / eur(c) = c/100) */
var rc = A.analyse({ unite:'centimes', maintenant:NOW,
  ventes:[{ no:'c1', ts:t0, jour:'2026-12-01', table:'T1', total:4500, lignes:[{nom:'P',qte:1,pu:4500}], paiements:[{mode:'carte',montant:4500,pourboire:300}] }],
  journal:[{ ts:t0, qui:'A', type:'offert', table:'T1', detail:'1× Café — x', montant:280 }, { ts:t0, qui:'A', type:'annulation', table:'T1', detail:'1× P — Erreur', montant:280 }] });
ok(rc.resume.ca === 45 && rc.alertes.filter(function(a){ return a.code === 'gros_geste' || a.code === 'annulations'; }).length === 0, 'centimes : offert 2,80 € et suppression 2,80 € sans alerte ' + JSON.stringify(rc.resume));
ok(codes(rc).indexOf('part_gestes') >= 0 && /2,80 €/.test(rc.alertes.filter(function(a){ return a.code === 'part_gestes'; })[0].detail), 'centimes : 2,80 € sur 45 € = 6 %');
var rc2 = A.analyse({ unite:'centimes', maintenant:NOW, ventes:[], journal:[{ ts:t0, qui:'A', type:'offert', table:'T1', detail:'1× Plat — x', montant:3000 }] });
ok(rc2.alertes[0].code === 'gros_geste' && /30,00 €/.test(rc2.alertes[0].titre), 'centimes : offert 30,00 € = alerte');
var brutAvant = JSON.stringify({ v:[{ no:'c', total:100, paiements:[{montant:100}] }] }), ent = JSON.parse(brutAvant);
A.analyse({ unite:'centimes', ventes:ent.v, maintenant:NOW });
ok(JSON.stringify(ent) === brutAvant, 'conversion sans modifier les données d\'origine');
/* 8c. Z clôturé un autre jour que son ouverture (Z1 : ouvert le 15/11, clos le 17/11) */
ok(codes(A.analyse({ ventes:[vj('2026-11-15')], joursClos:['2026-11-17','2026-11-15'], maintenant:NOW })).indexOf('sans_z') < 0, 'Z clos le 17 pour une journée du 15 : pas d\'alerte');

/* 9. Robustesse */
var r0;
try{ r0 = A.analyse({ ventes:[null, 1, 'x', {}, { no:'z' }], journal:[null, 'x', { type:'annulation' }, { type:'offert', montant:'abc' }] }); ok(true, ''); }
catch(e){ ok(false, 'entrées abîmées : ' + e.message); }
ok(A.analyse().alertes.length === 0 && A.analyse({}).resume.tickets === 0, 'rien du tout');

/* 10. Textes dans les 4 langues, pour chaque type d'alerte */
var tous = A.analyse({ ventes:[v('a',t0,'T1',50), v('b',t0+M,'T1',50), vj('2026-11-20'),
    v('p',t0,'T9',10,null,{ paiements:[{mode:'carte',montant:10,pourboire:5}] }), cash],
  journal:[ann('A','Test',10), ann('A','Erreur',150), j('offert',40), j('prix_ligne',-3,'1× X 1 → 4 — y'),
    { ts:t0-60*M, qui:'A', type:'tiroir' }, { ts:t0, qui:'A', type:'ticket_annule', detail:'c', motif:'' }], maintenant:NOW });
var vus = {}; tous.alertes.forEach(function(a){ vus[a.code] = 1; });
['doublon','sans_z','motif_test','annulations','gros_geste','prix_monte','part_gestes','ticket_annule','tiroir','pourboire'].forEach(function(c){ ok(vus[c], 'type couvert : ' + c); });
A.LANGUES.forEach(function(lg){
  tous.alertes.forEach(function(a){
    var t = A.texte(a, lg);
    ok(t.titre && t.detail && !/undefined|NaN|null/.test(t.titre + t.detail), lg + ' ' + a.code + ' : ' + t.titre + ' / ' + t.detail);
  });
});
ok(A.texte(tous.alertes[0], 'de').titre === A.texte(tous.alertes[0], 'fr').titre, 'langue inconnue = français');
ok(tous.alertes[0].niveau === 'rouge' && tous.alertes[tous.alertes.length-1].niveau === 'info', 'tri rouge → orange → info');

/* 11. Exemple (copie anonymisée des défauts réels) */
var ex = exemple(NOW), rx = A.analyse({ ventes:ex.ventes, journal:ex.journal, ouvertA:ex.ouvertA, unite:ex.unite, maintenant:NOW });
['sans_z','doublon','motif_test','gros_geste','prix_monte'].forEach(function(c){ ok(codes(rx).indexOf(c) >= 0, 'exemple : ' + c); });
var brut = JSON.stringify(ex);
ok(!/Sarah|Bastien|Cl[ée]ment|Roberto|Bouchra|Ana[iï]s|Omi\b/.test(brut), 'exemple sans vrai prénom');
ok(!/b(œ|oe)uf|Huîtres|Melon|Tartare|Galicien|Sangria|Expresso/i.test(brut), 'exemple sans vrai plat (aucun prix inventé sur la carte)');
ok(rx.resume.ca === 361.6, 'exemple en centimes lu en euros : ' + rx.resume.ca);

/* 12. Volume : 2 000 tickets, 5 000 lignes de journal */
var gv = [], gj = [];
for(var i = 0; i < 2000; i++) gv.push(v('g'+i, t0 + i*37000, 'T'+(i%25), 10 + (i%50), [{nom:'P'+(i%7),qte:1}]));
for(var k = 0; k < 5000; k++) gj.push(ann('S'+(k%5), k%3 ? 'Erreur' : 'Test', 2, k));
var d0 = Date.now(), rg = A.analyse({ ventes:gv, journal:gj, maintenant:NOW }), ms = Date.now() - d0;
ok(ms < 500, '2 000 tickets en ' + ms + ' ms');
ok(rg.resume.tickets === 2000, 'volume compté');
console.log(n + ' vérifications, ' + ko + ' échec(s) — volume ' + ms + ' ms');
process.exit(ko ? 1 : 0);
