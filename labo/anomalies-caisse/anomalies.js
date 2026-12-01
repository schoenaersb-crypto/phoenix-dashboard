/* Labo — Contrôle des anomalies de caisse (prototype, 01/12/2026)
   Idée reprise des « agents configurables » de Toast IQ (Toast Fall Release,
   06/10/2026) : repérer seul les annulations, offerts, doubles encaissements
   inhabituels, sans que le gérant soit sur place. Ici : des règles fixes,
   lisibles, sans IA ni abonnement. Fonctions pures, aucun accès réseau,
   aucune écriture : on LIT la journée de la caisse et on dit quoi vérifier. */
(function(racine){
  'use strict';

  var SEUILS = {
    doublonMinutes: 10,      // deux encaissements identiques à moins de N minutes
    offertGros: 30,          // un offert / une remise / un prix baissé ≥ N €
    partOffertsMax: 0.05,    // offerts + remises > 5 % du chiffre du jour
    annulParPersonne: 5,     // plats supprimés après envoi par une même personne
    annulMontantPersonne: 100,
    pourboireMax: 0.20,      // pourboire > 20 % du ticket
    tiroirMinutes: 2,        // tiroir ouvert sans encaissement en espèces à ± N min
    joursSansZ: 2            // journée de caisse ouverte depuis N jours de service
  };

  /* ── dates : toujours l'heure de Madrid, coupure de journée à 5 h ── */
  var FMT = null;
  function partiesMadrid(ts){
    if(!FMT) FMT = new Intl.DateTimeFormat('fr-FR', { timeZone:'Europe/Madrid', year:'numeric', month:'2-digit',
      day:'2-digit', hour:'2-digit', minute:'2-digit', hourCycle:'h23' });
    var o = {}; FMT.formatToParts(new Date(ts)).forEach(function(p){ o[p.type] = p.value; });
    return { a:+o.year, m:+o.month, j:+o.day, h:+o.hour, mi:+o.minute };
  }
  function iso(a, m, j){ return a + '-' + ('0'+m).slice(-2) + '-' + ('0'+j).slice(-2); }
  function jourService(ts){
    if(!isFinite(ts) || ts === null || ts === '') return '';
    var p = partiesMadrid(+ts), d = new Date(Date.UTC(p.a, p.m-1, p.j));
    if(p.h < 5) d.setUTCDate(d.getUTCDate() - 1);
    return iso(d.getUTCFullYear(), d.getUTCMonth()+1, d.getUTCDate());
  }
  function hhmm(ts, sec){ if(!isFinite(ts) || ts === null || ts === '') return '--:--'; var p = partiesMadrid(+ts); return ('0'+p.h).slice(-2) + ':' + ('0'+p.mi).slice(-2) + (sec ? ':' + ('0'+new Date(ts).getUTCSeconds()).slice(-2) : ''); }
  function jjmm(j){ var x = String(j||'').split('-'); return x.length===3 ? x[2]+'/'+x[1] : String(j||''); }
  function joursEntre(j1, j2){            // j1, j2 en AAAA-MM-JJ
    var a = Date.UTC(+j1.slice(0,4), +j1.slice(5,7)-1, +j1.slice(8,10));
    var b = Date.UTC(+j2.slice(0,4), +j2.slice(5,7)-1, +j2.slice(8,10));
    return Math.round((b - a) / 86400000);
  }
  function jourValide(j){
    if(!/^\d{4}-\d{2}-\d{2}$/.test(String(j||''))) return false;
    var m = +j.slice(5,7), d = +j.slice(8,10);
    return m >= 1 && m <= 12 && d >= 1 && d <= 31;
  }
  function eur(n){ var s = (Math.round((+n||0)*100)/100).toFixed(2).replace('.', ','); return s + ' €'; }
  function num(x){ if(typeof x === 'number') return x; var n = parseFloat(String(x||'').replace(/\s/g,'').replace(',', '.')); return isNaN(n) ? 0 : n; }

  /* ── un motif « test » mal tapé reste un test (Test, Tezt, Trst, TEST, test 2) ── */
  function estMotifTest(m){
    var s = String(m||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').trim();
    if(!s) return false;
    var mot = s.split(/[\s\-—:,.]+/)[0];
    if(mot === 'test' || mot === 'tests' || mot === 'essai' || mot === 'prueba' || mot === 'proef') return true;
    if(mot.length === 4 && mot[0] === 't' && mot[3] === 't'){      // une faute sur une lettre du milieu
      var diff = (mot[1] !== 'e' ? 1 : 0) + (mot[2] !== 's' ? 1 : 0);
      return diff <= 1;
    }
    return false;
  }
  function motifDe(detail){ var i = String(detail||'').lastIndexOf(' — '); return i < 0 ? '' : String(detail).slice(i + 3).trim(); }

  /* ── signature d'un ticket : table + total + lignes triées ── */
  function signature(v){
    var l = (v.lignes||[]).map(function(x){
      return typeof x === 'string' ? x.trim() : ((x.qte||1) + 'x ' + (x.nom||'') + (x.offert ? ' (offert)' : ''));
    }).sort();
    return [v.table||'', Math.round(num(v.total)*100), l.join('|')].join('#');
  }
  function payeEspeces(v){
    return (v.paiements||[]).reduce(function(s, p){ return s + (p.mode === 'especes' ? num(p.montant) : 0); }, 0);
  }
  function pourboireDe(v){
    if(v.pourboire != null) return num(v.pourboire);
    return (v.paiements||[]).reduce(function(s, p){ return s + num(p.pourboire); }, 0);
  }

  /* ── lecture de l'onglet « Ventes caisse » (pour une copie du classeur) ──
     En-tête attendu : Jour, Horodatage (JJ/MM/AAAA HH:MM:SS, heure de Madrid),
     Ticket, Table, Couverts, Serveur, Encaisse par, Brut, Remise, Offerts,
     Total, Especes, Carte, Pourboire, …, Lignes (« 1x Plat | 2x Vin »). */
  function tsMadrid(a, m, j, h, mi, s){
    /* heure locale de Madrid → instant : on essaie +1 h puis +2 h (hiver / été) */
    for(var dec = 1; dec <= 2; dec++){
      var t = Date.UTC(a, m-1, j, h - dec, mi, s||0), p = partiesMadrid(t);
      if(p.h === h && p.mi === mi && p.j === j) return t;
    }
    return Date.UTC(a, m-1, j, h - 1, mi, s||0);
  }
  function depuisFeuille(lignes){
    var tete = (lignes[0]||[]).map(function(x){ return String(x||'').trim().toLowerCase(); });
    function col(nom){ return tete.indexOf(nom); }
    var c = { jour:col('jour'), h:col('horodatage'), no:col('ticket'), table:col('table'), cv:col('couverts'),
              serveur:col('serveur'), enc:col('encaisse par'), total:col('total'), off:col('offerts'),
              rem:col('remise'), esp:col('especes'), carte:col('carte'), pb:col('pourboire'), lignes:col('lignes') };
    var ventes = [], illisibles = [];
    lignes.slice(1).forEach(function(r, i){
      if(!r || !r.length || !String(r[c.no]||'').trim()) return;
      var m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?/.exec(String(r[c.h]||''));
      if(!m){ illisibles.push({ ligne:i+2, ticket:String(r[c.no]) }); return; }
      var ts = tsMadrid(+m[3], +m[2], +m[1], +m[4], +m[5], +(m[6]||0));
      var esp = num(r[c.esp]), carte = num(r[c.carte]);
      var pai = [];
      if(esp) pai.push({ mode:'especes', montant:esp });
      if(carte) pai.push({ mode:'carte', montant:carte });
      ventes.push({ no:String(r[c.no]).trim(), ts:ts, jour:String(r[c.jour]||'').trim(), table:String(r[c.table]||'').trim(),
        couverts:num(r[c.cv]), serveur:String(r[c.serveur]||''), encaisse:String(r[c.enc]||''),
        total:num(r[c.total]), offerts:num(r[c.off]), remise:num(r[c.rem]), pourboire:num(r[c.pb]), paiements:pai,
        lignes:String(r[c.lignes]||'').split('|').map(function(x){ return x.trim(); }).filter(Boolean) });
    });
    return { ventes:ventes, illisibles:illisibles };
  }

  /* ── les textes, en 4 langues ── */
  var TXT = {
    fr:{
      doublon:{ t:function(p){ return 'Ticket encaissé deux fois ?'; },
        d:function(p){ return 'Table '+p.table+' : '+eur(p.mt)+' encaissé à '+p.h1+' puis à '+p.h2+', mêmes plats. Si c\'est une erreur, annuler le 2e ticket ('+p.no+').'; } },
      sans_z:{ t:function(p){ return 'Pas de Z depuis le '+p.j; },
        d:function(p){ return p.n ? 'La journée de caisse ouverte le '+p.j+' n\'a jamais été clôturée : '+p.n+' tickets ('+eur(p.mt)+') jusqu\'au '+p.der+' sont mélangés sous la même date. Faire le Z ce soir.'
                                  : 'La caisse n\'a pas été clôturée depuis le '+p.j+'.'; } },
      motif_test:{ t:function(p){ return p.n+' plats supprimés avec le motif « Test »'; },
        d:function(p){ return eur(p.mt)+' effacés avec un motif « Test » ('+p.qui+'). Les essais se font hors service ; sinon demander le vrai motif.'; } },
      annulations:{ t:function(p){ return p.qui+' : '+p.n+' plats supprimés ('+eur(p.mt)+')'; },
        d:function(p){ return 'Plus que le seuil d\'une journée ('+p.sn+' plats ou '+eur(p.smt)+'). Voir les motifs.'; } },
      gros_geste:{ t:function(p){ return ({offert:'Offert',remise:'Remise',prix:'Prix baissé'})[p.k]+' de '+eur(p.mt)+' ('+p.table+')'; },
        d:function(p){ return p.h+' · '+p.qui+' : '+p.det+'. Au-dessus de '+eur(p.s)+' : à confirmer.'; } },
      prix_monte:{ t:function(p){ return 'Prix monté à la main : carte à corriger ?'; },
        d:function(p){ return p.h+' · '+p.qui+' : '+p.det+'. Si c\'est le vrai prix, le changer dans la carte de la caisse.'; } },
      part_gestes:{ t:function(p){ return 'Offerts et remises : '+p.pc+' % du chiffre'; },
        d:function(p){ return eur(p.mt)+' offerts ou remisés pour '+eur(p.ca)+' encaissés (seuil '+p.s+' %).'; } },
      ticket_annule:{ t:function(p){ return 'Ticket encaissé puis annulé'+(p.esp?' (espèces)':''); },
        d:function(p){ return p.no+(p.table?' · table '+p.table+' · '+eur(p.mt):'')+' · annulé à '+p.h+' par '+p.qui+' · motif : '+(p.motif||'aucun')+'.'; } },
      tiroir:{ t:function(p){ return 'Tiroir ouvert '+p.n+' fois sans vente en espèces'; },
        d:function(p){ return p.l+'. Rendre la monnaie ou faire un fond se note ; sinon demander.'; } },
      pourboire:{ t:function(p){ return 'Pourboire de '+p.pc+' % (table '+p.table+')'; },
        d:function(p){ return p.no+' : '+eur(p.pb)+' de pourboire pour '+eur(p.mt)+'. Vérifier qu\'il n\'y a pas eu d\'erreur au pavé.'; } }
    },
    es:{
      doublon:{ t:function(p){ return '¿Ticket cobrado dos veces?'; },
        d:function(p){ return 'Mesa '+p.table+': '+eur(p.mt)+' cobrado a las '+p.h1+' y otra vez a las '+p.h2+', mismos platos. Si es un error, anular el 2.º ticket ('+p.no+').'; } },
      sans_z:{ t:function(p){ return 'Sin Z desde el '+p.j; },
        d:function(p){ return p.n ? 'La jornada de caja abierta el '+p.j+' nunca se cerró: '+p.n+' tickets ('+eur(p.mt)+') hasta el '+p.der+' están mezclados con la misma fecha. Hacer el Z esta noche.'
                                  : 'La caja no se ha cerrado desde el '+p.j+'.'; } },
      motif_test:{ t:function(p){ return p.n+' platos borrados con el motivo «Test»'; },
        d:function(p){ return eur(p.mt)+' borrados con un motivo «Test» ('+p.qui+'). Las pruebas se hacen fuera de servicio; si no, pedir el motivo real.'; } },
      annulations:{ t:function(p){ return p.qui+': '+p.n+' platos borrados ('+eur(p.mt)+')'; },
        d:function(p){ return 'Por encima del umbral de un día ('+p.sn+' platos o '+eur(p.smt)+'). Ver los motivos.'; } },
      gros_geste:{ t:function(p){ return ({offert:'Invitación',remise:'Descuento',prix:'Precio bajado'})[p.k]+' de '+eur(p.mt)+' ('+p.table+')'; },
        d:function(p){ return p.h+' · '+p.qui+': '+p.det+'. Más de '+eur(p.s)+': a confirmar.'; } },
      prix_monte:{ t:function(p){ return 'Precio subido a mano: ¿corregir la carta?'; },
        d:function(p){ return p.h+' · '+p.qui+': '+p.det+'. Si es el precio real, cambiarlo en la carta de la caja.'; } },
      part_gestes:{ t:function(p){ return 'Invitaciones y descuentos: '+p.pc+' % de la venta'; },
        d:function(p){ return eur(p.mt)+' invitados o descontados para '+eur(p.ca)+' cobrados (umbral '+p.s+' %).'; } },
      ticket_annule:{ t:function(p){ return 'Ticket cobrado y luego anulado'+(p.esp?' (efectivo)':''); },
        d:function(p){ return p.no+(p.table?' · mesa '+p.table+' · '+eur(p.mt):'')+' · anulado a las '+p.h+' por '+p.qui+' · motivo: '+(p.motif||'ninguno')+'.'; } },
      tiroir:{ t:function(p){ return 'Cajón abierto '+p.n+' veces sin venta en efectivo'; },
        d:function(p){ return p.l+'. Dar cambio o poner fondo se anota; si no, preguntar.'; } },
      pourboire:{ t:function(p){ return 'Propina del '+p.pc+' % (mesa '+p.table+')'; },
        d:function(p){ return p.no+': '+eur(p.pb)+' de propina para '+eur(p.mt)+'. Comprobar que no hubo error en el teclado.'; } }
    },
    en:{
      doublon:{ t:function(p){ return 'Bill charged twice?'; },
        d:function(p){ return 'Table '+p.table+': '+eur(p.mt)+' charged at '+p.h1+' and again at '+p.h2+', same dishes. If it is a mistake, cancel the 2nd ticket ('+p.no+').'; } },
      sans_z:{ t:function(p){ return 'No Z since '+p.j; },
        d:function(p){ return p.n ? 'The till day opened on '+p.j+' was never closed: '+p.n+' tickets ('+eur(p.mt)+') up to '+p.der+' are mixed under the same date. Do the Z tonight.'
                                  : 'The till has not been closed since '+p.j+'.'; } },
      motif_test:{ t:function(p){ return p.n+' dishes deleted with the reason “Test”'; },
        d:function(p){ return eur(p.mt)+' deleted with a “Test” reason ('+p.qui+'). Tests are done outside service; otherwise ask for the real reason.'; } },
      annulations:{ t:function(p){ return p.qui+': '+p.n+' dishes deleted ('+eur(p.mt)+')'; },
        d:function(p){ return 'Above the daily threshold ('+p.sn+' dishes or '+eur(p.smt)+'). Check the reasons.'; } },
      gros_geste:{ t:function(p){ return ({offert:'Free item',remise:'Discount',prix:'Price lowered'})[p.k]+' of '+eur(p.mt)+' ('+p.table+')'; },
        d:function(p){ return p.h+' · '+p.qui+': '+p.det+'. Above '+eur(p.s)+': to be confirmed.'; } },
      prix_monte:{ t:function(p){ return 'Price raised by hand: fix the menu?'; },
        d:function(p){ return p.h+' · '+p.qui+': '+p.det+'. If it is the real price, change it in the till menu.'; } },
      part_gestes:{ t:function(p){ return 'Free items and discounts: '+p.pc+' % of sales'; },
        d:function(p){ return eur(p.mt)+' given free or discounted for '+eur(p.ca)+' taken (threshold '+p.s+' %).'; } },
      ticket_annule:{ t:function(p){ return 'Ticket paid then cancelled'+(p.esp?' (cash)':''); },
        d:function(p){ return p.no+(p.table?' · table '+p.table+' · '+eur(p.mt):'')+' · cancelled at '+p.h+' by '+p.qui+' · reason: '+(p.motif||'none')+'.'; } },
      tiroir:{ t:function(p){ return 'Drawer opened '+p.n+' times with no cash sale'; },
        d:function(p){ return p.l+'. Giving change or a float is noted; otherwise ask.'; } },
      pourboire:{ t:function(p){ return p.pc+' % tip (table '+p.table+')'; },
        d:function(p){ return p.no+': '+eur(p.pb)+' tip on '+eur(p.mt)+'. Check there was no keypad mistake.'; } }
    },
    nl:{
      doublon:{ t:function(p){ return 'Ticket twee keer afgerekend?'; },
        d:function(p){ return 'Tafel '+p.table+': '+eur(p.mt)+' afgerekend om '+p.h1+' en opnieuw om '+p.h2+', zelfde gerechten. Als het een fout is, het 2e ticket annuleren ('+p.no+').'; } },
      sans_z:{ t:function(p){ return 'Geen Z sinds '+p.j; },
        d:function(p){ return p.n ? 'De kassadag geopend op '+p.j+' is nooit afgesloten: '+p.n+' tickets ('+eur(p.mt)+') tot '+p.der+' staan onder dezelfde datum. Vanavond de Z maken.'
                                  : 'De kassa is niet afgesloten sinds '+p.j+'.'; } },
      motif_test:{ t:function(p){ return p.n+' gerechten gewist met reden „Test”'; },
        d:function(p){ return eur(p.mt)+' gewist met reden „Test” ('+p.qui+'). Testen gebeurt buiten de dienst; anders de echte reden vragen.'; } },
      annulations:{ t:function(p){ return p.qui+': '+p.n+' gerechten gewist ('+eur(p.mt)+')'; },
        d:function(p){ return 'Boven de daggrens ('+p.sn+' gerechten of '+eur(p.smt)+'). Bekijk de redenen.'; } },
      gros_geste:{ t:function(p){ return ({offert:'Gratis',remise:'Korting',prix:'Prijs verlaagd'})[p.k]+' van '+eur(p.mt)+' ('+p.table+')'; },
        d:function(p){ return p.h+' · '+p.qui+': '+p.det+'. Meer dan '+eur(p.s)+': te bevestigen.'; } },
      prix_monte:{ t:function(p){ return 'Prijs met de hand verhoogd: kaart aanpassen?'; },
        d:function(p){ return p.h+' · '+p.qui+': '+p.det+'. Als het de echte prijs is, aanpassen in de kassakaart.'; } },
      part_gestes:{ t:function(p){ return 'Gratis en kortingen: '+p.pc+' % van de omzet'; },
        d:function(p){ return eur(p.mt)+' gratis of met korting voor '+eur(p.ca)+' afgerekend (grens '+p.s+' %).'; } },
      ticket_annule:{ t:function(p){ return 'Ticket betaald en daarna geannuleerd'+(p.esp?' (contant)':''); },
        d:function(p){ return p.no+(p.table?' · tafel '+p.table+' · '+eur(p.mt):'')+' · geannuleerd om '+p.h+' door '+p.qui+' · reden: '+(p.motif||'geen')+'.'; } },
      tiroir:{ t:function(p){ return 'Lade '+p.n+' keer geopend zonder contante verkoop'; },
        d:function(p){ return p.l+'. Wisselgeld of een kasfonds wordt genoteerd; anders vragen.'; } },
      pourboire:{ t:function(p){ return 'Fooi van '+p.pc+' % (tafel '+p.table+')'; },
        d:function(p){ return p.no+': '+eur(p.pb)+' fooi op '+eur(p.mt)+'. Controleer of er geen tikfout was.'; } }
    }
  };
  function texte(a, lg){
    var L = TXT[lg] || TXT.fr, x = L[a.code] || TXT.fr[a.code];
    return { titre:x.t(a.p), detail:x.d(a.p) };
  }

  /* ── l'analyse ── */
  /* La caisse (caisse.html) compte TOUT en centimes (cts(), eur(c) = c/100) ;
     l'onglet Ventes caisse est en euros. On ramène tout en euros avant d'analyser. */
  function enEuros(entree){
    if(entree.unite !== 'centimes') return entree;
    function d(x){ return x == null || x === '' ? x : num(x) / 100; }
    function copie(o, champs){ if(!o || typeof o !== 'object') return o; var c = {}; for(var k in o) c[k] = o[k];
      champs.forEach(function(f){ if(f in c) c[f] = d(c[f]); }); return c; }
    var r = {}; for(var k in entree) r[k] = entree[k];
    r.ventes = (entree.ventes||[]).map(function(v){
      var c = copie(v, ['total','brut','offerts','remise','pourboire']);
      if(c && c.paiements) c.paiements = c.paiements.map(function(p){ return copie(p, ['montant','recu','rendu','pourboire']); });
      if(c && c.lignes) c.lignes = c.lignes.map(function(l){ return typeof l === 'object' ? copie(l, ['pu']) : l; });
      return c; });
    r.journal = (entree.journal||[]).map(function(j){ return copie(j, ['montant']); });
    r.unite = 'euros';
    return r;
  }

  function analyse(entree){
    entree = enEuros(entree || {});
    var S = {}; for(var k in SEUILS) S[k] = SEUILS[k];
    if(entree.seuils) for(var k2 in entree.seuils) S[k2] = entree.seuils[k2];
    var maintenant = entree.maintenant || Date.now();
    var journal = (entree.journal||[]).filter(function(j){ return j && typeof j === 'object'; });
    var annules = {};
    journal.forEach(function(j){ if(j.type === 'ticket_annule') annules[j.detail] = j; });
    var toutes = (entree.ventes||[]).filter(function(v){ return v && typeof v === 'object' && v.no; });
    var ventes = toutes.filter(function(v){ return !annules[v.no]; });
    var alertes = [];
    function ajoute(niveau, code, p, preuves, montant){
      var a = { niveau:niveau, code:code, p:p, preuves:preuves||[], montant:montant||0 };
      var tx = texte(a, 'fr'); a.titre = tx.titre; a.detail = tx.detail;
      alertes.push(a);
    }
    var ca = ventes.reduce(function(s, v){ return s + num(v.total); }, 0);

    /* 1. Double encaissement : même table, même total, mêmes lignes, à quelques minutes */
    var tri = ventes.slice().sort(function(a, b){ return (+a.ts||0) - (+b.ts||0); }), vus = {};
    tri.forEach(function(v, i){
      if(!num(v.total) || !isFinite(v.ts)) return;
      var sig = signature(v);
      for(var k = i - 1; k >= 0; k--){
        var u = tri[k];
        if(v.ts - u.ts > S.doublonMinutes * 60000) break;
        if(!vus[u.no] && signature(u) === sig){
          vus[v.no] = 1;
          var memeMin = hhmm(u.ts) === hhmm(v.ts);
          ajoute('rouge', 'doublon', { table:v.table, mt:num(v.total), h1:hhmm(u.ts, memeMin), h2:hhmm(v.ts, memeMin), no:v.no }, [u.no, v.no], num(v.total));
          break;
        }
      }
    });

    /* 2. Journée de caisse jamais clôturée (pas de Z) */
    var jours = {};
    ventes.forEach(function(v){ var j = jourValide(v.jour) ? v.jour : null; if(j){ jours[j] = jours[j] || { n:0, mt:0, dernier:0 }; jours[j].n++; jours[j].mt += num(v.total); jours[j].dernier = Math.max(jours[j].dernier, isFinite(v.ts) ? +v.ts : 0); } });
    var auj = jourService(maintenant);
    var clos = {}; (entree.joursClos||[]).forEach(function(j){ clos[j] = 1; });
    Object.keys(jours).sort().forEach(function(j){
      if(!clos[j] && joursEntre(j, auj) >= S.joursSansZ)
        ajoute('rouge', 'sans_z', { j:jjmm(j), n:jours[j].n, mt:jours[j].mt, der:jjmm(jours[j].dernier ? jourService(jours[j].dernier) : j) }, [j], jours[j].mt);
    });
    if(entree.ouvertA && !Object.keys(jours).length){
      var j0 = jourService(entree.ouvertA);
      if(joursEntre(j0, auj) >= S.joursSansZ) ajoute('orange', 'sans_z', { j:jjmm(j0), n:0 }, [j0], 0);
    }

    /* 3. Plats supprimés avec un motif « test » : ce sont de vraies commandes effacées */
    var tests = journal.filter(function(j){ return j.type === 'annulation' && estMotifTest(motifDe(j.detail)); });
    if(tests.length){
      var mtT = tests.reduce(function(s, j){ return s + num(j.montant); }, 0);
      var qui = {}; tests.forEach(function(j){ qui[j.qui||'?'] = (qui[j.qui||'?']||0) + 1; });
      ajoute('orange', 'motif_test', { n:tests.length, mt:mtT, qui:Object.keys(qui).map(function(q){ return q + ' : ' + qui[q]; }).join(', ') },
        tests.map(function(j){ return hhmm(j.ts) + ' ' + (j.table||'') + ' ' + j.detail; }), mtT);
    }

    /* 4. Beaucoup de suppressions par une même personne (hors tests) */
    var parQui = {};
    journal.forEach(function(j){
      if(j.type !== 'annulation' || estMotifTest(motifDe(j.detail))) return;
      var q = j.qui || '?'; parQui[q] = parQui[q] || { n:0, mt:0, l:[] };
      parQui[q].n++; parQui[q].mt += num(j.montant); parQui[q].l.push(hhmm(j.ts) + ' ' + (j.table||'') + ' ' + j.detail);
    });
    Object.keys(parQui).forEach(function(q){
      var x = parQui[q];
      if(x.n >= S.annulParPersonne || x.mt >= S.annulMontantPersonne)
        ajoute('orange', 'annulations', { qui:q, n:x.n, mt:x.mt, sn:S.annulParPersonne, smt:S.annulMontantPersonne }, x.l, x.mt);
    });

    /* 5. Gros offert, grosse remise, prix baissé — et prix monté (carte fausse ?) */
    var gestes = 0;
    journal.forEach(function(j){
      var mt = num(j.montant);
      var estGeste = j.type === 'offert' || j.type === 'remise' || j.type === 'remise_ligne' || (j.type === 'prix_ligne' && mt > 0);
      if(estGeste) gestes += mt;
      if(estGeste && mt >= S.offertGros)
        ajoute('orange', 'gros_geste', { k:j.type === 'offert' ? 'offert' : (j.type === 'prix_ligne' ? 'prix' : 'remise'), mt:mt, table:j.table||'',
          h:hhmm(j.ts), qui:j.qui||'?', det:j.detail||'', s:S.offertGros }, [j.detail||''], mt);
      if(j.type === 'prix_ligne' && mt < 0)
        ajoute('info', 'prix_monte', { h:hhmm(j.ts), qui:j.qui||'?', det:j.detail||'' }, [j.detail||''], -mt);
    });
    if(ca > 0 && gestes / ca > S.partOffertsMax)
      ajoute('orange', 'part_gestes', { pc:Math.round(gestes / ca * 100), mt:gestes, ca:ca, s:Math.round(S.partOffertsMax*100) }, [], gestes);

    /* 6. Ticket annulé après encaissement (surtout en espèces) */
    Object.keys(annules).forEach(function(no){
      var a = annules[no], v = toutes.filter(function(x){ return x.no === no; })[0];
      var esp = v ? payeEspeces(v) : 0;
      ajoute(esp > 0 ? 'rouge' : 'orange', 'ticket_annule', { esp:esp > 0, no:no, table:v ? v.table : '', mt:v ? num(v.total) : 0,
        h:hhmm(a.ts), qui:a.qui||'?', motif:a.motif||'' }, [no], v ? num(v.total) : 0);
    });

    /* 7. Tiroir ouvert sans encaissement en espèces autour */
    var tSeuls = journal.filter(function(j){ return j.type === 'tiroir'; }).filter(function(j){
      /* l'heure de CHAQUE paiement en espèces (paiements[].ts) : une table qui paie en plusieurs fois
         n'a son heure de ticket qu'au dernier paiement ; à défaut, l'heure du ticket */
      return !ventes.some(function(v){
        return (v.paiements||[]).some(function(p){
          var t = isFinite(p && p.ts) && p.ts ? +p.ts : +v.ts;
          return p && p.mode === 'especes' && num(p.montant) > 0 && Math.abs(t - j.ts) <= S.tiroirMinutes * 60000; }); });
    });
    if(tSeuls.length)
      ajoute('orange', 'tiroir', { n:tSeuls.length, l:tSeuls.map(function(j){ return hhmm(j.ts) + ' (' + (j.qui||'?') + ')'; }).join(', ') }, [], 0);

    /* 8. Pourboire très élevé (erreur de frappe au pavé ?) */
    ventes.forEach(function(v){
      var pb = pourboireDe(v), t = num(v.total);
      if(t > 0 && pb / t > S.pourboireMax)
        ajoute('info', 'pourboire', { pc:Math.round(pb / t * 100), table:v.table, no:v.no, pb:pb, mt:t }, [v.no], pb);
    });

    var ordre = { rouge:0, orange:1, info:2 };
    alertes.sort(function(a, b){ return ordre[a.niveau] - ordre[b.niveau] || b.montant - a.montant; });
    return {
      alertes: alertes,
      resume: { rouge: alertes.filter(function(a){ return a.niveau === 'rouge'; }).length,
                orange: alertes.filter(function(a){ return a.niveau === 'orange'; }).length,
                info: alertes.filter(function(a){ return a.niveau === 'info'; }).length,
                tickets: ventes.length, ca: Math.round(ca*100)/100 }
    };
  }

  var API = { analyse:analyse, depuisFeuille:depuisFeuille, estMotifTest:estMotifTest, jourService:jourService,
              signature:signature, SEUILS:SEUILS, eur:eur, texte:texte, LANGUES:['fr','es','en','nl'] };
  if(typeof module !== 'undefined' && module.exports) module.exports = API;
  else racine.PHXAnomalies = API;
})(typeof window !== 'undefined' ? window : this);
