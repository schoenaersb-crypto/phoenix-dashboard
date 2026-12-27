/* Phoenix — la carte du Club à la caisse (27/12/2026).
   Scanner la carte ouvre la fiche du client et déduit sa promotion ou ses points de l'addition.
   La vente ne dépend de rien d'ici : si ce fichier, internet ou le moteur manque, la caisse encaisse comme avant.
   Les tablettes ouvrent la caisse en http : le navigateur y refuse la caméra en direct, on lit donc une photo.
   Un lecteur de QR (USB ou Bluetooth), qui tape le code comme un clavier, marche aussi. */
(function(g){
  'use strict';
  var ESPACE = 'https://schoenaersb-crypto.github.io/phoenix-dashboard/espace.html#t=';
  var TICKET_QR = true;   /* imprimer « ajoutez ce ticket à votre Club » quand aucune carte n'a été scannée */

  /* ── calculs purs, montants en centimes ── */
  function net(s){ return String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,''); }
  function promoMontant(r, lignes, couverts){
    if(!r) return 0;
    var l = lignes.filter(function(x){ return !x.offert && !x.annule && x.pu > 0; });
    var tout = l.reduce(function(s,x){ return s + x.pu*x.qte; }, 0);
    if(r.t === 'pct') return Math.round(l.reduce(function(s,x){ return s + ((r.sauf||[]).indexOf(x.cat) >= 0 ? 0 : x.pu*x.qte); }, 0) * r.v / 100);
    if(r.t === 'mt') return Math.min(tout, r.v);
    if(r.t !== 'art') return 0;
    var prix = [];
    l.forEach(function(x){
      if(r.cats && r.cats.indexOf(x.cat) < 0) return;
      if(r.mots && !r.mots.some(function(m){ return net(x.nom).indexOf(m) >= 0; })) return;
      for(var i=0; i<x.qte; i++) prix.push(x.pu);
    });
    prix.sort(function(a,b){ return a-b; });   /* les moins chers d'abord */
    return prix.slice(0, r.parPers ? Math.min(r.max, Math.max(1, couverts||1)) : r.max).reduce(function(s,p){ return s+p; }, 0);
  }
  /* Uniquement des paliers entiers, jamais plus que l'addition. */
  function pointsMontant(points, r, tout){
    if(!r || !(r.palier > 0) || !(r.valeur > 0)) return { mt:0, pts:0 };
    var v = Math.round(r.valeur*100), n = Math.max(0, Math.min(Math.floor((points||0)/r.palier), Math.floor(tout/v)));
    return { mt:n*v, pts:n*r.palier };
  }
  /* Promo OU points, jamais les deux. En automatique : ce qui rapporte le plus au client, la promo à égalité. */
  function choisit(c, lignes, couverts){
    /* rayons exclus de toute remise (l'alcool), réglés par le moteur */
    var sauf = (c.regles && c.regles.sauf) || []; lignes = lignes.filter(function(x){ return sauf.indexOf(x.cat) < 0; });
    var tout = lignes.reduce(function(s,x){ return s + (x.offert||x.annule ? 0 : x.pu*x.qte); }, 0);
    var p = c.promo && c.promo.utilisable ? promoMontant(c.promo.regle, lignes, couverts) : 0, q = pointsMontant(c.points, c.regles, tout);
    var quoi = c.choix === 'non' ? '' : c.choix === 'promo' ? 'promo' : c.choix === 'points' ? 'points' : (p && p >= q.mt ? 'promo' : q.mt ? 'points' : '');
    if(quoi === 'promo' && p) return { quoi:'promo', mt:p, pts:0, promo:p, points:q };
    if(quoi === 'points' && q.mt) return { quoi:'points', mt:q.mt, pts:q.pts, promo:p, points:q };
    return { quoi:'', mt:0, pts:0, promo:p, points:q };
  }
  function gagne(total, r){ return r ? Math.max(0, Math.floor(total/100*r.parEuro + 1e-6)) : 0; }
  function codeLu(s){ var m = /(PHX-[A-Z0-9]{4,6}|[A-Z0-9]{6})$/.exec(String(s||'').trim().toUpperCase()); return m ? m[1] : ''; }
  if(typeof module !== 'undefined' && module.exports){ module.exports = { promoMontant:promoMontant, pointsMontant:pointsMontant, choisit:choisit, gagne:gagne, codeLu:codeLu }; return; }
  if(!g.renderAdd || !g.solde || !g.envoiDiffere || g.PHX_CARTE) return;
  g.PHX_CARTE = 1;

  var X = {
    fr:{ b:'Carte client', titre:'Carte du Club', photo:'Photographier le QR code', ou:'ou le code de six caractères', ok:'Valider', lit:'Lecture…', rien:'QR code non trouvé sur la photo. Rapproche-toi, ou tape le code.',
      inc:'Aucun client avec ce code.', res:'Pas de réponse d’internet. Encaisse normalement, le client pourra ajouter son ticket.', sess:'Reconnecte-toi à la caisse, puis recommence.',
      visite:'passage', visites:'passages', dern:'dernier le', table:'Table préférée', boit:'À boire', mange:'À manger', nohab:'Habitudes : le client n’a pas donné son accord, ou c’est trop tôt.', pts:'points',
      remise:'À déduire', promo:'Promo', points:'Points', non:'Ne rien déduire', plustard:'utilisable à partir du', pasencore:'rien à déduire sur cette addition pour l’instant', main:'à appliquer à la main avec « Remise »',
      agora:'Facture Agora : mets la même remise.', retire:'Retirer la carte', ferme:'Fermer', deja:'Cette carte est déjà sur la table', fige:'Un paiement est déjà passé : la remise ne bouge plus.', actuel:'choisi' },
    es:{ visite:'visita', b:'Tarjeta cliente', titre:'Tarjeta del Club', photo:'Fotografiar el código QR', ou:'o el código de seis caracteres', ok:'Validar', lit:'Leyendo…', rien:'No se ve el código QR en la foto. Acércate más o escribe el código.',
      inc:'Ningún cliente con ese código.', res:'Internet no responde. Cobra normalmente, el cliente podrá añadir su ticket.', sess:'Vuelve a entrar en la caja y repite.',
      visites:'visitas', dern:'última el', table:'Mesa favorita', boit:'Bebe', mange:'Come', nohab:'Costumbres: el cliente no ha dado su permiso, o aún es pronto.', pts:'puntos',
      remise:'A descontar', promo:'Promo', points:'Puntos', non:'No descontar nada', plustard:'se puede usar desde el', pasencore:'nada que descontar en esta cuenta por ahora', main:'aplicar a mano con «Descuento»',
      agora:'Factura Agora: pon el mismo descuento.', retire:'Quitar la tarjeta', ferme:'Cerrar', deja:'Esta tarjeta ya está en la mesa', fige:'Ya hay un pago: el descuento no cambia.', actuel:'elegido' },
    pt:{ visite:'visita', b:'Cartão cliente', titre:'Cartão do Club', photo:'Fotografar o código QR', ou:'ou o código de seis caracteres', ok:'Validar', lit:'A ler…', rien:'Não se vê o código QR na foto. Aproxima-te ou escreve o código.',
      inc:'Nenhum cliente com esse código.', res:'A internet não responde. Cobra normalmente, o cliente poderá juntar o talão.', sess:'Volta a entrar na caixa e repete.',
      visites:'visitas', dern:'última a', table:'Mesa preferida', boit:'Bebe', mange:'Come', nohab:'Hábitos: o cliente não deu autorização, ou ainda é cedo.', pts:'pontos',
      remise:'A descontar', promo:'Promo', points:'Pontos', non:'Não descontar nada', plustard:'utilizável a partir de', pasencore:'nada a descontar nesta conta por agora', main:'aplicar à mão com «Desconto»',
      agora:'Fatura Agora: põe o mesmo desconto.', retire:'Retirar o cartão', ferme:'Fechar', deja:'Este cartão já está na mesa', fige:'Já há um pagamento: o desconto não muda.', actuel:'escolhido' },
    ar:{ visite:'زيارة', b:'بطاقة الزبون', titre:'بطاقة النادي', photo:'صوّر رمز QR', ou:'أو الرمز من ستة أحرف', ok:'تأكيد', lit:'جارٍ القراءة…', rien:'لم يظهر رمز QR في الصورة. اقترب أو اكتب الرمز.',
      inc:'لا يوجد زبون بهذا الرمز.', res:'الإنترنت لا يستجيب. حصّل الحساب كالعادة، ويمكن للزبون إضافة تذكرته.', sess:'سجّل الدخول من جديد ثم أعد المحاولة.',
      visites:'زيارات', dern:'آخرها', table:'الطاولة المفضلة', boit:'يشرب', mange:'يأكل', nohab:'العادات: لم يوافق الزبون، أو الوقت مبكر.', pts:'نقاط',
      remise:'للخصم', promo:'عرض', points:'نقاط', non:'بدون خصم', plustard:'صالح ابتداءً من', pasencore:'لا شيء للخصم من هذا الحساب حاليًا', main:'طبّقه يدويًا من «خصم»',
      agora:'فاتورة Agora: ضع نفس الخصم.', retire:'إزالة البطاقة', ferme:'إغلاق', deja:'هذه البطاقة موجودة على الطاولة', fige:'تم دفع جزء: الخصم لا يتغير.', actuel:'مختار' }
  };
  function x(k){ return (X[g.LG]||X.fr)[k] || X.fr[k]; }
  var esc = g.esc, eur = g.eur, HAB = {};   /* habitudes : en mémoire seulement, jamais sur la tablette ni au relais */
  function table(){ return g.S.tables[g.TREF]; }
  function jour(s){ return s ? s.slice(8,10)+'/'+s.slice(5,7) : ''; }
  function fige(tb){ return g.payeTable(tb.ref) > 0 || g.vivantes(tb).some(function(l){ return l.paye; }); }

  /* tb.remise = remise de l'équipe (base) + remise du Club. Recalculé à chaque affichage de l'addition. */
  function recalcule(tb){
    var c = tb && tb.club; if(!c || fige(tb)) return false;
    var avant = JSON.stringify([tb.remise||0, tb.remiseMotif||'', c]);
    if((tb.remise||0) !== (c.pose||0)){ c.base = tb.remise||0; c.baseMotif = tb.remiseMotif||''; }
    var r = choisit(c, g.vivantes(tb), tb.couverts), st = g.sousTotal(tb);
    c.mt = Math.max(0, Math.min(r.mt, st - (c.base||0))); c.quoi = c.mt ? r.quoi : ''; c.pts = c.mt ? r.pts : 0;
    if(r.quoi === 'points' && c.mt < r.mt){ var q = pointsMontant(c.points, c.regles, st - (c.base||0)); c.mt = q.mt; c.pts = q.pts; if(!q.mt) c.quoi = ''; }
    c.pose = tb.remise = (c.base||0) + c.mt;
    var m = c.quoi === 'promo' ? 'Club ' + c.promo.libelle : c.quoi === 'points' ? 'Club ' + c.pts + ' pts' : '';
    tb.remiseMotif = [c.baseMotif, m].filter(Boolean).join(' + ');
    return avant !== JSON.stringify([tb.remise, tb.remiseMotif, c]);
  }
  function detache(tb){
    var c = tb.club; if(!c) return;
    if((tb.remise||0) === (c.pose||0)){ tb.remise = c.base||0; tb.remiseMotif = c.baseMotif||''; }
    delete tb.club;
  }
  function redessine(){ if(g.VUE === 'add') g.renderAdd(); else if(g.VUE === 'table') g.renderTable(); }

  /* ── boutons sur la table et sur l'addition ── */
  function bouton(tb){
    var c = tb.club;
    return '<button class="go sec" data-cc="'+(c?'fiche':'scan')+'" style="margin:0 0 12px">'
      + (c ? '★ '+esc(c.prenom||x('b'))+' · '+c.points+' '+x('pts')+(c.mt ? ' · −'+eur(c.mt) : '') : '▣ '+x('b')) + '</button>';
  }
  var oT = g.renderTable;
  g.renderTable = function(){ oT.apply(this, arguments); var tb = table(); if(tb) g.el('cmdListe').insertAdjacentHTML('afterbegin', bouton(tb)); };
  var oA = g.renderAdd;
  g.renderAdd = function(){
    var tb = table(), bouge = tb && recalcule(tb);
    oA.apply(this, arguments);
    if(tb && g.S.tables[tb.ref] === tb){ g.el('addCorps').insertAdjacentHTML('afterbegin', bouton(tb)); if(bouge) g.sauve(); }
  };

  /* ── la lecture ── */
  function feuilleScan(msg){
    g.el('pan').innerHTML = '<div class="grab"></div><h2>'+x('titre')+'</h2>'
      + '<label class="go" style="display:block;text-align:center;cursor:pointer">'+x('photo')+'<input type="file" accept="image/*" capture="environment" id="ccPhoto" style="position:absolute;width:1px;height:1px;opacity:0"></label>'
      + '<div class="lab">'+x('ou')+'</div><input class="inp" id="ccCode" maxlength="120" autocomplete="off" autocapitalize="characters" spellcheck="false" style="font-size:22px;text-align:center;text-transform:uppercase">'
      + '<div class="sub" id="ccMsg" aria-live="polite" style="min-height:22px;margin-top:10px">'+esc(msg||'')+'</div>'
      + '<button class="go" data-cc="lire">'+x('ok')+'</button><button class="go sec" data-cc="ferme">'+x('ferme')+'</button>';
    g.el('sheet').classList.add('on');
    /* Le lecteur USB tape dans ce champ ; sur tablette, ne pas ouvrir le clavier. */
    if(g.matchMedia && g.matchMedia('(pointer:fine)').matches) g.el('ccCode').focus();
  }
  function dit(m){ var e = g.el('ccMsg'); if(e) e.textContent = m; }
  var charge = null;
  function lecteur(){
    if(g.jsQR) return Promise.resolve();
    return charge = charge || new Promise(function(ok, ko){ var s = document.createElement('script'); s.src = 'jsqr.js'; s.onload = ok; s.onerror = function(){ charge = null; ko(); }; document.head.appendChild(s); });
  }
  function litPhoto(f){
    return new Promise(function(ok, ko){ var r = new FileReader(); r.onload = function(){ ok(r.result); }; r.onerror = ko; r.readAsDataURL(f); })
      .then(function(u){ return new Promise(function(ok, ko){ var i = new Image(); i.onload = function(){ ok(i); }; i.onerror = ko; i.src = u; }); })
      .then(function(img){
        var W = img.naturalWidth, H = img.naturalHeight, c = document.createElement('canvas'), k = c.getContext('2d', { willReadFrequently:true });
        /* photo entière à deux tailles, puis le centre agrandi : un QR petit ou loin passe aussi */
        var essais = [[1,900],[1,1600],[.5,1000],[.3,900]];
        for(var n=0; n<essais.length; n++){
          var w = W*essais[n][0], h = H*essais[n][0], e = Math.min(1, essais[n][1]/Math.max(w,h));
          c.width = Math.max(1, Math.round(w*e)); c.height = Math.max(1, Math.round(h*e));
          k.drawImage(img, (W-w)/2, (H-h)/2, w, h, 0, 0, c.width, c.height);
          var d = k.getImageData(0, 0, c.width, c.height), q = g.jsQR(d.data, c.width, c.height);
          if(q && codeLu(q.data)) return codeLu(q.data);
        }
        return '';
      });
  }
  function appelle(charge_){
    return new Promise(function(ok){
      var fini = false, tm = setTimeout(function(){ if(!fini){ fini = true; ok(null); } }, 15000);
      fetch(g.API, { method:'POST', cache:'no-store', headers:{'Content-Type':'text/plain;charset=utf-8'}, body:JSON.stringify(charge_) })
        .then(function(r){ return r.json(); }).catch(function(){ return null; })
        .then(function(j){ if(fini) return; fini = true; clearTimeout(tm); ok(j); });
    });
  }
  var EN_VOL = false;
  function lire(code){
    code = codeLu(code); var ref = g.TREF, ts = (table()||{}).ts;
    if(!code){ dit(x('inc')); return; }
    if(EN_VOL) return; EN_VOL = true; dit(x('lit'));
    appelle({ action:'carte_lire', qui:g.MOI ? g.MOI.nom : '', code:code }).then(function(j){
      EN_VOL = false;
      if(!j || !j.ok){ dit(!j ? x('res') : j.error === 'session expiree' ? x('sess') : j.error === 'code inconnu' ? x('inc') : x('res')); return; }
      var tb = g.S.tables[ref]; if(!tb || tb.ts !== ts){ g.fermerFeuille(); return; }
      var autre = Object.keys(g.S.tables).filter(function(r){ return r !== ref && g.S.tables[r].club && g.S.tables[r].club.id === j.id; })[0];
      if(autre){ dit(x('deja')+' '+autre+'.'); return; }
      HAB[j.id] = j.habitudes || null;
      var v = tb.club && tb.club.id === j.id ? tb.club : null;
      if(!v && tb.club && !fige(tb)) detache(tb);
      if(!v && fige(tb)){ v = { base:tb.remise||0, baseMotif:tb.remiseMotif||'', pose:tb.remise||0, mt:0, pts:0, quoi:'' }; }
      tb.club = Object.assign(v || { base:tb.remise||0, baseMotif:tb.remiseMotif||'', pose:tb.remise||0, choix:'auto' },
        { id:j.id, code:j.code, prenom:j.prenom, passages:j.passages, dernier:j.dernier, points:j.points, promo:j.promo, regles:j.regles });
      /* des parts déjà calculées sur l'ancien total ne valent plus */
      if(!fige(tb) && g.ADD && g.ADD.mode !== 'tout' && g.TREF === ref) g.ADD = { mode:'tout', sel:{}, parts:0, base:0, partsPayees:0 };
      recalcule(tb); g.sauve(); redessine();
      if(g.TREF === ref && g.el('sheet').classList.contains('on')) fiche();
    });
  }

  /* ── la fiche ── */
  function liste(l){ return l.map(function(o){ return esc(o.n)+(o.f>1 ? ' ×'+o.f : ''); }).join(', '); }
  function fiche(){
    var tb = table(), c = tb && tb.club; if(!c) return;
    var r = choisit(c, g.vivantes(tb), tb.couverts), h = HAB[c.id], stop = fige(tb);
    var o = '<div class="grab"></div><h2>'+esc(c.prenom||x('titre'))+'</h2><div class="sub">'+c.passages+' '+(c.passages > 1 ? x('visites') : x('visite'))+(c.dernier ? ' · '+x('dern')+' '+jour(c.dernier) : '')+' · <b>'+c.points+' '+x('pts')+'</b></div>';
    if(h && h.visites){
      var z = function(k, v){ return v ? '<div class="tot-l"><span>'+k+'</span><b style="text-align:right;max-width:68%">'+v+'</b></div>' : ''; };
      o += '<div class="tot-bloc">' + z(x('table'), h.tables.map(function(t){ return esc(t.n)+' ('+esc(g.nomZone(g.zoneDe(t.n)))+')'+(t.f>1 ? ' ×'+t.f : ''); }).join(', '))
        + z(x('boit'), liste(h.boissons)) + z(x('mange'), liste(h.plats)) + '</div>';
    } else if(h !== undefined) o += '<div class="sub">'+x('nohab')+'</div>';
    o += '<div class="lab">'+x('remise')+'</div>';
    var opt = function(k, txt, actif, mort){ return '<button class="go'+(actif?'':' sec')+'" data-cc="choix" data-ch="'+k+'"'+(mort||stop?' disabled':'')+' style="margin-top:8px">'+txt+(actif?' ✓':'')+'</button>'; };
    var ici = stop ? c.quoi : r.quoi;
    if(c.promo){
      if(!c.promo.utilisable) o += '<div class="sub">'+x('promo')+' « '+esc(c.promo.libelle)+' » : '+x('plustard')+' '+jour(c.promo.debut)+'</div>';
      else if(!c.promo.regle) o += '<div class="sub">'+x('promo')+' « '+esc(c.promo.libelle)+' » : '+x('main')+'</div>';
      else { o += opt('promo', x('promo')+' « '+esc(c.promo.libelle)+' »'+(r.promo ? ' · −'+eur(r.promo) : ''), ici==='promo', !r.promo);
        if(!r.promo) o += '<div class="sub">'+x('pasencore')+'</div>'; }
    }
    if(r.points.mt) o += opt('points', r.points.pts+' '+x('pts')+' · −'+eur(r.points.mt), ici==='points');
    if((c.promo && c.promo.utilisable && c.promo.regle) || r.points.mt) o += opt('non', x('non'), c.choix==='non');
    if(stop) o += '<div class="sub">'+x('fige')+'</div>';
    if(c.mt) o += '<div class="sub" style="margin-top:10px">'+x('agora')+' −'+eur(c.mt)+'</div>';
    o += '<div style="height:14px"></div><button class="go" data-cc="ferme">'+x('ferme')+'</button>' + (stop && c.mt ? '' : '<button class="go sec" data-cc="retire">'+x('retire')+'</button>');
    g.el('pan').innerHTML = o; g.el('sheet').classList.add('on');
  }
  function ouvre(){
    var tb = table(); if(!tb || !tb.club) return; var id = tb.club.id; fiche();
    if(HAB[id] !== undefined) return;
    /* carte scannée sur une autre tablette : on va chercher les habitudes ici */
    appelle({ action:'carte_lire', qui:g.MOI ? g.MOI.nom : '', code:tb.club.code }).then(function(j){
      if(!j || !j.ok || j.id !== id) return; HAB[id] = j.habitudes || null;
      if(g.el('pan').querySelector('[data-cc="retire"],[data-cc="choix"]') && table() === tb && tb.club) fiche(); });
  }

  document.addEventListener('click', function(ev){
    var b = ev.target.closest && ev.target.closest('[data-cc]'); if(!b) return;
    var k = b.dataset.cc, tb = table();
    if(k === 'ferme'){ g.fermerFeuille(); return; }
    if(!tb) return;
    if(k === 'scan') feuilleScan();
    else if(k === 'lire') lire((g.el('ccCode')||{}).value);
    else if(k === 'fiche') ouvre();
    else if(k === 'choix' && tb.club){ tb.club.choix = b.dataset.ch; recalcule(tb); g.sauve(); redessine(); fiche(); }
    else if(k === 'retire' && tb.club){ if(fige(tb) && tb.club.mt) return; detache(tb); g.sauve(); g.fermerFeuille(); redessine(); }
  });
  document.addEventListener('keydown', function(ev){ if(ev.key === 'Enter' && ev.target && ev.target.id === 'ccCode'){ ev.preventDefault(); lire(ev.target.value); } });
  document.addEventListener('change', function(ev){
    if(!ev.target || ev.target.id !== 'ccPhoto' || !ev.target.files || !ev.target.files[0]) return;
    var f = ev.target.files[0]; ev.target.value = ''; dit(x('lit'));
    lecteur().then(function(){ return litPhoto(f); }).then(function(c){ if(c) lire(c); else dit(x('rien')); }).catch(function(){ dit(x('rien')); });
  });

  /* ── la vente : on note la carte, puis un envoi à part (caisse_vente reste inchangé) ── */
  var COURS = null;
  function hasard(n){ var j = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', o = new Uint8Array(n), s = ''; crypto.getRandomValues(o); for(var i=0;i<n;i++) s += j.charAt(o[i] & 31); return s; }
  var oS = g.solde;
  g.solde = function(tb){ COURS = tb && tb.club ? JSON.parse(JSON.stringify(tb.club)) : null; try { return oS.apply(this, arguments); } finally { COURS = null; } };
  var oE = g.envoiDiffere;
  g.envoiDiffere = function(p){
    var suite = null;
    try {
      if(p && p.action === 'caisse_vente' && p.vente && !p.vente.clubCode){
        var v = p.vente, c = COURS; v.clubCode = hasard(10);
        if(c) v.club = { id:c.id, promo:c.quoi === 'promo' ? c.promo.code : '', points:c.pts||0, remise:c.mt||0, gagne:gagne(v.total, c.regles) };
        if(c && c.mt) g.S.journal.push({ ts:Date.now(), qui:g.MOI?g.MOI.nom:'', type:'remise', table:v.table, detail:c.quoi === 'promo' ? 'Club '+c.promo.libelle : 'Club '+c.pts+' pts', montant:c.mt });
        suite = { action:'carte_vente', vente:{ code:v.clubCode, no:v.no, ts:v.ts, total:v.total, table:v.table, couverts:v.couverts, par:v.encaisse||v.serveur,
          lignes:(v.lignes||[]).map(function(l){ return { nom:l.nom, qte:l.qte, cat:l.cat }; }), club:v.club||null } };
      }
    } catch(e){ suite = null; }
    oE(p); if(suite) oE(suite);
  };
  var oN = g.annuleTicket;
  if(oN) g.annuleTicket = function(no){
    var n = g.S.journal.length; oN.apply(this, arguments);
    if(!g.S.journal.slice(n).some(function(j){ return j.type === 'ticket_annule' && j.detail === no; })) return;
    var v = g.S.ventes.filter(function(q){ return q.no === no; })[0];
    if(v && v.clubCode) oE({ action:'carte_annule', ticket:v.clubCode, qui:g.MOI?g.MOI.nom:'' });
  };
  /* Table fusionnée : une seule carte par addition, celle de la table d'arrivée si elle en a une. */
  var oF = g.transfere;
  g.transfere = function(vers){
    var a = table(), b = g.S.tables[vers], c = null;
    if(a && b && a !== b){ if(a.club && !b.club && !fige(a) && !fige(b)) c = a.club; if(a.club && !fige(a)) detache(a); }
    oF.apply(this, arguments);
    if(c && g.S.tables[vers] === b){ c.base = b.remise||0; c.baseMotif = b.remiseMotif||''; c.pose = b.remise||0; b.club = c; recalcule(b); g.sauve(); redessine(); }
  };
  var oK = g.texteTicket;
  g.texteTicket = function(v){
    var L = oK.apply(this, arguments), p = [];
    try {
      if(v.club) p = [g.centre('Club Phoenix: +'+(v.club.gagne||0)+' puntos'), ''];
      else if(TICKET_QR && v.clubCode) p = [g.centre('Club Phoenix: sume '+gagne(v.total, { parEuro:1 })+' puntos')].concat(
        g.RELAIS_QR ? ['[[QR:'+ESPACE+v.clubCode+']]'] : [g.centre('Codigo: '+v.clubCode)], ['']);
      var i = L.map(function(l){ return /^\[\[QR:/.test(l); }).indexOf(true);
      if(p.length) L.splice.apply(L, [i > 0 ? i-1 : L.length, 0].concat(p));
    } catch(e){}
    return L;
  };
})(typeof window !== 'undefined' ? window : globalThis);
