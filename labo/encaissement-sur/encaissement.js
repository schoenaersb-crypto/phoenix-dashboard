/* Labo 15/12/2026 — Encaissement sûr : pas de table payée deux fois, paiement corrigeable.
   Idée de départ : Square POS 7.36 (notes du 3/12/2026), « rouvrir une addition payée et
   retirer le moyen de paiement d'origine ». Adaptée à notre caisse :

   1. AVANT d'encaisser (à l'ouverture du pavé ET à la validation, après avoir relu l'état du relais) :
      si la table a déjà été encaissée (copie revenue d'une autre tablette), la caisse le dit et propose
      de libérer la table, ou de n'y garder que les plats ajoutés depuis. Une table libérée se remet.
   2. APRÈS : « Corriger » à côté de « Annuler » dans Journée ▸ Tickets du jour, pour un paiement
      enregistré en carte au lieu d'espèces (ou partagé, ou un pourboire faux).

   3. EN DERNIER FILET : deux ventes d'une même table (deux tablettes au même moment, ou l'une hors ligne)
      sont signalées en haut de Journée et en bas du Z.

   Rien n'est réécrit : la vente d'origine ne change jamais. La correction est une ligne ajoutée
   au journal (comme « ticket annulé »), lue par ventesValides() et imprimée en bas du Z.

   Branchement (prototype) : charger ce script APRÈS caisse.html. Sans lui, caisse inchangée. */
