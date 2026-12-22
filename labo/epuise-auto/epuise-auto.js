/* Labo 22/12/2026 — Les « épuisés » reviennent en vente au jour de service suivant.
   Idée de départ : Square, notes de version du 24/09/2026 (heure de retour
   automatique d'un article épuisé).

   Constat dans notre caisse : « Épuisé ce soir » et « Il en reste N » (Dispo du
   jour, Mode gérant) ne s'effacent qu'à la clôture Z (etatNeuf). Or une journée de
   caisse reste souvent ouverte plusieurs jours : dans l'onglet « Ventes caisse »,
   la journée ouverte le 17/11 n'a été clôturée que le 06/12 (ventes sur 15 jours
   différents). Un plat épuisé un soir restait donc refusé les jours suivants,
   jusqu'à ce que quelqu'un pense à le remettre « Dispo ».

   Ce script :
   - note sur l'appareil le jour de service (coupure 5 h, jourService() de la
     caisse) où il voit chaque épuisé / compteur pour la première fois
     (localStorage phx_epuise_vu) ;
   - au jour de service suivant, le remet en vente avec le MÊME geste que le
     bouton « Dispo » (delete S.rupture[clé], ligne « dispo » au journal signée
     « Caisse (auto) », sauve()), donc partagé par le relais avec l'autre tablette,
     et seulement après avoir relu le relais (deux tablettes) ;
   - n'efface jamais un épuisé vu pour la première fois aujourd'hui (une tablette
     éteinte la veille qui retrouve un vieil épuisé le garde un jour de plus : sens sûr) ;
   - ne redessine rien pendant une saisie (feuille ouverte) ; affiche un message court.
   Pour un produit arrêté pour plusieurs jours : « Masqué de la caisse » (Mode gérant).

   Branchement (prototype) : se charge APRÈS caisse.html ; sans ce script la
   caisse est inchangée. Chargé deux fois : une seule horloge. Enveloppe sauve()
   (la caisse appelle sauve() par son nom global) pour dater l'épuisé dès le geste. */
