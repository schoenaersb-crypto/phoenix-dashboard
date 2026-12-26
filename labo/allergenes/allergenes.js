/* Registre des allergènes — calculs purs (navigateur et Node).
   Idée reprise du jeu de données ouvert menuella/food-safety (codes d'allergènes en plusieurs langues) ; textes et code écrits ici.
   Règle : un plat n'est annoncé au client que si quelqu'un de la cuisine l'a confirmé en entier. Sinon : « demandez-nous ». */
(function (racine) {
  'use strict';
  var LANGUES = { fr: 'Français', es: 'Español', en: 'English', nl: 'Nederlands', de: 'Deutsch', it: 'Italiano' };
  /* Ordre de l'annexe II du règlement (UE) 1169/2011 : le numéro imprimé est la position dans cette liste. */
  var LISTE = [
    ['gluten', 'Céréales contenant du gluten', 'Cereales con gluten', 'Cereals containing gluten', 'Glutenbevattende granen', 'Glutenhaltiges Getreide', 'Cereali contenenti glutine'],
    ['crustaces', 'Crustacés', 'Crustáceos', 'Crustaceans', 'Schaaldieren', 'Krebstiere', 'Crostacei'],
    ['oeufs', 'Œufs', 'Huevos', 'Eggs', 'Eieren', 'Eier', 'Uova'],
    ['poissons', 'Poissons', 'Pescado', 'Fish', 'Vis', 'Fisch', 'Pesce'],
    ['arachides', 'Arachides', 'Cacahuetes', 'Peanuts', 'Pinda\'s', 'Erdnüsse', 'Arachidi'],
    ['soja', 'Soja', 'Soja', 'Soybeans', 'Soja', 'Sojabohnen', 'Soia'],
    ['lait', 'Lait (y compris lactose)', 'Leche (incluida la lactosa)', 'Milk (including lactose)', 'Melk (inclusief lactose)', 'Milch (einschließlich Laktose)', 'Latte (incluso lattosio)'],
    ['coque', 'Fruits à coque', 'Frutos de cáscara', 'Tree nuts', 'Noten', 'Schalenfrüchte', 'Frutta a guscio'],
    ['celeri', 'Céleri', 'Apio', 'Celery', 'Selderij', 'Sellerie', 'Sedano'],
    ['moutarde', 'Moutarde', 'Mostaza', 'Mustard', 'Mosterd', 'Senf', 'Senape'],
    ['sesame', 'Graines de sésame', 'Granos de sésamo', 'Sesame seeds', 'Sesamzaad', 'Sesamsamen', 'Semi di sesamo'],
    ['sulfites', 'Sulfites', 'Sulfitos', 'Sulphites', 'Sulfiet', 'Sulfite', 'Solfiti'],
    ['lupin', 'Lupin', 'Altramuces', 'Lupin', 'Lupine', 'Lupinen', 'Lupini'],
    ['mollusques', 'Mollusques', 'Moluscos', 'Molluscs', 'Weekdieren', 'Weichtiere', 'Molluschi']
  ];
  var ORDRE_LG = ['fr', 'es', 'en', 'nl', 'de', 'it'];
  var TXT = {
    titre: { fr: 'Allergènes', es: 'Alérgenos', en: 'Allergens', nl: 'Allergenen', de: 'Allergene', it: 'Allergeni' },
    demander: { fr: 'Demandez à notre équipe', es: 'Consulte a nuestro equipo', en: 'Please ask our team', nl: 'Vraag het aan ons team', de: 'Bitte fragen Sie unser Team', it: 'Chiedete al nostro personale' },
    aucun: { fr: 'Aucun des 14', es: 'Ninguno de los 14', en: 'None of the 14', nl: 'Geen van de 14', de: 'Keines der 14', it: 'Nessuno dei 14' },
    note: {
      fr: 'Allergie ou intolérance ? Dites-le avant de commander. Tout est préparé dans une même cuisine : des traces ne peuvent pas être exclues.',
      es: '¿Alergia o intolerancia? Díganoslo antes de pedir. Todo se prepara en una misma cocina: no se pueden excluir trazas.',
      en: 'Allergy or intolerance? Tell us before you order. Everything is prepared in one kitchen: traces cannot be ruled out.',
      nl: 'Allergie of intolerantie? Meld het vóór u bestelt. Alles wordt in één keuken bereid: sporen zijn niet uit te sluiten.',
      de: 'Allergie oder Unverträglichkeit? Sagen Sie es uns vor der Bestellung. Alles wird in einer Küche zubereitet: Spuren sind nicht auszuschließen.',
      it: 'Allergia o intolleranza? Ditecelo prima di ordinare. Tutto è preparato in un\'unica cucina: non si possono escludere tracce.' }
  };
  /* Rayons de la caisse, traduits pour la fiche : es, en, nl, de, it. Un rayon inconnu garde son nom français. */
  var RAYONS = {
    'Entrées froides': ['Entrantes fríos', 'Cold starters', 'Koude voorgerechten', 'Kalte Vorspeisen', 'Antipasti freddi'],
    'Entrées chaudes': ['Entrantes calientes', 'Hot starters', 'Warme voorgerechten', 'Warme Vorspeisen', 'Antipasti caldi'],
    'Salades': ['Ensaladas', 'Salads', 'Salades', 'Salate', 'Insalate'],
    'Plats': ['Platos principales', 'Main courses', 'Hoofdgerechten', 'Hauptgerichte', 'Secondi'],
    'Pâtes Maison': ['Pasta casera', 'Homemade pasta', 'Huisgemaakte pasta', 'Hausgemachte Pasta', 'Pasta fatta in casa'],
    'Enfants': ['Niños', 'Children', 'Kinderen', 'Kinder', 'Bambini'],
    'Desserts': ['Postres', 'Desserts', 'Desserts', 'Desserts', 'Dolci'],
    'Viandes sur Pierre': ['Carnes a la piedra', 'Meat on the hot stone', 'Vlees op de steen', 'Fleisch vom heißen Stein', 'Carni alla pietra'],
    'Suppléments': ['Suplementos', 'Extras', 'Supplementen', 'Extras', 'Supplementi']
  };
  function nomRayon(cat, lg) { return lg !== 'fr' && RAYONS[cat] ? RAYONS[cat][ORDRE_LG.indexOf(lg) - 1] : cat; }
  var CODES = LISTE.map(function (l) { return l[0]; });
  function nomAllergene(code, lg) { var i = CODES.indexOf(code); return i < 0 ? '' : LISTE[i][ORDRE_LG.indexOf(lg) + 1]; }
  function numero(code) { return CODES.indexOf(code) + 1; }
  function nomPlat(p, lg) { return lg !== 'fr' && p.tr && (p.tr[lg] || ((lg === 'de' || lg === 'it') && p.tr.en)) || p.nom; }
  /* Ce qui, s'il change, oblige à reconfirmer : nom et description du plat. */
  function empreinte(p) { var s = p.nom + '|' + (p.desc || ''), h = 5381; for (var i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h.toString(36); }
  /* Plats fixes seulement : lunch, menus et hors carte changent trop souvent pour être imprimés. */
  function platsFixes(d) {
    var ex = { Lunch: 1, Menus: 1, 'Hors carte': 1 }, o = d.ordre || [];
    return d.produits.filter(function (p) { return !p.cache && p.dest !== 'bar' && !ex[p.cat]; })
      .map(function (p, i) { return [p, i]; })
      .sort(function (a, b) { return o.indexOf(a[0].cat) - o.indexOf(b[0].cat) || a[1] - b[1]; }).map(function (x) { return x[0]; });
  }
  function propose(p) { return (p.alg || []).filter(function (c) { return CODES.indexOf(c) >= 0; }); }
  /* → { etat: 'confirme'|'change'|'aconfirmer', alg:[codes], par, le } */
  function etat(p, reg) {
    var r = reg && reg[p.id];
    if (!r || !Array.isArray(r.alg)) return { etat: 'aconfirmer', alg: propose(p) };
    var alg = CODES.filter(function (c) { return r.alg.indexOf(c) >= 0; });
    return { etat: r.ok !== true ? 'aconfirmer' : r.sig !== empreinte(p) ? 'change' : 'confirme', alg: alg, par: r.par || '', le: r.le || '' };
  }
  function confirmer(reg, p, alg, par, jour) {
    if (!String(par || '').trim()) return { ok: false, erreur: 'prénom manquant' };
    var n = {}; Object.keys(reg || {}).forEach(function (k) { n[k] = reg[k]; });
    n[p.id] = { ok: true, alg: CODES.filter(function (c) { return alg.indexOf(c) >= 0; }), par: String(par).trim().slice(0, 30), le: jour, sig: empreinte(p) };
    return { ok: true, reg: n };
  }
  /* Lignes de la fiche client. Un plat non confirmé n'affiche jamais ce qui est seulement supposé. */
  function lignesFiche(d, reg, lg) {
    return platsFixes(d).map(function (p) {
      var e = etat(p, reg), sur = e.etat === 'confirme';
      return { cat: nomRayon(p.cat, lg), nom: nomPlat(p, lg), sur: sur, numeros: sur ? e.alg.map(numero) : [], texte: !sur ? TXT.demander[lg] : e.alg.length ? e.alg.map(numero).join(' · ') : TXT.aucun[lg] };
    });
  }
  var api = { LANGUES: LANGUES, LISTE: LISTE, CODES: CODES, TXT: TXT, nomAllergene: nomAllergene, numero: numero, nomPlat: nomPlat, nomRayon: nomRayon, empreinte: empreinte,
    platsFixes: platsFixes, propose: propose, etat: etat, confirmer: confirmer, lignesFiche: lignesFiche };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else racine.Allergenes = api;
})(this);
