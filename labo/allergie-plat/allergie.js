/* Labo 29/12/2026 — Allergie sur un plat précis.
   Idée de départ : Lightspeed Restaurant K-Series, notes de version de
   novembre 2026 (« What's New November 2026 ») : l'allergie s'attache à une
   ligne de commande et non plus à toute la table.

   Ce que fait la caisse aujourd'hui : une allergie se déclare UNE fois, à
   l'ouverture de la table (champ « Allergie déclarée »), et s'imprime en tête
   de chaque bon de la table, sans dire quelle assiette est concernée. Une
   allergie apprise en prenant la commande ne peut plus être ajoutée à la
   table : il ne reste que la « précision » libre, imprimée comme une option.

   Ce fichier ajoute, dans la fenêtre d'un plat (avant de l'ajouter) et dans
   « Modifier » d'une ligne déjà saisie, les 14 allergènes réglementaires
   (Règlement UE 1169/2011, annexe II) en un appui chacun. Le plat porte alors
   « ALLERGIE : … » en tête de ses retraits : en rouge en salle et sur l'écran
   cuisine, en majuscules avec « ! » sur le bon imprimé. Toujours en français
   sur le bon (la cuisine), dans la langue de la caisse sur les boutons.
   Plat déjà parti en cuisine : rien ne part tout seul, un bouton
   « Prévenir la cuisine » imprime un bon ALLERGIE pour cette assiette, et
   la ligne de la table reste marquée « cuisine pas prévenue » tant qu'il
   n'a pas été appuyé. L'allergie de la table (à l'ouverture) ne change pas.
   Donnée de santé : jamais sur l'addition, le ticket client ni la vente
   envoyée au classeur (seulement salle, écran cuisine, bons cuisine).

   Branchement (prototype) : ce script se charge APRÈS caisse.html et
   enveloppe optionsTexte() (seulement pendant optionsBon, renderTable et
   feuilleLigne), dessinerFeuille(), validerProduit(), feuilleLigne(),
   renderTable() et emettreTickets(). Sans ce script la caisse est inchangée. */