(function(g){
  'use strict';
  if(g.PHX_EPUISE_AUTO) return;
  var CLE = 'phx_epuise_vu';
  var MSG = { fr:function(n){ return 'Nouveau jour : ' + n + (n>1 ? ' produits épuisés remis en vente' : ' produit épuisé remis en vente'); },
              es:function(n){ return 'Nuevo día: ' + n + (n>1 ? ' productos agotados vuelven a la venta' : ' producto agotado vuelve a la venta'); },
              en:function(n){ return 'New day: ' + n + (n>1 ? ' sold-out items back on sale' : ' sold-out item back on sale'); },
              nl:function(n){ return 'Nieuwe dag: ' + n + (n>1 ? ' uitverkochte producten weer te koop' : ' uitverkocht product weer te koop'); },
              pt:function(n){ return 'Novo dia: ' + n + (n>1 ? ' produtos esgotados voltam à venda' : ' produto esgotado volta à venda'); },
              ar:function(n){ return 'يوم جديد: ' + n + ' منتج نفد عاد للبيع'; } };

  /* Calcul pur (testé seul) : rupture = S.rupture, vu = {clé: 'AAAA-MM-JJ'}, jour = jour de service.
     Rend { vu: nouvelle mémoire, remettre: [clés à remettre en vente] }. */
  function calcule(rupture, vu, jour){
    var nv = {}, rem = [];
    rupture = rupture || {}; vu = vu || {};
    if(!/^\d{4}-\d{2}-\d{2}$/.test(String(jour||''))) return { vu: vu, remettre: [] };
    Object.keys(rupture).forEach(function(k){
      if(!rupture[k]) return;
      var j = vu[k];
      if(typeof j !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(j) || j > jour) j = jour;   /* mémoire illisible ou datée du futur : on repart d'aujourd'hui */
      if(j < jour) rem.push(k); else nv[k] = j;
    });
    return { vu: nv, remettre: rem };
  }
  function lis(){ try{ var o = JSON.parse(localStorage.getItem(CLE) || '{}'); return (o && typeof o === 'object' && !Array.isArray(o)) ? o : {}; }catch(e){ return {}; } }
  function ecris(o){ try{ localStorage.setItem(CLE, JSON.stringify(o)); }catch(e){} }
  function langue(){ try{ return (typeof LG === 'string' && MSG[LG]) ? LG : 'fr'; }catch(e){ return 'fr'; } }
  function feuilleOuverte(){ var s = document.getElementById('sheet'); return !!(s && s.classList.contains('on')); }

  /* Deux tablettes (relais, http) : on ne lève JAMAIS un épuisé avant d'avoir relu le relais
     depuis l'ouverture ou le retour sur l'appli. Sinon une tablette rallumée, avec sa vieille
     copie, renverrait sa liste d'épuisés et effacerait ceux marqués entre-temps sur l'autre
     (trouvé par le juge du Labo, reproduit avec le vrai relais). Seule : pas d'attente. */
  var pret = false;
  function seule(){ try{ return !SYNC_OK; }catch(e){ return true; } }
  function relaisLu(){ return seule() || pret; }

  function tour(){
    if(typeof S === 'undefined' || !S || typeof jourService !== 'function') return 0;
    if(!S.rupture || typeof S.rupture !== 'object') return 0;
    var r = calcule(S.rupture, lis(), jourService());
    if(r.remettre.length && !relaisLu()){
      /* pas encore relu : on garde tout, y compris la date de ce qu'on retirerait */
      r.remettre.forEach(function(k){ r.vu[k] = lis()[k]; }); ecris(r.vu); return 0;
    }
    ecris(r.vu);
    if(!r.remettre.length) return 0;
    r.remettre.forEach(function(k){
      delete S.rupture[k];
      try{ S.journal.push({ ts:Date.now(), qui:'Caisse (auto)', type:'dispo', table:'',
                           detail:(typeof nomCle === 'function' ? nomCle(k) : k) + ' : dispo (nouveau jour)', montant:0 }); }catch(e){}
    });
    try{ sauve(); }catch(e){}
    try{ if(typeof PHXtoast === 'function') PHXtoast(MSG[langue()](r.remettre.length)); }catch(e){}
    try{ if(!feuilleOuverte() && typeof VUE !== 'undefined'){
      if(VUE === 'carte' && typeof renderCarte === 'function') renderCarte();
      else if(VUE === 'add' && typeof renderAdd === 'function' && TREF && S.tables[TREF]) renderAdd();
    } }catch(e){}
    return r.remettre.length;
  }

  g.PHX_EPUISE_AUTO = { calcule: calcule, tour: tour, cle: CLE, relaisLu: relaisLu };
  if(typeof document !== 'undefined'){
    /* Un épuisé est daté dès le geste (sauve), pas au tour suivant : marqué à 4 h 59
       ou juste avant d'éteindre la tablette, il garde bien son jour. */
    if(typeof sauve === 'function'){
      var sauveAvant = sauve, prevu = false;
      sauve = function(){ var r = sauveAvant.apply(this, arguments);
        if(!prevu){ prevu = true; setTimeout(function(){ prevu = false; tour(); }, 0); } return r; };
    }
    /* « relu » = l'état du relais vient d'être appliqué, ou sa version est celle qu'on a déjà
       sans geste en attente ni Z fait ailleurs. */
    if(typeof syncApplique === 'function'){
      var appliqueAvant = syncApplique;
      syncApplique = function(E){ var r = appliqueAvant.apply(this, arguments);
        /* la caisse n'adopte pas l'état d'un relais resté sur une autre journée (ventes des deux côtés) :
           dans ce cas, rien n'est « relu » */
        try{ if(E && (!E.jour || E.jour === S.jour)) pret = true; }catch(e){}
        setTimeout(tour, 0); return r; };   /* un épuisé reçu de l'autre tablette est daté dès sa réception */
    }
    if(typeof syncFetch === 'function'){
      var fetchAvant = syncFetch;
      syncFetch = function(chemin){ var pr = fetchAvant.apply(this, arguments);
        if(chemin === '/sync/version' && pr && pr.then) pr.then(function(j){
          try{ if(j && typeof j.v === 'number' && j.v === SYNCV && !syncAttente() && !genAutre(j.gen)) pret = true; }catch(e){} }, function(){});
        return pr; };
    }
    tour();
    setInterval(tour, 30000);
    document.addEventListener('visibilitychange', function(){ if(document.hidden) pret = false; else tour(); });
  }
})(typeof window !== 'undefined' ? window : globalThis);
