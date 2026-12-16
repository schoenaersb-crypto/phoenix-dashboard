/* Labo 08/12/2026 — Montants arrondis en un appui sur le pavé de règlement.
   Idée de départ : Square POS, notes de version du 3/12/2026 (montants de
   pourboire suggérés). Les vraies ventes de la caisse (15/11 → 8/12) montrent
   que les clients du Phoenix ne donnent pas un pourcentage : 12 pourboires
   sur 13 arrondissent le paiement à un multiple de 5 € (ex. fictif :
   58,40 → 60). Les boutons actuels (+1 / +2 / +5 €) n'en couvrent que 2 :
   pour les autres, la salle tape le montant au pavé.

   Ce fichier ne montre RIEN au client et n'ajoute rien à l'addition :
   il propose seulement, sur l'écran du serveur, les 3 multiples de 5 €
   au-dessus du total (+ le multiple de 50 € suivant), ajoutés à la suite des
   boutons existants (sur téléphone, jusqu'à une ligne de boutons en plus).
   Un montant qui ferait un pourboire plus grand que l'addition n'est jamais
   proposé. Un appui remplit le pavé comme si on l'avait tapé ; Valider
   reste un geste à part.

   Branchement (prototype) : ce script se charge APRÈS caisse.html et
   enveloppe dessineEspeces() ; il réutilise le bouton data-esp déjà géré
   par la caisse. Sans ce script la caisse est inchangée. */
(function(g){
  'use strict';
  var LIB = { fr:'Arrondi', es:'Redondeo', pt:'Arredondar', ar:'تقريب' };
  var AV  = { fr:'Pourboire plus grand que l’addition : vérifie le montant',
              es:'Propina mayor que la cuenta: revisa el importe',
              pt:'Gorjeta maior que a conta: verifica o valor',
              ar:'البقشيش أكبر من الحساب: تحقّق من المبلغ' };

  /* mt en centimes (entier > 0). Renvoie des centimes, croissants, sans doublon,
     tous strictement au-dessus de mt. deja = montants déjà proposés par la caisse. */
  function montants(mt, deja){
    mt = Math.round(+mt);
    if(!(mt > 0) || !isFinite(mt) || mt > 10000000) return [];
    var out = [], base = Math.floor(mt / 500) * 500 + 500;
    for(var i = 0; i < 3; i++) out.push(base + 500 * i);
    var m50 = Math.floor(mt / 5000) * 5000 + 5000;
    if(out.indexOf(m50) < 0) out.push(m50);
    var d = (deja || []).map(function(x){ return Math.round(+x); });
    return out.filter(function(v){ return d.indexOf(v) < 0 && !tropGrand(mt, v); });
  }

  /* recu et mt en centimes : true si le pourboire (ou le rendu) dépasse l'addition. */
  function tropGrand(mt, recu){ return mt > 0 && recu > 0 && (recu - mt) > mt; }

  function lib(lg, tab){ return tab[lg] || tab.fr; }

  function brancher(win){
    win = win || g;
    if(typeof win.dessineEspeces !== 'function' || win.dessineEspeces.__arrondi) return false;
    var orig = win.dessineEspeces;
    var nouv = function(mt){
      orig.apply(this, arguments);
      try{
        var doc = win.document, pan = doc.getElementById('pan'); if(!pan) return;
        var pave = pan.querySelector('.pave'); if(!pave) return;
        var deja = [].map.call(pan.querySelectorAll('[data-esp]'), function(b){ return Math.round(parseFloat(b.dataset.esp) * 100); });
        var lg = win.LG || 'fr', vals = montants(mt, deja);
        var rang = pan.querySelector('[data-esp]'); rang = rang && rang.parentNode;
        if(vals.length && rang){
          vals.forEach(function(v){
            var bt = doc.createElement('button');
            bt.className = 'opt arrondi'; bt.dataset.esp = (v / 100).toFixed(2); bt.dataset.arr = '1';
            bt.setAttribute('aria-label', lib(lg, LIB) + ' ' + (v / 100).toFixed(2).replace('.', ',') + ' €');
            bt.title = lib(lg, LIB);
            bt.textContent = (v / 100).toFixed(2).replace('.', ',') + ' €';
            rang.appendChild(bt);
          });
        }
        var s = win.CAISSE_SAISIE ? Math.round(parseFloat(String(win.CAISSE_SAISIE).replace(',', '.')) * 100) : 0;
        /* Carte : ce qui dépasse est un pourboire → alerte sous le pavé.
           Espèces : ce qui dépasse est d'abord de la monnaie à rendre → pas d'alerte générale,
           seulement juste au-dessus du bouton « Pourboire … rien à rendre ». */
        if(tropGrand(mt, s)){
          var a = doc.createElement('div');
          a.className = 'arrondi-alerte'; a.setAttribute('role', 'status');
          a.style.cssText = 'color:var(--alert,#E0803A);font-weight:700;margin-top:8px';
          a.textContent = '⚠ ' + lib(lg, AV);
          if(win.MODE_PAIE === 'carte') pave.parentNode.insertBefore(a, pave);
          else {
            var pb = pan.querySelectorAll('[data-okpb]'); pb = pb[pb.length - 1];
            if(pb) pb.parentNode.insertBefore(a, pb);
          }
        }
      }catch(e){ /* le prototype ne doit jamais casser le règlement */ }
    };
    nouv.__arrondi = true;
    win.dessineEspeces = nouv;
    return true;
  }

  var api = { montants: montants, tropGrand: tropGrand, brancher: brancher, LIB: LIB, AV: AV };
  if(typeof module !== 'undefined' && module.exports) module.exports = api;
  else { g.PHXarrondi = api; brancher(g); }
})(typeof window !== 'undefined' ? window : this);