(function(g){
  'use strict';
  if(g.__phxAlgPlat) return; g.__phxAlgPlat = 1;

  var CODES = ['gluten','crustaces','oeufs','poisson','arachides','soja','lait','fruits_coque',
               'celeri','moutarde','sesame','sulfites','lupin','mollusques'];
  /* Le bon de cuisine est toujours en français. */
  var BON = { gluten:'gluten', crustaces:'crustacés', oeufs:'œufs', poisson:'poisson', arachides:'arachides',
              soja:'soja', lait:'lait', fruits_coque:'fruits à coque', celeri:'céleri', moutarde:'moutarde',
              sesame:'sésame', sulfites:'sulfites', lupin:'lupin', mollusques:'mollusques' };
  var LAB = {
    fr: BON,
    es: { gluten:'gluten', crustaces:'crustáceos', oeufs:'huevo', poisson:'pescado', arachides:'cacahuete', soja:'soja',
          lait:'leche', fruits_coque:'frutos de cáscara', celeri:'apio', moutarde:'mostaza', sesame:'sésamo',
          sulfites:'sulfitos', lupin:'altramuces', mollusques:'moluscos' },
    pt: { gluten:'glúten', crustaces:'crustáceos', oeufs:'ovos', poisson:'peixe', arachides:'amendoim', soja:'soja',
          lait:'leite', fruits_coque:'frutos de casca rija', celeri:'aipo', moutarde:'mostarda', sesame:'sésamo',
          sulfites:'sulfitos', lupin:'tremoço', mollusques:'moluscos' },
    ar: { gluten:'الغلوتين', crustaces:'القشريات', oeufs:'البيض', poisson:'السمك', arachides:'الفول السوداني', soja:'الصويا',
          lait:'الحليب', fruits_coque:'المكسرات', celeri:'الكرفس', moutarde:'الخردل', sesame:'السمسم',
          sulfites:'الكبريتيت', lupin:'الترمس', mollusques:'الرخويات' },
    en: { gluten:'gluten', crustaces:'crustaceans', oeufs:'eggs', poisson:'fish', arachides:'peanuts', soja:'soy',
          lait:'milk', fruits_coque:'tree nuts', celeri:'celery', moutarde:'mustard', sesame:'sesame',
          sulfites:'sulphites', lupin:'lupin', mollusques:'molluscs' },
    nl: { gluten:'gluten', crustaces:'schaaldieren', oeufs:'eieren', poisson:'vis', arachides:'pinda', soja:'soja',
          lait:'melk', fruits_coque:'noten', celeri:'selderij', moutarde:'mosterd', sesame:'sesam',
          sulfites:'sulfiet', lupin:'lupine', mollusques:'weekdieren' }
  };
  var TXT = {
    titre:  { fr:'⚠ Allergie sur ce plat', es:'⚠ Alergia en este plato', pt:'⚠ Alergia neste prato', ar:'⚠ حساسية في هذا الطبق',
              en:'⚠ Allergy on this dish', nl:'⚠ Allergie bij dit gerecht' },
    aide:   { fr:'Seulement pour cette assiette. Rien à cocher sinon.', es:'Solo para este plato. Si no, nada que marcar.',
              pt:'Só para este prato. Caso contrário, nada a marcar.', ar:'لهذا الطبق فقط. وإلا فلا شيء.',
              en:'Only for this plate. Otherwise, leave empty.', nl:'Alleen voor dit bord. Anders niets aanvinken.' },
    cuisine:{ fr:'📣 Prévenir la cuisine de l’allergie', es:'📣 Avisar a cocina de la alergia', pt:'📣 Avisar a cozinha da alergia',
              ar:'📣 أبلغ المطبخ بالحساسية', en:'📣 Tell the kitchen about the allergy', nl:'📣 Keuken verwittigen (allergie)' },
    bar:    { fr:'📣 Prévenir le bar de l’allergie', es:'📣 Avisar a barra de la alergia', pt:'📣 Avisar o bar da alergia',
              ar:'📣 أبلغ البار بالحساسية', en:'📣 Tell the bar about the allergy', nl:'📣 Bar verwittigen (allergie)' },
    parti:  { fr:'Déjà parti : la cuisine ne le sait pas encore.', es:'Ya enviado: cocina aún no lo sabe.',
              pt:'Já enviado: a cozinha ainda não sabe.', ar:'أُرسل الطبق: المطبخ لا يعلم بعد.',
              en:'Already sent: the kitchen does not know yet.', nl:'Al doorgestuurd: de keuken weet het nog niet.' },
    pasprev:{ fr:'⚠ Cuisine pas prévenue de l’allergie', es:'⚠ Cocina no avisada de la alergia', pt:'⚠ Cozinha não avisada da alergia',
              ar:'⚠ لم يُبلَّغ المطبخ بالحساسية', en:'⚠ Kitchen not told about the allergy', nl:'⚠ Keuken niet verwittigd (allergie)' },
    qte:    { fr:'Cette ligne compte {n} plats : l’allergie vaut pour les {n}. Pour un seul, ajoute-le à part.',
              es:'Esta línea tiene {n} platos: la alergia vale para los {n}. Para uno solo, añádelo aparte.',
              pt:'Esta linha tem {n} pratos: a alergia vale para os {n}. Para um só, junta-o à parte.',
              ar:'هذا السطر فيه {n} أطباق: الحساسية تخص الـ {n}. لطبق واحد، أضفه منفصلاً.',
              en:'This line has {n} dishes: the allergy applies to all {n}. For just one, add it separately.',
              nl:'Deze lijn telt {n} gerechten: de allergie geldt voor alle {n}. Voor één, voeg het apart toe.' },
    sansimp:{ fr:'Affiché sur l’écran cuisine, pas imprimé : dis-le aussi en cuisine', es:'En la pantalla de cocina, sin imprimir: dilo también en cocina',
              pt:'No ecrã da cozinha, sem impressão: diz também na cozinha', ar:'على شاشة المطبخ دون طباعة: قلها أيضاً في المطبخ',
              en:'On the kitchen screen, not printed: tell the kitchen too', nl:'Op het keukenscherm, niet geprint: zeg het ook in de keuken' },
    envoye: { fr:'Allergie envoyée en cuisine', es:'Alergia enviada a cocina', pt:'Alergia enviada à cozinha',
              ar:'أُرسلت الحساسية إلى المطبخ', en:'Allergy sent to the kitchen', nl:'Allergie naar de keuken gestuurd' }
  };
  function lg(){ var l = String(g.LG || 'fr'); return LAB[l] ? l : 'fr'; }
  function tx(k){ return TXT[k][lg()] || TXT[k].fr; }
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }

  /* Codes valides, sans doublon, dans l'ordre réglementaire. */
  function propres(a){
    if(!Array.isArray(a)) return [];
    return CODES.filter(function(c){ return a.indexOf(c) >= 0; });
  }
  function texteBon(a){
    var c = propres(a);
    return c.length ? 'ALLERGIE : ' + c.map(function(x){ return BON[x]; }).join(', ') : '';
  }
  function cle(a){ return propres(a).join(','); }

  /* 1. Salle, écran cuisine et bons cuisine : l'allergie passe en tête des retraits.
     Jamais ailleurs (addition, ticket client, vente envoyée) : c'est une donnée de santé. */
  var ACTIF = 0;
  function dans(f){ return function(){ ACTIF++; try{ return f.apply(this, arguments); } finally { ACTIF--; } }; }
  var oT = g.optionsTexte;
  if(typeof oT === 'function') g.optionsTexte = function(l){
    var o = oT.apply(this, arguments), a = ACTIF && l && texteBon(l.alg);
    if(a && o) o.r = a + (o.r ? ' · ' + o.r : '');
    return o;
  };
  if(typeof g.optionsBon === 'function') g.optionsBon = dans(g.optionsBon);
  /* Un vrai envoi en cuisine (pas l'écran « À suivre ») : la cuisine sait ce que la ligne dit. */
  var oE = g.emettreTickets;
  if(typeof oE === 'function') g.emettreTickets = function(tb, lignes, titre, ecranSeul){
    var r = oE.apply(this, arguments);
    /* Seulement la ligne elle-même : le « + » d'un plat parti envoie une COPIE (l'assiette en plus) ;
       l'assiette d'origine n'est alors pas prévenue et le rappel doit rester. */
    if(!ecranSeul && tb) (lignes || []).forEach(function(x){
      var l = tb.lignes.filter(function(y){ return y === x; })[0];
      if(l && l.etat === 'lance') l.algEnv = cle(l.alg);
    });
    return r;
  };
  function aPrevenir(l){ return parti(l) && !l.annule && !l.paye && cle(l.alg) !== (l.algEnv || ''); }

  function puces(sel, attr, lid){
    var L = LAB[lg()];
    return '<div class="opts" data-alg-bloc="1">' + CODES.map(function(c){
      return '<button class="opt ret' + (sel.indexOf(c) >= 0 ? ' on' : '') + '" ' + attr + '="' + c + '"'
           + (lid ? ' data-alglid="' + esc(lid) + '"' : '') + ' aria-pressed="' + (sel.indexOf(c) >= 0) + '">' + esc(L[c]) + '</button>';
    }).join('') + '</div>';
  }
  /* Fermé par défaut (une seule ligne : la plupart des plats n'ont pas d'allergie),
     ouvert d'office dès qu'un allergène est coché. */
  var OUVERT_L = {};
  function bloc(sel, attr, lid, apres, ouvert, qte){
    if(!ouvert && !sel.length)
      return '<div id="algPlat"><button class="opt ret" style="margin-top:12px" data-algouvre="' + (lid ? esc(lid) : '1') + '">'
           + esc(tx('titre')) + ' ▸</button></div>';
    return '<div id="algPlat"><div class="lab">' + esc(tx('titre')) + '</div>'
         + '<div class="sub" style="margin:-2px 0 6px;opacity:.75">' + esc(tx('aide')) + '</div>'
         + (qte > 1 ? '<div class="sub" style="margin:0 0 6px;font-weight:700">' + esc(tx('qte').replace(/\{n\}/g, qte)) + '</div>' : '')
         + puces(sel, attr, lid) + (apres || '') + '</div>';
  }
  function insereAvant(html, avantSel){
    var pan = g.document.getElementById('pan'); if(!pan) return;
    var ancien = pan.querySelector('#algPlat'); if(ancien) ancien.remove();
    var cible = pan.querySelector(avantSel), d = g.document.createElement('div');
    d.innerHTML = html;
    var n = d.firstChild;
    if(cible) cible.parentNode.insertBefore(n, cible); else pan.appendChild(n);
  }

  /* 2. Fenêtre d'un plat, avant l'ajout. */
  var oF = g.dessinerFeuille;
  if(typeof oF === 'function') g.dessinerFeuille = function(){
    var r = oF.apply(this, arguments), E = g.EN_COURS;
    if(E && E.p && !E.p.deg){
      E.alg = propres(E.alg);
      var ok = g.document.getElementById('okProd');
      insereAvant(bloc(E.alg, 'data-algp', null, '', E.algOuvert, E.qte), ok ? (g.document.getElementById('attProd') ? '#attProd' : '#okProd') : '#okProd');
    }
    return r;
  };
  var oV = g.validerProduit;
  if(typeof oV === 'function') g.validerProduit = function(){
    var E = g.EN_COURS, alg = E ? propres(E.alg) : [], ref = g.TREF, S = g.S;
    var tb = S && S.tables && S.tables[ref], avant = {};
    if(tb) tb.lignes.forEach(function(l){ avant[l.id] = 1; });
    var r = oV.apply(this, arguments);
    if(alg.length && tb && S.tables[ref] === tb){
      var pose = 0;
      tb.lignes.forEach(function(l){ if(!avant[l.id] && E && l.prod === E.p.id){ l.alg = alg.slice(); pose++; } });
      if(pose){ if(typeof g.sauve === 'function') g.sauve(); if(g.VUE === 'table' && typeof g.renderTable === 'function') g.renderTable(); }
    }
    return r;
  };

  /* 3. « Modifier » d'une ligne déjà saisie (ou déjà partie). */
  function parti(l){ return l.etat === 'lance'; }
  var oL = g.feuilleLigne;
  if(typeof oL === 'function') g.feuilleLigne = function(lid){
    var r = dans(oL).apply(this, arguments), tb = g.S && g.S.tables[g.TREF];
    var l = tb && tb.lignes.filter(function(x){ return x.id === lid; })[0];
    if(l && !l.paye && !l.annule && !l.sous && l.service !== 'menu'){
      var sel = propres(l.alg), apres = '';
      if(aPrevenir(l)){
        apres = '<div class="sub" style="color:var(--alert,#E0803A);font-weight:700;margin-top:6px">' + esc(tx('parti')) + '</div>'
              + '<button class="go" data-algenv="' + esc(l.id) + '">' + esc(tx(l.dest === 'bar' ? 'bar' : 'cuisine')) + '</button>';
      }
      insereAvant(bloc(sel, 'data-algl', l.id, apres, OUVERT_L[l.id], l.qte), '[data-sup], #annProd');
    }
    return r;
  };
  /* 4. Salle : la mention rouge, et un rappel qui reste tant que la cuisine n'est pas prévenue. */
  var oR = g.renderTable;
  if(typeof oR === 'function') g.renderTable = function(){
    var r = dans(oR).apply(this, arguments), tb = g.S && g.S.tables[g.TREF], liste = g.document.getElementById('cmdListe');
    if(tb && liste) tb.lignes.forEach(function(l){
      if(!aPrevenir(l)) return;
      var bt = liste.querySelector('[data-lig="' + String(l.id).replace(/["\\]/g, '') + '"]'), li = bt && bt.closest('.li');
      if(!li) return;
      var d = g.document.createElement('div');
      d.setAttribute('data-alg-rappel', l.id);
      d.style.cssText = 'margin:2px 0 8px 34px;display:flex;gap:8px;align-items:center;flex-wrap:wrap';
      d.innerHTML = '<span style="color:var(--alert,#E0803A);font-weight:700">' + esc(tx('pasprev')) + '</span>'
                  + '<button class="opt ret on" data-algenv="' + esc(l.id) + '">' + esc(tx(l.dest === 'bar' ? 'bar' : 'cuisine')) + '</button>';
      li.parentNode.insertBefore(d, li.nextSibling);
    });
    return r;
  };

  function bonAllergie(tb, l){
    var o = g.optionsBon(l);
    if(!texteBon(l.alg)) o.r = 'ALLERGIE RETIRÉE' + (o.r ? ' · ' + o.r : '');
    var a = texteBon(l.alg) || 'ALLERGIE RETIRÉE';
    var dests = l.duo ? ['cuisine', 'bar'] : [l.dest || 'cuisine'];
    /* L'ancien bon ALLERGIE de cette assiette se ferme : jamais deux mentions contradictoires à l'écran. */
    var change = !!l.algEnv;
    g.S.tickets.forEach(function(k){ if(!k.fait && k.titre && String(k.titre).indexOf('ALLERGIE') === 0 && k.lignes && k.lignes[0] && k.lignes[0].algLid === l.id){ k.fait = true; change = true; } });
    dests.forEach(function(dest){
      var k = { id:'K' + (g.APPAREIL || '') + (typeof g.id === 'function' ? g.id() : Date.now()), dest:dest,
                copie:(typeof g.t === 'function' ? g.t('preparation') : 'Préparation'), titre:(change ? 'ALLERGIE CHANGÉE' : 'ALLERGIE'), rappel:true,
                ts:Date.now(), table:tb.ref, couverts:tb.couverts, serveur:g.MOI ? g.MOI.nom : '', fait:false,
                lignes:[{ qte:l.qte, nom:l.nom, opt:o, algLid:l.id, svc:l.service }], allergie:tb.allergie || '' };
      g.S.tickets.unshift(k);
      if(typeof g.imprimeTicketCuisine === 'function') g.imprimeTicketCuisine(k);
    });
    l.algEnv = cle(l.alg);
    g.S.journal.push({ ts:Date.now(), qui:g.MOI ? g.MOI.nom : '', type:'allergie_plat', table:tb.ref, detail:l.nom + ' : allergie transmise', montant:0 });
    if(typeof g.majBadge === 'function') g.majBadge();
  }

  /* Un seul écouteur, en capture : la caisse ne voit jamais ces boutons. */
  g.document.addEventListener('click', function(ev){
    var b = ev.target && ev.target.closest && ev.target.closest('[data-algp],[data-algl],[data-algenv],[data-algouvre]');
    if(!b) return;
    ev.stopPropagation(); ev.preventDefault();
    var c, i;
    if(b.dataset.algouvre && b.dataset.algouvre !== '1'){ OUVERT_L[b.dataset.algouvre] = 1; g.feuilleLigne(b.dataset.algouvre); return; }
    if(b.dataset.algp || b.dataset.algouvre){
      var E = g.EN_COURS; if(!E) return;
      E.alg = propres(E.alg); E.algOuvert = 1;
      if(b.dataset.algp){ c = b.dataset.algp; i = E.alg.indexOf(c);
        if(i >= 0) E.alg.splice(i, 1); else E.alg.push(c); }
      E.alg = propres(E.alg);
      var nlE = g.document.getElementById('noteLibre'); if(nlE) E.note = nlE.value;
      var nl = g.document.getElementById('nomLibre'), pl = g.document.getElementById('prixLibre');
      var nv = nl && nl.value, pv = pl && pl.value;
      g.dessinerFeuille();
      if(nv && g.document.getElementById('nomLibre')) g.document.getElementById('nomLibre').value = nv;
      if(pv && g.document.getElementById('prixLibre')) g.document.getElementById('prixLibre').value = pv;
      return;
    }
    var tb = g.S && g.S.tables[g.TREF]; if(!tb) return;
    var lid = b.dataset.alglid || b.dataset.algenv;
    var l = tb.lignes.filter(function(x){ return x.id === lid; })[0]; if(!l || l.paye || l.annule) return;
    if(b.dataset.algl){
      var a = propres(l.alg); c = b.dataset.algl; i = a.indexOf(c);
      if(i >= 0) a.splice(i, 1); else a.push(c);
      a = propres(a);
      if(a.length) l.alg = a; else delete l.alg;
      OUVERT_L[l.id] = 1;
      l.mod = Date.now();
      if(l.etat === 'attente' && typeof g.annonceEcran === 'function') g.annonceEcran(tb);
    } else if(b.dataset.algenv){
      bonAllergie(tb, l);
      l.mod = Date.now();
      var imp = g.AUTO || (typeof g.relaisPossible === 'function' && g.relaisPossible());
      if(typeof g.PHXtoast === 'function') g.PHXtoast(tx(imp ? 'envoye' : 'sansimp'), imp ? undefined : 6000);
    }
    if(typeof g.sauve === 'function') g.sauve();
    if(b.dataset.algenv && !g.document.getElementById('sheet').classList.contains('on')){ /* depuis la ligne de la table */ }
    else g.feuilleLigne(l.id);
    if(typeof g.renderTable === 'function' && g.VUE === 'table') g.renderTable();
  }, true);

  g.PHX_ALG_PLAT = { CODES:CODES, BON:BON, LAB:LAB, TXT:TXT, propres:propres, texteBon:texteBon, cle:cle };
})(typeof window !== 'undefined' ? window : globalThis);
