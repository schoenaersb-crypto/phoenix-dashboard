/* DONNÉES D'EXEMPLE — prix fictifs, uniquement pour montrer la page sans le QG relié.
   Ne jamais lire ces chiffres comme de vrais prix Makro ni comme de vrais grammages. */
window.EXEMPLE_COUT = {
  makro: { articles: [
    { code: 'EX1', article: 'EXEMPLE BOEUF FILET', format: '1 KILO', prix: 20, premier: 19, derniere: '2026-11-01' },
    { code: 'EX2', article: 'EXEMPLE SAUCE 1L', format: '1 BRIK', prix: 8, premier: 8, derniere: '2026-11-01' },
    { code: 'EX3', article: 'EXEMPLE POMMES DE TERRE 5KG', format: '1 SACO', prix: 5, premier: 5, derniere: '2026-11-01' },
    { code: 'EX4', article: 'EXEMPLE SALADE 300G', format: '1 BOLSA', prix: 3, premier: 3, derniere: '2026-11-01' },
    { code: 'EX5', article: 'EXEMPLE HUITRES 24PZ/CJ', format: '1 CAJA', prix: 24, premier: 24, derniere: '2026-11-01' }
  ] },
  carte: [
    { id: 'ex_plat', nom: 'Plat d\'exemple', cat: 'Plats', prix: 22 },
    { id: 'ex_entree', nom: 'Entrée d\'exemple', cat: 'Entrées froides', prix: 14 }
  ],
  fiches: [
    { plat: 'ex_plat', portions: 1, lignes: [
      { code: 'EX1', qte: 200, unite: 'g', perte: 10 },
      { code: 'EX2', qte: 50, unite: 'ml', perte: 0 },
      { code: 'EX3', qte: 250, unite: 'g', perte: 15 }
    ] }
  ]
};
