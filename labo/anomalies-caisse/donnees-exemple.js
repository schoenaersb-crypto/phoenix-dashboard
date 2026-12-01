/* Données d'EXEMPLE, fictives : plats « Plat A… », serveurs « Serveur A/B »,
   montants en CENTIMES comme dans la caisse (phx_caisse_v2). Elles reproduisent
   les défauts relevés dans la vraie caisse au 01/12/2026 : journée jamais
   clôturée, ticket enregistré deux fois, suppressions « Test » pendant le
   service, gros offert, prix monté à la main. Dates calculées par rapport à
   aujourd'hui pour que l'exemple reste parlant. */
(function(racine){
  function exemple(maintenant){
    maintenant = maintenant || Date.now();
    var J = 86400000, h = 3600000, m = 60000;
    var debut = maintenant - 5*J;                       // journée ouverte il y a 5 jours
    function jourIso(t){ return racine.PHXAnomalies ? racine.PHXAnomalies.jourService(t) : new Date(t).toISOString().slice(0,10); }
    var jour = jourIso(debut);
    var t1 = debut + 20*m, t2 = t1 + 23*1000;
    var lignesT6 = [{nom:'Plat A',qte:2,pu:4000},{nom:'Entrée A',qte:1,pu:1200},{nom:'Boisson A',qte:2,pu:300},{nom:'Boisson B',qte:1,pu:280}];
    var ventes = [
      { no:'INT-A-001', ts:t1, jour:jour, table:'T6', serveur:'Serveur A', total:10080, lignes:lignesT6, paiements:[{mode:'carte',montant:10080}] },
      { no:'INT-A-002', ts:t2, jour:jour, table:'T6', serveur:'Serveur A', total:10080, lignes:lignesT6, paiements:[{mode:'carte',montant:10080}] },
      { no:'INT-A-003', ts:debut + 2*J + 2*h, jour:jour, table:'T2', serveur:'Serveur A', total:7000,
        lignes:[{nom:'Plat B',qte:2,pu:3000},{nom:'Boisson A',qte:2,pu:500}], paiements:[{mode:'especes',montant:7000}] },
      { no:'INT-A-004', ts:debut + 4*J + 3*h, jour:jour, table:'T3', serveur:'Serveur B', total:9000,
        lignes:[{nom:'Plat C',qte:2,pu:4000},{nom:'Dessert A',qte:2,pu:500}], paiements:[{mode:'carte',montant:9000,pourboire:300}] }
    ];
    var journal = [];
    ['Plat B|3000','Boisson A|500','Plat C|4000','Boisson B|280'].forEach(function(x, i){
      var p = x.split('|');
      journal.push({ ts:debut + 2*J + i*m, qui:'Serveur A', type:'annulation', table:'T2', detail:'1× '+p[0]+' — '+(i===1?'Tezt':'Test'), montant:+p[1] });
    });
    journal.push({ ts:debut + 3*J, qui:'Serveur B', type:'annulation', table:'T7', detail:'1× Entrée A — Erreur de saisie', montant:1200 });
    journal.push({ ts:debut + 3*J + 5*m, qui:'Serveur A', type:'offert', table:'T7', detail:'1× Plat A — Geste commercial', montant:4000 });
    journal.push({ ts:debut + 3*J + 9*m, qui:'Serveur A', type:'prix_ligne', table:'T7', detail:'1× Entrée B 12,00 → 15,00 — Prix carte', montant:-300 });
    return { ventes:ventes, journal:journal, ouvertA:debut, jour:jour, unite:'centimes' };
  }
  racine.PHXExempleAnomalies = exemple;
  if(typeof module !== 'undefined' && module.exports) module.exports = exemple;
})(typeof window !== 'undefined' ? window : this);