(function(g){
  'use strict';

  /* ───────── calculs purs (centimes) ───────── */
  function cle(l){ return l.nom + '|' + (l.offert ? 'o' : l.pu); }
  function compte(lignes){ var o = {}; (lignes||[]).forEach(function(l){ o[cle(l)] = (o[cle(l)]||0) + l.qte; }); return o; }
  /* Plats de la table qui ne sont pas dans la vente : [{nom, qte}] */
  function enPlus(lignesTable, lignesVente){
    var v = compte(lignesVente), t = compte(lignesTable), out = [];
    Object.keys(t).forEach(function(k){ var d = t[k] - (v[k]||0); if(d > 0) out.push({ nom:k.slice(0, k.lastIndexOf('|')), qte:d }); });
    return out;
  }
  /* tb : la table ; lignes : ses lignes facturées ; ventes : ventes valides ; jourDe(ts) : jour de service ;
     annulees : [{nom, qte}] supprimés sur cette table avant la vente.
     'sur' = même heure d'ouverture au millième (c'est la même table revenue). Un plat est « en plus » s'il a été
     saisi après la vente, ou si la vente n'en a pas autant (nom seul : un plat offert ou remisé depuis reste le même).
     'peutetre' = même table, même jour de service, exactement les mêmes plats aux mêmes prix. */
  function doublon(tb, lignes, ventes, jourDe, now, annulees){
    if(!tb || !lignes || !lignes.length) return null;
    var ouv = tb.tsOuvert || tb.ts, i, v;
    var vs = ouv ? ventes.filter(function(q){ return q.ouvertA === ouv; }) : [];
    if(vs.length){
      var der = vs.reduce(function(a,b){ return b.ts > a.ts ? b : a; }), stock = {}, plus = [], connus = {};
      vs.forEach(function(q){ q.lignes.forEach(function(l){ stock[l.nom] = (stock[l.nom]||0) + l.qte; });
        (q.paiements||[]).forEach(function(p){ connus[p.ts + '|' + p.montant] = 1; }); });
      (annulees||[]).forEach(function(l){ stock[l.nom] = (stock[l.nom]||0) + l.qte; });
      lignes.forEach(function(l){
        var pris = l.ts > der.ts ? 0 : Math.min(stock[l.nom]||0, l.qte);
        stock[l.nom] = (stock[l.nom]||0) - pris;
        if(l.qte - pris > 0) plus.push({ id:l.id, nom:l.nom, qte:l.qte - pris }); });
      var neufs = (tb.paiements||[]).filter(function(p){ return !connus[p.ts + '|' + p.montant]; });
      return { genre:'sur', vente:der, total:doubles(vs).length ? der.total : vs.reduce(function(a,q){ return a + q.total; }, 0), plus:plus, neufs:neufs, liberable:!plus.length && !neufs.length };
    }
    if((tb.paiements||[]).length) return null;
    for(i = ventes.length - 1; i >= 0; i--){ v = ventes[i];
      if(v.table === tb.ref && v.total > 0 && jourDe(v.ts) === jourDe(now) &&
         !enPlus(lignes, v.lignes).length && !enPlus(v.lignes, lignes).length)
        return { genre:'peutetre', vente:v, total:v.total, plus:[], neufs:[], liberable:true }; }
    return null;
  }
  /* Plats supprimés sur cette table entre son ouverture et la vente, lus dans le journal (« 2× Plat — motif »). */
  function supprimes(journal, ref, de, a){
    return (journal||[]).filter(function(j){ return j.type==='annulation' && j.table===ref && j.ts >= de && j.ts <= a; })
      .map(function(j){ var m = /^(\d+)× ([\s\S]*) — /.exec(String(j.detail||'')); return m && { nom:m[2], qte:+m[1] }; }).filter(Boolean); }
  /* Ventes d'une même table ouverte une seule fois, qui ont des plats en commun : [[v1, v2…]] */
  function doubles(ventes){
    var par = {}, out = [];
    ventes.forEach(function(v){ if(v.ouvertA && v.total > 0) (par[v.ouvertA] = par[v.ouvertA] || []).push(v); });
    Object.keys(par).forEach(function(k){ var g0 = par[k];
      if(g0.some(function(a, i){ return g0.some(function(b, j){ return j > i && a.lignes.some(function(l){ return b.lignes.some(function(m){ return m.nom === l.nom; }); }); }); })) out.push(g0); });
    return out;
  }

  function part(paiements, mode){ return (paiements||[]).reduce(function(s,p){ return s + (p.mode===mode ? p.montant : 0); }, 0); }
  function pourb(paiements, mode){ return (paiements||[]).reduce(function(s,p){ return s + ((!mode || p.mode===mode) ? (p.pourboire||0) : 0); }, 0); }
  function aCorriger(paiements){ return part(paiements,'carte') + part(paiements,'especes'); }

  /* Répartit les paiements entre carte et espèces. Les acomptes ne bougent pas, et chaque
     personne garde le montant qu'elle a encaissé. pbC, pbE : pourboires carte et espèces.
     null si la demande est impossible (pourboire plus grand que le ticket compris). */
  function repartit(paiements, carte, pbC, pbE){
    var tot = aCorriger(paiements), r = carte, out = [], bon = true;
    if(!(tot > 0) || !entier(carte) || carte > tot || !entier(pbC) || !entier(pbE) || pbC + pbE > tot) return null;
    (paiements||[]).forEach(function(p){
      if(p.mode !== 'carte' && p.mode !== 'especes'){ out.push(p); return; }
      var c = Math.min(r, p.montant); r -= c;
      if(c) out.push(pai(p, 'carte', c));
      if(p.montant - c) out.push(pai(p, 'especes', p.montant - c));
    });
    [['carte',pbC],['especes',pbE]].forEach(function(q){ if(!q[1]) return;
      var cible = out.filter(function(p){ return p.mode === q[0]; })[0];
      if(!cible){ bon = false; return; }
      cible.pourboire = q[1]; cible.recu += q[1]; });
    return bon ? out : null;
  }
  function entier(x){ return typeof x === 'number' && isFinite(x) && x >= 0 && Math.floor(x) === x; }
  function pai(p, mode, mt){ return { mode:mode, montant:mt, recu:mt, rendu:0, pourboire:0, ts:p.ts, qui:p.qui }; }
  function memeChose(a, b){ return ['carte','especes'].every(function(m){ return part(a,m)===part(b,m) && pourb(a,m)===pourb(b,m); }); }
  /* '12,5' → 1250 ; vide → 0 ; illisible → null */
  function lit(txt){ txt = String(txt==null?'':txt).replace(/\s|€/g,'').replace(',','.');
    if(!txt) return 0; return /^\d{1,6}(\.\d{0,2})?$/.test(txt) ? Math.round(parseFloat(txt)*100) : null; }

  /* Dernière correction de chaque ticket. Ignorée si elle ne retombe pas sur le total du ticket. */
  function applique(ventes, journal){
    var c = {};
    (journal||[]).forEach(function(j){ if(j.type==='paiement_corrige' && Array.isArray(j.paiements) && (!c[j.detail] || j.ts >= c[j.detail].ts)) c[j.detail] = j; });
    return ventes.map(function(v){ var j = c[v.no];
      if(!j || somme(j.paiements) !== somme(v.paiements)) return v;
      var n = {}; for(var k in v) n[k] = v[k];
      n.paiements = j.paiements; n.corrige = 1; return n; });
  }
  function somme(ps){ return (ps||[]).reduce(function(s,p){ return s + p.montant; }, 0); }

  var pur = { enPlus:enPlus, supprimes:supprimes, doubles:doubles, doublon:doublon, repartit:repartit, memeChose:memeChose, lit:lit, applique:applique, part:part, pourb:pourb, aCorriger:aCorriger };
  if(typeof module !== 'undefined' && module.exports){ module.exports = pur; return; }

  /* ───────── textes : les 4 langues de la caisse ───────── */
  var X = {
   fr:{ deja:'Table déjà encaissée', le:'encaissée à', meme:'C’est la même addition, revenue à l’écran. Ne fais pas payer le client une deuxième fois.',
        peut:'Mêmes plats, même table, aujourd’hui. Est-ce la même addition ?', plus:'Plats en plus, pas encore payés :', plusAide:'Le reste de l’addition est déjà payé.',
        paie:'Cette table a aussi un nouveau paiement : appelle Bastien avant d’aller plus loin.',
        lib:'Libérer la table, sans encaisser', retour:'Retour à la table', qq:'Nouveaux clients : encaisser', qq2:'Encaisser quand même', libere:'Table libérée, rien d’encaissé',
        lib2:'C’est la même : libérer la table', garder:'Garder seulement ces plats', resteA:'Reste à payer', remettre:'Remettre', occupee:'Table occupée : choisis un autre moment', ailleurs:'Déjà encaissée sur une autre tablette', bouge:'Table déplacée ou fermée sur une autre tablette : rien n’est encaissé', change:'La table vient de changer sur une autre tablette : vérifie le montant', pris:'Déjà pris sur l’autre tablette', finir:'Termine l’addition là-bas', verif:'Vérification…', dbl:'Encaissée deux fois ?', dblA:'Si c’est la même addition, annule le ticket en trop, sur une seule tablette.', ecran:'À l’écran maintenant',
        corr:'Corriger', titre:'Corriger le paiement', enr:'Enregistré', dev:'Devient', deux:'Les deux', pcarte:'Part payée en carte', pb:'Pourboire', ok:'Valider la correction', fait:'Paiement corrigé', marque:'corrigé', faux:'Montant à vérifier' },
   es:{ deja:'Mesa ya cobrada', le:'cobrada a las', meme:'Es la misma cuenta, que ha vuelto a la pantalla. No cobres al cliente por segunda vez.',
        peut:'Mismos platos, misma mesa, hoy. ¿Es la misma cuenta?', plus:'Platos de más, sin pagar todavía:', plusAide:'El resto de la cuenta ya está pagado.',
        paie:'Esta mesa también tiene un pago nuevo: avisa a Bastien antes de seguir.',
        lib:'Liberar la mesa, sin cobrar', retour:'Volver a la mesa', qq:'Clientes nuevos: cobrar', qq2:'Cobrar de todos modos', libere:'Mesa liberada, nada cobrado',
        lib2:'Es la misma: liberar la mesa', garder:'Dejar solo estos platos', resteA:'Queda por pagar', remettre:'Restaurar', occupee:'Mesa ocupada: hazlo más tarde', ailleurs:'Ya cobrada en otra tableta', bouge:'Mesa movida o cerrada en otra tableta: no se ha cobrado nada', change:'La mesa acaba de cambiar en otra tableta: revisa el importe', pris:'Ya cobrado en la otra tableta', finir:'Termina la cuenta allí', verif:'Comprobando…', dbl:'¿Cobrada dos veces?', dblA:'Si es la misma cuenta, anula el ticket que sobra, en una sola tableta.', ecran:'Ahora en pantalla',
        corr:'Corregir', titre:'Corregir el pago', enr:'Registrado', dev:'Pasa a ser', deux:'Los dos', pcarte:'Parte pagada con tarjeta', pb:'Propina', ok:'Aceptar la corrección', fait:'Pago corregido', marque:'corregido', faux:'Importe a revisar' },
   pt:{ deja:'Mesa já cobrada', le:'cobrada às', meme:'É a mesma conta, que voltou ao ecrã. Não cobres ao cliente uma segunda vez.',
        peut:'Mesmos pratos, mesma mesa, hoje. É a mesma conta?', plus:'Pratos a mais, ainda por pagar:', plusAide:'O resto da conta já está pago.',
        paie:'Esta mesa também tem um pagamento novo: avisa o Bastien antes de continuar.',
        lib:'Libertar a mesa, sem cobrar', retour:'Voltar à mesa', qq:'Clientes novos: cobrar', qq2:'Cobrar mesmo assim', libere:'Mesa libertada, nada cobrado',
        lib2:'É a mesma: libertar a mesa', garder:'Deixar só estes pratos', resteA:'Falta pagar', remettre:'Repor', occupee:'Mesa ocupada: faz mais tarde', ailleurs:'Já cobrada noutro tablet', bouge:'Mesa mudada ou fechada noutro tablet: nada foi cobrado', change:'A mesa acabou de mudar noutro tablet: verifica o valor', pris:'Já recebido no outro tablet', finir:'Termina a conta lá', verif:'A verificar…', dbl:'Cobrada duas vezes?', dblA:'Se for a mesma conta, anula o ticket a mais, num só tablet.', ecran:'Agora no ecrã',
        corr:'Corrigir', titre:'Corrigir o pagamento', enr:'Registado', dev:'Passa a', deux:'Os dois', pcarte:'Parte paga com cartão', pb:'Gorjeta', ok:'Confirmar a correção', fait:'Pagamento corrigido', marque:'corrigido', faux:'Valor a verificar' },
   ar:{ deja:'تم تحصيل هذه الطاولة', le:'تم التحصيل في', meme:'هذا هو الحساب نفسه عاد إلى الشاشة. لا تجعل الزبون يدفع مرة ثانية.',
        peut:'نفس الأطباق ونفس الطاولة اليوم. هل هو الحساب نفسه؟', plus:'أطباق إضافية لم تُدفع بعد:', plusAide:'باقي الحساب مدفوع.',
        paie:'على هذه الطاولة دفعة جديدة أيضًا: اتصل بباستيان قبل المتابعة.',
        lib:'إخلاء الطاولة دون تحصيل', retour:'العودة إلى الطاولة', qq:'زبائن جدد: تحصيل', qq2:'التحصيل رغم ذلك', libere:'أُخليت الطاولة دون تحصيل',
        lib2:'هو نفسه: إخلاء الطاولة', garder:'إبقاء هذه الأطباق فقط', resteA:'الباقي للدفع', remettre:'استرجاع', occupee:'الطاولة مشغولة: أعد المحاولة لاحقًا', ailleurs:'تم تحصيلها على جهاز آخر', bouge:'نُقلت الطاولة أو أُغلقت على جهاز آخر: لم يُحصَّل شيء', change:'تغيّرت الطاولة للتو على جهاز آخر: تحقّق من المبلغ', pris:'دُفع على الجهاز الآخر', finir:'أكمل الحساب هناك', verif:'جارٍ التحقّق…', dbl:'حُصّلت مرتين؟', dblA:'إذا كان الحساب نفسه فألغِ التذكرة الزائدة على جهاز واحد فقط.', ecran:'على الشاشة الآن',
        corr:'تصحيح', titre:'تصحيح الدفع', enr:'المسجَّل', dev:'يصبح', deux:'الاثنان', pcarte:'الجزء المدفوع بالبطاقة', pb:'البقشيش', ok:'تأكيد التصحيح', fait:'تم تصحيح الدفع', marque:'مصحَّح', faux:'تحقّق من المبلغ' }
  };
  function x(k){ return (X[g.LG] || X.fr)[k]; }
  if(typeof g.ventesValides !== 'function' || g.ventesValides.__sur) return;

  var t = g.t, esc = g.esc, eur = g.eur, el = g.el;
  function moi(){ return g.MOI ? g.MOI.nom : ''; }
  function ouvre(h){ el('pan').innerHTML = '<div class="grab"></div>' + h; el('sheet').classList.add('on'); }
  function dit(ps){ /* « Carte 36,90 € + Espèces 75,00 € · pourboire 5,00 € » */
    var b = ['acompte','carte','especes'].filter(function(m){ return part(ps,m); }).map(function(m){ return t(m==='carte'?'carte_b':m)+' '+eur(part(ps,m)); }).join(' + ');
    return b + (pourb(ps) ? ' · ' + x('pb').toLowerCase() + ' ' + eur(pourb(ps)) : ''); }

  /* ───────── lecture : la correction s'applique partout où le Z compte ───────── */
  var origV = g.ventesValides;
  g.ventesValides = function(){ return applique(origV(), g.S.journal); };
  g.ventesValides.__sur = true;

  var origN = g.notesZ;
  g.notesZ = function(){
    var L = origN(), LARG = g.LARG, c = [], d = [];
    g.S.journal.forEach(function(j){ if(j.type==='paiement_corrige') c.push(j); if(j.type==='doublon_evite') d.push(j); });
    var dd = doubles(ventesConnues());
    if(!c.length && !d.length && !dd.length) return L;
    function bloc(titre, lst, txt){ if(!lst.length) return; L.push(titre);
      lst.forEach(function(j){ g.coupe(txt(j), LARG-4).forEach(function(s,i){ L.push((i?'    ':'  ')+s); }); }); }
    function court(ps){ return ['carte','especes'].filter(function(m){ return part(ps,m); }).map(function(m){ return (m==='carte'?'carte ':'especes ')+g.eurNu(part(ps,m)); }).join(' + ') + (pourb(ps)?' (pourb. '+g.eurNu(pourb(ps))+')':''); }
    bloc('Paiements corriges :', c, function(j){ return g.hhmm(j.ts)+' '+(j.table||'')+' '+(j.qui||'')+' : '+j.detail+' '+court(j.avant)+' > '+court(j.paiements); });
    bloc('Tables deja encaissees, liberees :', d, function(j){ return g.hhmm(j.ts)+' '+(j.table||'')+' '+(j.qui||'')+' : deja sur '+j.detail+' ('+g.eurNu(j.total||0)+')'; });
    bloc('A VERIFIER, table encaissee 2 fois ? :', dd, function(vs){ return vs[0].table+' : '+vs.map(function(v){ return g.hhmm(v.ts)+' '+v.no+' '+g.eurNu(v.total); }).join(' / '); });
    L.push(g.sep('=')); return L;
  };

  /* ───────── 1. avant d'encaisser ───────── */
  var COMPTE = 0, PAVE = null;
  var D = null, OUVERT = 0;                      /* la question affichée, et depuis quand */
  var PASSE = null;                              /* table pour laquelle on vient de dire « encaisser quand même » */
  var ATTENTE = 0, LAISSE = false;               /* relecture en cours (numéro), clic à laisser passer */
  var COMMUN = null;                             /* dernier état LU au relais ; jamais recopié dans S */
  /* Lecture seule : la garde regarde l'état du relais sans y toucher et sans toucher à S ni à la synchro de la
     caisse (forcer syncApplique() ferait passer pour envoyé ce qui ne l'est pas encore). */
  function lit_relais(){
    if(!g.SYNC_OK) return null;
    var lecture = fetch(g.SYNC_URL + '/sync/etat', { cache:'no-store' }).then(function(r){ return r.json(); })
      .then(function(E){ COMMUN = E && Array.isArray(E.ventes) && (g.S.syncGen === undefined || E.gen === g.S.syncGen) ? E : null; })
      .catch(function(){ COMMUN = null; });
    return Promise.race([lecture, new Promise(function(r){ setTimeout(r, 1500); })]);
  }
  /* Ventes valides connues ici OU au relais ; un ticket annulé d'un côté l'est des deux. */
  function ventesConnues(){
    var j = g.S.journal.concat((COMMUN && COMMUN.journal) || []), ann = {}, par = {};
    j.forEach(function(q){ if(q.type==='ticket_annule') ann[q.detail] = 1; });
    ((COMMUN && COMMUN.ventes) || []).concat(g.S.ventes).forEach(function(v){ if(!ann[v.no]) par[v.no] = v; });
    return applique(Object.keys(par).map(function(n){ return par[n]; }).sort(function(a,b){ return a.ts - b.ts; }), j);
  }
  function cherche(tb){
    var ouv = tb.tsOuvert || tb.ts, j = g.S.journal.concat((COMMUN && COMMUN.journal) || []), suites = {};
    /* Plats gardés puis payés à part : leur ticket compte aussi pour la table d'origine. */
    j.forEach(function(q){ if(q.type==='doublon_evite' && !q.tout && q.copie && (q.copie.tsOuvert || q.copie.ts) === ouv) suites[q.ts] = 1; });
    var v = ventesConnues().map(function(q){ if(!suites[q.ouvertA]) return q; var n = {}; for(var k in q) n[k] = q[k]; n.ouvertA = ouv; return n; });
    var der = v.reduce(function(m,q){ return q.ouvertA === ouv ? Math.max(m, q.ts) : m; }, 0);
    return doublon(tb, g.payantes(tb), v, g.jourService, Date.now(), supprimes(g.S.journal, tb.ref, ouv, der));
  }
  /* L'autre tablette a pris un paiement que celle-ci n'a pas encore reçu (la synchro l'apporte
     d'habitude en 2,5 s, mais peut l'oublier si cette tablette a travaillé entre-temps). Rend le montant, ou 0. */
  function paiementAilleurs(tb){
    var r = COMMUN && COMMUN.tables && COMMUN.tables[tb.ref]; if(!r || r.ts !== tb.ts || !((r.mod||0) > (tb.mod||0))) return 0;
    var ici = {}; (tb.paiements||[]).forEach(function(p){ ici[p.ts + '|' + p.montant] = 1; });
    return (r.paiements||[]).reduce(function(a,p){ return a + (ici[p.ts + '|' + p.montant] ? 0 : p.montant); }, 0);
  }
  function verifie(b, mode, sel, montant){
    /* PAVE : la table pour laquelle le pavé a été ouvert. La synchro peut l'avoir retirée depuis : on le dira. */
    var tb0 = g.S.tables[g.TREF];
    var ouvre1 = b.dataset.paie || b.id==='mAcompte'; if(ouvre1) PAVE = null;
    if(tb0 && ouvre1) PAVE = { ref:g.TREF, ouv:tb0.tsOuvert || tb0.ts };
    if(!tb0 && !PAVE) return;
    var ref = tb0 ? g.TREF : PAVE.ref, ouv = tb0 ? (tb0.tsOuvert || tb0.ts) : PAVE.ouv, champ = el('mtRegl'), mt = champ && champ.value, n = ++COMPTE;
    function suite(){
      if(ATTENTE !== n) return;                  /* on a touché autre chose entre-temps */
      ATTENTE = 0;
      var tb = g.S.tables[ref];
      if(!tb || g.TREF !== ref){
        var paye = ventesConnues().some(function(v){ return v.ouvertA === ouv; });
        g.fermerFeuille(); if(!g.TREF || !g.S.tables[g.TREF]) g.aller('plan');
        g.PHXtoast(x(paye ? 'ailleurs' : 'bouge')); return; }
      if(champ && g.ADD.mode === 'montant' && el('mtRegl')) el('mtRegl').value = mt;     /* le montant tapé survit à un redessin */
      if(garde(mode)) return;
      var pris = paiementAilleurs(tb);
      if(pris || montant > g.resteTable(ref)){ g.fermerFeuille(); g.renderAdd(); g.PHXtoast(pris ? x('pris') + ' : ' + eur(pris) + '. ' + x('finir') : x('change')); return; }
      var c = b.isConnected ? b : document.querySelector(sel);
      if(c && !c.disabled){ LAISSE = true; try{ c.click(); } finally { LAISSE = false; } }
    }
    ATTENTE = n;
    var p = lit_relais(); if(!p){ suite(); return; }
    setTimeout(function(){ if(ATTENTE === n) g.PHXtoast(x('verif')); }, 300);
    p.then(suite, suite);
  }
  function garde(mode){
    var tb = g.S.tables[g.TREF]; if(!tb || PASSE === tb.ref) return false;
    var d = cherche(tb);
    if(!d || (d.genre==='peutetre' && tb.dejaVu === d.vente.no)) return false;
    /* Garder n'a de sens que s'il reste quelque chose à payer après les nouveaux paiements. */
    var duPlus = 0; d.plus.forEach(function(p){ tb.lignes.forEach(function(l){ if(l.id===p.id && !l.offert) duPlus += l.pu * p.qte; }); });
    d.gardable = !d.neufs.length || d.neufs.reduce(function(a,p){ return a + p.montant; }, 0) < duPlus;
    D = d; D.ref = tb.ref; D.mode = mode; OUVERT = Date.now();
    var v = d.vente, ici = g.sousTotal(tb) - (tb.remise||0), sur = d.genre==='sur';
    var h = '<h2>'+(sur ? '⚠ '+esc(x('deja')) : esc(x('deja'))+' ?')+'</h2>'
      + '<div class="hero"><b>'+eur(d.total)+'</b><span>'+esc(v.table)+' · '+esc(x('le'))+' '+g.hhmm(v.ts)+' · '+esc(v.encaisse||'')+'</span></div>'
      + (d.total === v.total ? '<div class="sub">'+esc(dit(v.paiements))+'</div>' : '');
    if(ici !== d.total) h += '<div class="sub">'+esc(x('ecran'))+' : '+eur(ici)+'</div>';
    function bouton(act, txt, or){ return '<button class="go'+(or?'':' sec')+'" data-sur="'+act+'">'+esc(x(txt))+'</button>'; }
    var gros = 'color:var(--ink);font-size:16px';
    if(d.plus.length && d.gardable) h += '<div class="lab">'+esc(x('plus'))+'</div><div class="sub" style="'+gros+'">'+d.plus.map(function(p){ return p.qte+'× '+esc(p.nom); }).join('<br>')+'</div><div class="sub">'+esc(x('plusAide'))+'</div>'
      + bouton('garder','garder',1) + bouton('retour','retour') + bouton('encaisse','qq2');
    else if(!d.liberable) h += '<div class="sub" style="'+gros+'">'+esc(x('paie'))+'</div>' + bouton('retour','retour',1) + bouton('encaisse','qq2');
    else if(sur) h += '<div class="sub" style="'+gros+'">'+esc(x('meme'))+'</div>' + bouton('libere','lib',1) + bouton('retour','retour') + bouton('encaisse','qq2');
    /* Cas incertain : le geste sans risque est le bouton doré. */
    else h += '<div class="sub" style="'+gros+'">'+esc(x('peut'))+'</div>' + bouton('encaisse','qq',1) + bouton('libere','lib2') + bouton('retour','retour');
    ouvre(h); return true;
  }
  /* Vieille copie dont l'ancien paiement couvre tout : Espèces et Carte sont grisés, on donne un bouton. */
  var origA = g.renderAdd;
  g.renderAdd = function(){
    origA.apply(this, arguments);
    var tb = g.S.tables[g.TREF]; if(!tb || g.resteTable(tb.ref) > 0 || !(tb.paiements||[]).length) return;
    var d = cherche(tb); if(!d || d.genre !== 'sur') return;
    el('addCorps').insertAdjacentHTML('afterbegin', '<button class="go" data-sur="voir" style="margin-bottom:12px">⚠ '+esc(x('deja'))+'</button>');
  };
  function traite(tout){
    var d = D; D = null; var tb = d && g.S.tables[d.ref]; if(!tb){ g.fermerFeuille(); return; }
    /* La table a pu bouger pendant la question (autre tablette) : on revérifie. */
    var n = cherche(tb), pareil = n && n.vente.no === d.vente.no && JSON.stringify(n.plus) === JSON.stringify(d.plus) && n.neufs.length === d.neufs.length;
    if(!pareil || tout !== n.liberable){ g.fermerFeuille(); g.PHXtoast(x('faux')); g.renderAdd(); return; }
    var now = Date.now(), copie = JSON.parse(JSON.stringify(tb));
    /* Trace complète : la table telle qu'elle était. « Remettre » s'en sert. */
    g.S.journal.push({ ts:now, qui:moi(), type:'doublon_evite', table:tb.ref, detail:n.vente.no, montant:0, total:g.sousTotal(tb)-(tb.remise||0), tout:tout, copie:copie });
    /* Seuls les bons d'avant la vente sont clos : ceux de vrais nouveaux clients restent en cuisine. */
    g.S.tickets.forEach(function(k){ if(k.table===tb.ref && !k.fait && k.ts <= n.vente.ts) k.fait = true; }); g.majBadge();
    if(tout){
      delete g.S.tables[tb.ref]; g.TREF = null;
      g.sauve(); g.fermerFeuille(); g.aller('plan'); g.PHXtoast(x('libere')); return;
    }
    var q = {}; n.plus.forEach(function(p){ q[p.id] = p.qte; });
    tb.lignes = tb.lignes.filter(function(l){ return q[l.id] || q[l.sous] || q[l.lie]; });
    var part1 = {}; tb.lignes.forEach(function(l){ if(q[l.id]){ part1[l.id] = q[l.id] / l.qte; l.qte = q[l.id]; } });
    tb.lignes.forEach(function(l){ var f = part1[l.sous] || part1[l.lie]; if(f && !q[l.id]) l.qte = Math.max(1, Math.round(l.qte * f)); });
    tb.paiements = n.neufs; tb.remise = 0; tb.remiseMotif = ''; delete tb.club; tb.ts = tb.tsOuvert = tb.mod = now;
    g.sauve(); g.fermerFeuille(); g.ADD = { mode:'tout', sel:{}, parts:0, base:0, partsPayees:0 }; g.renderAdd();
    g.PHXtoast(x('resteA') + ' : ' + eur(g.resteTable(tb.ref)));
  }
  function liberees(){
    var remis = {}; g.S.journal.forEach(function(j){ if(j.type==='doublon_remis') remis[j.detail] = 1; });
    return g.S.journal.filter(function(j){ return j.type==='doublon_evite' && j.tout && j.copie && !remis[String(j.ts)]; });
  }
  function remet(ts){
    var j = liberees().filter(function(q){ return String(q.ts) === ts; })[0]; if(!j) return;
    if(g.S.tables[j.table]){ g.PHXtoast(x('occupee')); return; }
    var tb = JSON.parse(JSON.stringify(j.copie)); tb.tsOuvert = tb.tsOuvert || tb.ts; tb.ts = tb.mod = Date.now();
    g.S.tables[j.table] = tb;
    g.S.journal.push({ ts:Date.now(), qui:moi(), type:'doublon_remis', table:j.table, detail:ts, montant:0 });
    g.sauve(); g.renderJour(); g.PHXtoast(j.table + ' ✓');
  }

  /* ───────── 2. après : corriger le paiement ───────── */
  var C = null;                                  /* { no, v, choix:'carte'|'especes'|'deux', carte, pb, pbC, pbE } */
  function feuilleCorriger(no){
    var v = g.ventesValides().filter(function(q){ return q.no===no; })[0]; if(!v) return;
    var c = part(v.paiements,'carte'), e = part(v.paiements,'especes');
    var pc = pourb(v.paiements,'carte'), pe = pourb(v.paiements,'especes');
    function m(n){ return n ? g.eurNu(n) : ''; }
    C = { no:no, v:v, choix: c&&e ? 'deux' : c ? 'carte' : 'especes', carte: c&&e ? m(c) : '', pb:m(pc+pe), pbC:m(pc), pbE:m(pe) };
    dessine();
  }
  function bt(attr, val, on, txt){ return '<button class="opt'+(on?' on':'')+'" '+attr+'="'+val+'" aria-pressed="'+!!on+'" style="min-height:44px">'+esc(txt)+'</button>'; }
  function dessine(){
    var v = C.v, h = '<h2>'+esc(x('titre'))+'</h2><div class="sub">'+g.hhmm(v.ts)+' · '+esc(v.table)+' · '+eur(aCorriger(v.paiements))+'</div>'
      + '<div class="lab">'+esc(x('enr'))+'</div><div class="sub">'+esc(dit(v.paiements))+'</div>'
      + '<div class="lab">'+esc(x('dev'))+'</div><div class="opts">'
      + bt('data-surch','carte',C.choix==='carte',t('carte_b')) + bt('data-surch','especes',C.choix==='especes',t('especes')) + bt('data-surch','deux',C.choix==='deux',x('deux')) + '</div>';
    function champ(id, txt, val){ return '<div class="lab">'+esc(txt)+'</div><input class="inp" id="'+id+'" inputmode="decimal" placeholder="0,00" value="'+esc(val)+'" style="font-size:20px;text-align:right">'; }
    if(C.choix==='deux') h += champ('surCarte', x('pcarte'), C.carte) + champ('surPbC', x('pb')+' · '+t('carte_b'), C.pbC) + champ('surPbE', x('pb')+' · '+t('especes'), C.pbE);
    else h += champ('surPb', x('pb'), C.pb);
    h += '<div class="tot-l gd" style="margin-top:12px"><span id="surApres" role="status"></span></div>'
      + '<button class="go" id="surOk">'+esc(x('ok'))+'</button><button class="go sec" id="annProd">'+esc(t('annuler'))+'</button>';
    ouvre(h); apercu();
  }
  function calcule(){
    var tot = aCorriger(C.v.paiements), ps = C.v.paiements;
    if(C.choix==='deux'){
      var c = lit(C.carte), a = lit(C.pbC), b = lit(C.pbE);
      return c===null || a===null || b===null || c<=0 || c>=tot ? null : repartit(ps, c, a, b); }
    var pb = lit(C.pb); if(pb===null) return null;
    return C.choix==='carte' ? repartit(ps, tot, pb, 0) : repartit(ps, 0, 0, pb);
  }
  /* Passer d'un moyen à deux (ou l'inverse) garde le pourboire déjà tapé. */
  function choisit(n){
    var v = C.choix; if(n===v) return;
    if(v==='deux'){ var s = (lit(C.pbC)||0) + (lit(C.pbE)||0); C.pb = s ? g.eurNu(s) : ''; }
    else if(n==='deux' && (lit(C.pbC)||0) + (lit(C.pbE)||0) !== lit(C.pb)){ C.pbC = v==='carte' ? C.pb : ''; C.pbE = v==='carte' ? '' : C.pb; }
    C.choix = n; dessine();
  }
  function apercu(){
    var n = calcule(), ok = el('surOk'); if(!ok) return;
    el('surApres').textContent = n ? dit(n) : x('faux');
    ok.disabled = !n || memeChose(n, C.v.paiements);
  }
  function valide(){
    var n = C && calcule(); if(!n) return;
    /* Ticket annulé ou déjà corrigé ailleurs pendant la saisie : on repart de l'état du moment. */
    var v = g.ventesValides().filter(function(q){ return q.no===C.no; })[0];
    if(!v || !memeChose(v.paiements, C.v.paiements)){ g.PHXtoast(x('faux')); g.fermerFeuille(); g.renderJour(); C = null; return; }
    if(memeChose(n, v.paiements)) return;
    g.S.journal.push({ ts:Date.now(), qui:moi(), type:'paiement_corrige', table:v.table, detail:v.no, montant:0, avant:v.paiements, paiements:n });
    C = null; g.sauve(); g.fermerFeuille(); g.renderJour(); g.PHXtoast(x('fait'));
  }

  /* « Encaisser quand même » ne vaut que pour la feuille ouverte juste après. */
  var origF = g.fermerFeuille;
  g.fermerFeuille = function(){ PASSE = null; return origF.apply(this, arguments); };

  var RELU = false, origJ = g.renderJour;
  g.renderJour = function(){
    origJ.apply(this, arguments);
    var haut = '', corps = el('jourCorps');
    /* Journée relit le relais : le signal apparaît même si cette tablette n'a pas encore reçu l'autre vente. */
    var vus = doubles(ventesConnues()), cleD = JSON.stringify(vus.map(function(a){ return a.map(function(v){ return v.no; }); }));
    if(!RELU){ var p = lit_relais(); if(p) p.then(function(){
      if(g.VUE==='jour' && JSON.stringify(doubles(ventesConnues()).map(function(a){ return a.map(function(v){ return v.no; }); })) !== cleD){ RELU = true; try{ g.renderJour(); } finally { RELU = false; } } }); }
    vus.forEach(function(vs){
      haut += '<div class="blocz" style="border-color:var(--alert)"><h4>⚠ '+esc(x('dbl'))+'</h4>'
        + vs.map(function(v){ return '<div class="zl"><span>'+esc(v.table)+' · '+g.hhmm(v.ts)+'</span><b>'+eur(v.total)+'</b></div>'; }).join('')
        + '<div class="sub">'+esc(x('dblA'))+'</div></div>'; });
    var lib = liberees(); if(lib.length) haut += '<div class="blocz"><h4>'+esc(x('libere'))+'</h4>' + lib.map(function(j){
      return '<div class="zl"><span>'+g.hhmm(j.ts)+' · '+esc(j.table)+' · '+esc(j.qui||'')+'</span><b>'+eur(j.total)+'</b><button class="x" data-surrem="'+j.ts+'" style="margin-inline-start:8px">'+esc(x('remettre'))+'</button></div>'; }).join('') + '</div>';
    var hero = corps.querySelector('.hero'); if(haut && hero) hero.insertAdjacentHTML('afterend', haut);
    var par = {}; g.ventesValides().forEach(function(v){ par[v.no] = v; });
    [].forEach.call(el('jourCorps').querySelectorAll('[data-tann]'), function(b){
      var v = par[b.dataset.tann]; if(!v || !aCorriger(v.paiements)) return;
      var n = document.createElement('button'); n.className = 'x'; n.dataset.surcor = v.no; n.style.marginInlineStart = '8px'; n.textContent = x('corr');
      b.parentNode.insertBefore(n, b);
      if(v.corrige) b.parentNode.querySelector('span').appendChild(document.createTextNode(' · ' + x('marque')));
    });
  };

  document.addEventListener('click', function(ev){
    var b = ev.target.closest && ev.target.closest('button'); if(!b || b.disabled) return;
    var d = b.dataset, pris = true;
    if(LAISSE) return;
    var etape = d.paie ? [d.paie, '[data-paie="'+d.paie+'"]'] : b.id==='mAcompte' ? ['acompte', '#mAcompte']
      : d.okesp ? [g.MODE_PAIE, '[data-okesp]', +d.okesp] : d.okpb ? [g.MODE_PAIE, '[data-okpb]', +d.okpb] : d.okcar ? ['carte', '[data-okcar]', +d.okcar] : b.id==='acOk' ? ['acompte', '#acOk'] : null;
    if(etape && ATTENTE) ;                                          /* relecture en cours : un seul appui compte */
    else if(d.sur==='voir') garde('carte');
    else if(d.sur && Date.now() - OUVERT < 600) ;                   /* double appui : ignoré */
    else if(etape) verifie(b, etape[0], etape[1], etape[2] || 0);
    else if(d.sur==='libere') traite(true);
    else if(d.sur==='garder') traite(false);
    else if(d.sur==='retour'){ D = null; g.fermerFeuille(); g.aller('table'); }
    else if(d.sur==='encaisse'){ var tb = D && g.S.tables[D.ref], m = D && D.mode, peut = D && D.genre==='peutetre';
      if(tb && peut){ tb.dejaVu = D.vente.no; g.sauve(); }
      D = null; g.fermerFeuille(); if(tb && !peut) PASSE = tb.ref;
      var o = tb && document.querySelector(m==='acompte' ? '#mAcompte' : '[data-paie="'+m+'"]'); if(o){ LAISSE = true; try{ o.click(); } finally { LAISSE = false; } } }
    else if(d.surcor) feuilleCorriger(d.surcor);
    else if(d.surrem) remet(d.surrem);
    else if(d.surch && C) choisit(d.surch);
    else if(b.id==='surOk') valide();
    else { pris = false; ATTENTE = 0; if(d.ref || d.v || b.id==='btnAddition' || b.id==='annProd' || b.id==='btnBack') PASSE = null; }
    if(pris){ ev.stopPropagation(); ev.preventDefault(); }
  }, true);
  document.addEventListener('input', function(ev){
    if(!C) return;
    if(ev.target.id==='surCarte'){ C.carte = ev.target.value; apercu(); }
    if(ev.target.id==='surPb'){ C.pb = ev.target.value; apercu(); }
    if(ev.target.id==='surPbC'){ C.pbC = ev.target.value; apercu(); }
    if(ev.target.id==='surPbE'){ C.pbE = ev.target.value; apercu(); }
  });
  g.EncaissementSur = pur;
})(typeof window !== 'undefined' ? window : this);
