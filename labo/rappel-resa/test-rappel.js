/* node labo/rappel-resa/test-rappel.js */
var R = require('./rappel.js'), vm = require('vm'), fs = require('fs');
var n = 0, ko = 0;
function ok(c, m){ n++; if(!c){ ko++; console.log('ÉCHEC', m); } }
var ctx = { window: {} }; vm.runInNewContext(fs.readFileSync(__dirname + '/donnees-exemple.js', 'utf8'), ctx);
var EX = ctx.window.RESA_EXEMPLE;

// Jours cibles
ok(JSON.stringify(R.joursCibles('2026-11-27')) === '["2026-11-28"]', 'vendredi -> samedi');
ok(JSON.stringify(R.joursCibles('2026-12-01')) === '["2026-12-03"]', 'mardi -> jeudi (mercredi fermé)');
ok(R.joursCibles('2026-12-02').length === 0, 'mercredi -> rien');
ok(JSON.stringify(R.joursCibles('2026-12-31')) === '["2027-01-01"]', 'passage d\'année');
ok(JSON.stringify(R.joursCibles('2026-03-28')) === '["2026-03-29"]', 'changement d\'heure');
// Fuseau Madrid
ok(R.aujourdhui(new Date('2026-11-27T23:30:00Z')) === '2026-11-28', '00:30 à Madrid = lendemain');
ok(R.aujourdhui(new Date('2026-07-01T21:59:00Z')) === '2026-07-01', '23:59 Madrid été');
// Contacts
ok(R.lireContact('#ERROR!').type === 'aucun', '#ERROR!');
ok(R.lireContact('').type === 'aucun', 'vide');
ok(R.lireContact('brasseriephoenixrestaurant@gmail.com').type === 'aucun', 'notre adresse');
ok(R.lireContact('BrasseriePhoenixRestaurant@gmail.com').type === 'aucun', 'notre adresse majuscules');
ok(R.lireContact('34744622975').type === 'aucun', 'notre numéro');
ok(R.lireContact('+32 470 00 00 07').valeur === '32470000007', 'format +32 avec espaces');
ok(R.lireContact('0032470000007').valeur === '32470000007', 'format 0032');
ok(R.lireContact('612345678').type === 'incomplet' && R.lireContact('612345678').siEspagne === '34612345678', 'mobile espagnol possible : pas deviné, proposé');
ok(R.lireContact('+34 612345678').valeur === '34612345678', '+34 complet');
ok(R.lireContact('+32 (0)470 12 34 56').valeur === '32470123456', '(0) retiré (BE)');
ok(R.lireContact('+33 (0)6 12 34 56 78').valeur === '33612345678', '(0) retiré (FR)');
ok(R.normHeure('9:00') === '09:00' && R.normHeure('19h30') === '19:30' && R.normHeure('19:30:00') === '19:30' && R.normHeure('20h') === '20:00' && R.normHeure('25:00') === '', 'heures normalisées');
ok(R.normDate('28/11/2026') === '2026-11-28' && R.normDate('2026-30-07') === '' && R.normDate(new Date('2026-11-27T23:30:00Z')) === '2026-11-28', 'dates normalisées');
ok(R.normHeure(new Date('2026-11-28T19:30:00Z')) === '20:30', 'heure objet Date en heure de Madrid');
ok(!R.estConfirmee('À confirmer') && !R.estConfirmee('Sin confirmar') && R.estConfirmee('Confirmée') && R.estConfirmee('Confirmada') && R.estConfirmee(' confirmed '), 'statut exact');
ok(R.langue({ note: 'Quiet table, please' }) === 'en', 'note anglaise avec « table »');
ok(R.langue({ note: 'Chien toujours accepté?' }) === 'fr', 'accepté en fin de mot');
ok(R.normNom('Ж') !== R.normNom('李') && R.normNom('Ж') !== '', 'noms non latins distincts');
var dbl = R.preparer([['Date','Heure','Couverts','Nom','Contact','Statut'],['2026-11-28','9:00','2','Ana','34600000001','Confirmée'],['28/11/2026','09:00:00','2','ana','','Confirmée'],['2026-11-28','19:30','2','Ж','34600000002','Confirmée'],['2026-11-28','19:30','2','李','34600000003','Confirmée'],['2026-11-28','12:00','2','Bo','34600000004','À confirmer'],['nimporte','12:00','2','Zed','34600000005','Confirmée']]);
ok(dbl.reservations.length === 4, '9:00 = 09:00 fusionnés, Ж et 李 séparés (' + dbl.reservations.length + ')');
ok(dbl.reservations.filter(function(r){ return r.nom === 'Bo'; })[0].confirmee === false, '« À confirmer » = à valider');
ok(dbl.ignorees.some(function(x){ return x.nom === 'Zed' && /illisible/.test(x.motif); }), 'ligne illisible remontée avec le nom');
var tri = R.aRappeler([['Date','Heure','Nom','Contact','Statut'],['2026-11-28','12:00','A','34600000001','Confirmée'],['2026-11-28','9:00','B','34600000002','Confirmée']], '2026-11-27');
ok(tri.liste[0].heure === '09:00', 'tri 09:00 avant 12:00');
ok(R.lireContact('470000008').type === 'incomplet', 'belge sans indicatif = incomplet (pas deviné)');
ok(R.lireContact('0470000008').type === 'incomplet', '04xx = incomplet');
ok(R.lireContact('a@b.co').type === 'email', 'email');
ok(R.lireContact('a@b').type === 'aucun', 'email illisible');
ok(R.lireContact(32470000007).valeur === '32470000007', 'nombre (Sheets)');
var ill = R.aRappeler([{date:'2026-09-01',heure:'',nom:'Ancien',statut:'Confirmée'},{date:'2026-11-28',heure:'',nom:'Cible',statut:'Confirmée'},{date:'n/a',heure:'12:00',nom:'Sans date',statut:'Confirmée'},{date:'2026-11-28',heure:'12:00',nom:'Vrai',statut:'À valider',ligne:9}], '2026-11-27');
ok(ill.illisibles.length === 2 && !ill.illisibles.some(function(x){ return x.nom === 'Ancien'; }), 'ligne passée sans heure non signalée ; sans date ou du jour visé signalées');
ok(ill.liste[0].aValider === true && ill.liste[0].lignes[0] === 9, 'objets du QG : « À valider » reconnu, vrai numéro de ligne gardé');
ok(R.estAValider('À valider') && R.estAValider('Sin validar') && !R.estAValider('Validée') && !R.estAValider('Invalide'), 'statut « à valider » exact');
// Préparation sur la copie anonymisée
var p = R.preparer(EX);
var sam = p.reservations.filter(function(r){ return r.date === '2026-11-28'; });
ok(sam.length === 8, 'samedi : 8 réservations uniques (' + sam.length + ')');
var b = sam.filter(function(r){ return /durand/i.test(r.nom); });
ok(b.length === 1 && b[0].contact.type === 'wa' && b[0].lignes.length === 3, 'triplon fusionné, meilleur contact gardé');
var m = sam.filter(function(r){ return /dupont/i.test(r.nom); });
ok(m.length === 1 && m[0].contact.valeur === '32470000003' && m[0].confirmee, '« Dupont Paul » = « Paul Dupont », #ERROR! écarté');
var f = sam.filter(function(r){ return r.heure === '20:30'; });
ok(f.length === 1 && f[0].nom === 'Client F', 'ligne « Client » rattachée');
ok(p.ignorees.some(function(x){ return /annul/.test(x.motif); }), 'annulée ignorée');
ok(p.ignorees.some(function(x){ return /date/.test(x.motif); }), '2026-30-07 ignorée');
ok(sam.filter(function(r){ return r.nom === 'Client A'; })[0].langue === 'nl', 'note néerlandaise -> NL');
ok(sam.filter(function(r){ return r.nom === 'Client D'; })[0].langue === 'fr', 'note française -> FR');
ok(sam.filter(function(r){ return r.nom === 'Client F'; })[0].langue === 'es', '+34 -> ES');
ok(sam.filter(function(r){ return r.nom === 'Client A'; })[0].confirmee === false, 'à valider');
var j = p.reservations.filter(function(r){ return r.nom === 'Client J'; })[0];
ok(j && j.confirmee && j.contact.type === 'aucun' && j.langue === 'nl', 'Client J : 2 lignes, pas de contact, NL');
// Messages
var r = { date: '2026-11-28', heure: '20:30', nom: 'Ana', couverts: 3, contact: { type: 'wa', valeur: '34600000006' } };
var M = { fr: R.message(r,'fr','2026-11-27'), es: R.message(r,'es','2026-11-27'), en: R.message(r,'en','2026-11-27'), nl: R.message(r,'nl','2026-11-27') };
ok(/demain, samedi 28 novembre à 20:30 pour 3 personnes/.test(M.fr), 'FR ' + M.fr);
ok(/mañana, sábado 28 de noviembre a las 20:30 para 3 personas/.test(M.es), 'ES ' + M.es);
ok(/tomorrow, Saturday 28 November at 20:30 for 3 people/.test(M.en), 'EN ' + M.en);
ok(/morgen, zaterdag 28 november om 20:30 met 3 personen/.test(M.nl), 'NL ' + M.nl);
ok(/jeudi 3 décembre/.test(R.message({ date:'2026-12-03', heure:'19:30', nom:'', couverts:1, contact:{} }, 'fr', '2026-12-01')) && !/demain/.test(R.message({ date:'2026-12-03', heure:'19:30', nom:'', couverts:1, contact:{} }, 'fr', '2026-12-01')), 'mardi pour jeudi : pas « demain »');
ok(/1 personne\b/.test(R.message({ date:'2026-12-03', heure:'19:30', nom:'', couverts:1, contact:{} }, 'fr')), 'singulier');
ok(/^Bonjour, /.test(R.message({ date:'2026-12-03', heure:'19:30', nom:'Client', couverts:2, contact:{} }, 'fr')), 'nom générique non repris');
Object.keys(M).forEach(function(l){ ok(/Brasserie Phoenix/.test(M[l]) && /Desiderio Rodríguez 37/.test(M[l]) && !/3CM1|semi/i.test(M[l]), 'marque ' + l); });
// Liens
var L = R.lien(r, 'es', '2026-11-27');
ok(L.indexOf('https://wa.me/34600000006?text=') === 0, 'lien wa.me');
ok(decodeURIComponent(L.split('text=')[1]) === M.es, 'texte encodé = message');
var r2 = { date:'2026-11-28', heure:'12:00', nom:"O'Neil & Co #1 ?", couverts:2, contact:{ type:'wa', valeur:'447000000000' } };
ok(decodeURIComponent(R.lien(r2,'en','2026-11-27').split('text=')[1]).indexOf("O'Neil & Co #1 ?") > 0, 'caractères & # ? encodés');
var e = R.lien({ date:'2026-11-28', heure:'21:00', nom:'G', couverts:4, contact:{ type:'email', valeur:'g@example.com' } }, 'nl', '2026-11-27');
ok(/^mailto:g@example\.com\?subject=Uw%20reservering/.test(e), 'mailto NL');
ok(R.lien({ date:'2026-11-28', heure:'21:00', nom:'G', couverts:4, contact:{ type:'aucun' } }, 'fr') === '', 'pas de lien sans contact');
// aRappeler
var a = R.aRappeler(EX, '2026-11-27');
ok(a.liste.length === 8 && a.liste[0].heure === '12:00', 'liste triée par heure');
ok(R.aRappeler(EX, '2026-12-02').liste.length === 0, 'mercredi : rien');
ok(R.aRappeler(EX, '2026-12-01').liste.length === 1 && R.aRappeler(EX, '2026-12-01').liste[0].nom === 'Client K', 'mardi : jeudi');
ok(R.aRappeler([], '2026-11-27').liste.length === 0, 'onglet vide');
ok(R.aRappeler([["Date","Heure"]], '2026-11-27').liste.length === 0, 'en-tête seul');
ok(R.aRappeler([{ date:'2026-11-28', heure:'20:00', couverts:'2', nom:'Obj', contact:'34600000001', statut:'Confirmée' }], '2026-11-27').liste.length === 1, 'objets acceptés');
// Volume : 2000 lignes
var gros = [EX[0]]; for (var i = 0; i < 2000; i++) gros.push(['2026-11-28', (10 + i % 12) + ':00', '2', 'Nom ' + i, '3460000' + ('0000' + i).slice(-4), 'Email', 'Confirmée', '']);
var t0 = Date.now(); var g = R.aRappeler(gros, '2026-11-27'); var dt = Date.now() - t0;
ok(g.liste.length === 2000 && dt < 500, '2000 lignes en ' + dt + ' ms');
// Réponse à une demande du jour (chantier yht4rocd3v) — données inventées
(function(){
  function l(o){ return Object.assign({ date:'2026-12-18', heure:'19:00', couverts:'2', nom:'Client X', contact:'31600000001', statut:'À valider', note:'' }, o); }
  function A(L, auj, h){ return R.aRepondre(L, auj || '2026-12-18', h || '12:00'); }
  ok(A([l({})]).liste[0].etat === 'nouvelle' && A([l({})]).liste[0].types.join() === 'oui,autre', 'demande du jour');
  ok(A([l({ date:'2026-12-19' }), l({ date:'2026-12-20', nom:'Client Y' }), l({ date:'2026-12-17', nom:'Client Z' })]).liste.length === 1, 'demain oui, après-demain et hier non');
  ok(A([l({ date:'2026-12-20' })]).plusTard === 1, 'après-demain compté pour plus tard');
  var m = A([l({ date:'2026-12-23' }), l({ date:'2026-12-24', nom:'Client Y' })], '2026-12-22').liste;
  ok(m.length === 2 && m[0].etat === 'ferme' && m[0].types.join() === 'ferme' && m[1].etat === 'nouvelle', 'mardi : mercredi fermé + jeudi');
  ok(A([l({})], null, '19:00').liste[0].etat === 'tard' && A([l({})], null, '18:59').liste[0].etat === 'nouvelle', 'heure passée');
  ok(A([l({ date:'2026-12-19' })], null, '23:00').liste[0].etat === 'nouvelle', 'demain : jamais « heure passée »');
  ok(A([l({ heure:'' })]).liste[0].types.join() === 'heure', 'sans heure : on la demande, jamais « oui »');
  ok(A([l({}), l({ statut:'Confirmée' })]).liste.length === 0, 'doublon d\'une table confirmée');
  ok(A([l({ note:'sans gluten' }), l({ statut:'Confirmée' })]).liste[0].etat === 'demande', 'confirmée + nouvelle demande');
  ok(A([l({ note:'sans gluten' }), l({ statut:'Confirmée', note:'sans gluten' })]).liste.length === 0, 'même note : rien de neuf');
  var an = A([l({}), l({ statut:'Annulée' })]).liste[0];
  ok(an.etat === 'annulee' && !an.types.length, 'annulée ailleurs : pas de confirmation');
  ok(A([l({ statut:'Annulée' })]).liste.length === 0 && A([l({ statut:'Validée' })]).liste.length === 0, 'annulée seule, « Validée » : rien');
  ok(A([l({ statut:'À valider (groupe)' })]).liste.length === 1, '« À valider (groupe) »');
  ok(A([l({ nom:'Client', contact:'31600000001' }), l({ nom:'Client', contact:'31600000002', couverts:6 })]).liste.length === 2, 'deux « Client » jamais confondus');
  ok(A([l({ contact:'#ERROR!' }), l({})]).liste.length === 1 && A([l({ contact:'#ERROR!' }), l({})]).liste[0].contact.valeur === '31600000001', 'meilleur contact du doublon');
  ok(A([l({ contact:'a@x.com?cc=foo.bar' })]).liste[0].contact.type === 'aucun', 'adresse avec ?cc= refusée');
  ok(A([l({ date:'n/a' })]).sansDate === 1, 'sans date lisible');
  ok(A([l({})]).liste[0].cle !== A([l({ couverts:4 })]).liste[0].cle && /^2026-12-18\|/.test(A([l({})]).liste[0].cle), 'la clé change avec la demande');
  ok(A(null).liste.length === 0 && A([null, 3]).liste.length === 0, 'données vides');
  var d = A([l({ nom:'Ana', note:'' })]).liste[0];
  ok(/^Bonjour Ana, votre table est confirmée aujourd'hui, vendredi 18 décembre à 19:00 pour 2 personnes, à la Brasserie Phoenix/.test(R.messageReponse(d,'oui','fr','2026-12-18')), 'FR oui');
  ok(/^Hola Ana: su mesa está confirmada hoy, viernes 18 de diciembre a las 19:00 para 2 personas/.test(R.messageReponse(d,'oui','es','2026-12-18')), 'ES oui');
  ok(/^Hello Ana, your table is confirmed tomorrow, Friday 18 December at 19:00 for 2 people/.test(R.messageReponse(d,'oui','en','2026-12-17')), 'EN demain');
  ok(/^Hallo Ana, uw tafel is bevestigd vandaag, vrijdag 18 december om 19:00 voor 2 personen/.test(R.messageReponse(d,'oui','nl','2026-12-18')), 'NL oui');
  R.LANGS.forEach(function(g){ ['oui','autre','tard','ferme','heure'].forEach(function(t){ var x = R.messageReponse(d,t,g,'2026-12-18'); ok(/Brasserie Phoenix/.test(x) && !/undefined|null/.test(x) && (t === 'oui' || (x.match(/\d\d:\d\d/g) || []).length === 1), 'texte ' + g + ' ' + t); }); });
  ok(R.lienReponse(d,'oui','en','2026-12-18').indexOf('https://wa.me/31600000001?text=Hello%20Ana') === 0, 'lien WhatsApp');
  ok(R.heureMadrid(new Date('2026-12-18T17:05:00Z')) === '18:05', 'heure de Madrid');
})();
console.log((n - ko) + '/' + n + ' vérifications OK');
process.exit(ko ? 1 : 0);
