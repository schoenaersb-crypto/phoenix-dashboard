/* Labo — Coût de revient par plat (prototype du 04/12/2026).
   Lecture seule : ne modifie ni la caisse, ni le classeur.
   Entrées : le catalogue Makro du QG (VILLAGE.makro.articles : code, article, format, prix, premier, derniere)
   et la carte de la caisse (D.produits : id, nom, cat, prix TTC, tva éventuelle, 10 % par défaut comme la caisse).
   Fonctionne dans le navigateur (window.CoutRevient) et dans node (module.exports). */
(function (racine) {
  'use strict';

  function num(v) {
    if (typeof v === 'number') return isFinite(v) ? v : NaN;
    var s = String(v == null ? '' : v).trim().replace(/\s/g, '').replace(/€/g, '');
    if (!s) return NaN;
    if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
    return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : NaN;
  }
  function arrondi(n, d) { var k = Math.pow(10, d == null ? 2 : d); return Math.round(n * k) / k; }

  /* Unité de base d'un article Makro : kg, l ou piece si on sait la déduire, sinon « unite » (le colis tel quel).
     Règles, dans l'ordre :
     1. Format « 1 KILO » : le prix est au kilo.
     2. Dans le nom : N x M g/kg/ml/cl/l (ex. 125GX8, 12X100GR, 10X80G) → quantité totale.
     3. Dans le nom : une seule quantité avec unité (600GR, 2,5KG, 12K, 1.5L, 70CL, 300ML).
        Deux quantités différentes (ex. « 4SB 0,4G ») ou une fourchette (2,8-3,3KG sans format KILO) → à vérifier.
     4. Dans le nom : N PZ (ex. 24PZ/CJ) → pièces ; Format « 1 PIEZA » → pièce.
     Le nombre en tête du Format (« 6 PACK », « 5 CAJA ») multiplie la quantité, comme le moteur (vlgMakroQte_). */
  var RX_UNITE = /(\d+(?:[.,]\d+)?)\s*(KG|K|GRS?|G|ML|CL|LT?)(?![A-Z0-9])/g;
  function contenu(article) {
    /* Article saisi à la main (autre fournisseur) : le contenu est déclaré, on ne devine rien. */
    if (article.manuel) {
      var d = article.unite === 'piece' ? { base: 'piece', qte: num(article.contenu) } : versBase(num(article.contenu), article.unite);
      return d && d.qte > 0 ? { base: d.base, qte: d.qte, sur: 'saisie' } : { base: 'unite', qte: 0, sur: 'saisie' };
    }
    var a = ' ' + String(article.article || '').toUpperCase().replace(/\s+/g, ' ') + ' ';
    var fmt = String(article.format || '').toUpperCase().trim();
    var mult = (fmt.match(/^(\d+(?:[.,]\d+)?)/) || [0, '1'])[1];
    mult = num(mult) || 1;
    var mot = fmt.replace(/^\d+(?:[.,]\d+)?\s*/, '');
    if (mot === 'KILO' || mot === 'KILOS' || mot === 'KG') return { base: 'kg', qte: mult, sur: 'format' };
    if (mot === 'LITRO' || mot === 'LITROS') return { base: 'l', qte: mult, sur: 'format' };
    /* N x M */
    if (/\d+\s*(SB|SOB|SOBRES?|BOLSITAS?)\b/.test(a)) return { base: 'unite', qte: mult, sur: 'format', doute: 'sachets dans le nom : compter en colis (' + (fmt || '?') + ')' };
    var nx = a.match(/(\d+(?:[.,]\d+)?)\s*(KG|K|GRS?|G|ML|CL|LT?)\s*X\s*(\d+)(?![\d.,])/) ||
             a.match(/(\d+)\s*X\s*(\d+(?:[.,]\d+)?)\s*(KG|K|GRS?|G|ML|CL|LT?)(?![0-9])/);
    if (nx) {
      var q, u;
      if (/^(KG|K|GRS?|G|ML|CL|LT?)$/.test(nx[2])) { q = num(nx[1]) * num(nx[3]); u = nx[2]; }
      else { q = num(nx[1]) * num(nx[2]); u = nx[3]; }
      var b0 = versBase(q, u); if (b0) return { base: b0.base, qte: b0.qte * mult, sur: 'nom' };
    }
    var trouves = [], m;
    RX_UNITE.lastIndex = 0;
    while ((m = RX_UNITE.exec(a))) {
      var avant = a.charAt(m.index - 1);
      if (avant === '-' || avant === '/') return { base: 'unite', qte: mult, sur: 'format', doute: 'fourchette de poids dans le nom' };
      if (/[A-Z0-9]/.test(avant) && !/[A-Z]/.test(avant)) continue;
      var b = versBase(num(m[1]), m[2]); if (b) trouves.push(b);
    }
    var diff = trouves.filter(function (t, i) { return trouves.findIndex(function (x) { return x.base === t.base && x.qte === t.qte; }) === i; });
    if (diff.length === 1) return { base: diff[0].base, qte: diff[0].qte * mult, sur: 'nom' };
    if (diff.length > 1) return { base: 'unite', qte: mult, sur: 'format', doute: 'plusieurs quantités dans le nom' };
    var pz = a.match(/(.)(\d+)\s*(PZ|UDS?|UNID)\b/);
    if (pz && (pz[1] === '/' || pz[1] === '-')) return { base: 'unite', qte: mult, sur: 'format', doute: 'nombre de pièces en fourchette : compter en colis (' + (fmt || '?') + ')' };
    if (pz) pz = [pz[0], pz[2]];
    if (pz && !/PZ\/KG/.test(a)) return { base: 'piece', qte: num(pz[1]) * mult, sur: 'nom' };
    if (mot === 'PIEZA' || mot === 'PIEZAS') return { base: 'piece', qte: mult, sur: 'format' };
    return { base: 'unite', qte: mult, sur: 'format', doute: 'contenu non indiqué : compter en colis (' + (fmt || '?') + ')' };
  }
  function versBase(q, u) {
    if (!(q > 0)) return null;
    u = String(u).toUpperCase();
    if (u === 'KG' || u === 'K') return { base: 'kg', qte: q };
    if (u === 'G' || u === 'GR' || u === 'GRS') return { base: 'kg', qte: q / 1000 };
    if (u === 'L' || u === 'LT') return { base: 'l', qte: q };
    if (u === 'CL') return { base: 'l', qte: q / 100 };
    if (u === 'ML') return { base: 'l', qte: q / 1000 };
    return null;
  }

  /* Prix par unité de base (HT), au dernier prix connu et au premier prix connu. */
  function prixArticle(article) {
    var c = contenu(article), p = num(article.prix), p0 = num(article.premier);
    if (!(p > 0) || !(c.qte > 0)) return { ok: false, raison: 'prix ou contenu illisible' };
    return {
      ok: true, code: String(article.code), article: String(article.article), base: c.base, contenu: c.qte,
      parBase: p / c.qte, premierParBase: p0 > 0 ? p0 / c.qte : null, doute: c.doute || '', format: String(article.format || ''),
      depuis: article.derniere || ''
    };
  }

  /* Quantité de recette → unité de base de l'article. Incompatible → null. */
  var UNITES = { g: ['kg', 0.001], kg: ['kg', 1], ml: ['l', 0.001], cl: ['l', 0.01], l: ['l', 1], piece: ['piece', 1], unite: ['unite', 1] };
  function quantiteBase(qte, unite, base) {
    var u = UNITES[unite]; if (!u) return null;
    if (u[0] !== base) return null;
    return qte * u[1];
  }

  /* Ajoute ou met à jour un article d'un autre fournisseur. Même nom et même fournisseur = nouveau prix,
     le premier prix connu est gardé pour montrer la hausse. Rend { ok, liste, erreur }. */
  function sansAccent(t) { return String(t || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' '); }
  function ajouterManuel(liste, o, jour) {
    var nom = String(o.article || '').trim().slice(0, 80), four = String(o.fournisseur || '').trim().slice(0, 40);
    var prix = num(o.prix), cont = num(o.contenu);
    if (!nom) return { ok: false, erreur: 'nom vide' };
    if (!four) return { ok: false, erreur: 'fournisseur vide' };
    if (!(prix > 0)) return { ok: false, erreur: 'prix illisible' };
    if (!(cont > 0)) return { ok: false, erreur: 'contenu illisible' };
    if (['g', 'kg', 'ml', 'cl', 'l', 'piece'].indexOf(o.unite) < 0) return { ok: false, erreur: 'unité inconnue' };
    var code = 'M:' + sansAccent(four) + ':' + sansAccent(nom), l = (liste || []).slice(), avant = null;
    l = l.filter(function (a) { if (a.code === code) { avant = a; return false; } return true; });
    /* contenu changé : l'ancien premier prix ne se compare plus au colis, on repart de zéro */
    var memeContenu = avant && num(avant.contenu) === cont && avant.unite === o.unite;
    l.push({ code: code, article: nom, fournisseur: four, prix: prix, premier: memeContenu ? avant.premier : prix, contenu: cont, unite: o.unite,
      format: four, derniere: jour || '', manuel: true });
    return { ok: true, liste: l, maj: !!avant };
  }

  function indexer(articles) {
    var ix = {};
    (articles || []).forEach(function (a) { if (a && a.code != null) ix[String(a.code)] = prixArticle(a); });
    return ix;
  }

  /* Fiche : { plat: id caisse, portions: N (la recette est pour N portions, 1 par défaut),
               lignes: [{ code, qte, unite: g|kg|ml|cl|l|piece|unite, perte: % (parures, cuisson ; 0 par défaut) }] }
     Une ligne illisible (article inconnu, unité incompatible, quantité vide) n'est JAMAIS comptée :
     la fiche passe « incomplète » et le pourcentage n'est pas affiché comme un vrai chiffre. */
  function calculer(fiche, ix, carte) {
    var produit = (carte || []).filter(function (p) { return p.id === fiche.plat; })[0];
    var portions = fiche.portions == null ? 1 : num(fiche.portions);
    var r = { plat: fiche.plat, nom: produit ? produit.nom : '', ok: true, erreurs: [], doutes: [], lignes: [], cout: 0, cout0: 0, sansPremier: false };
    if (!produit) { r.ok = false; r.erreurs.push('plat introuvable dans la carte de la caisse'); }
    if (!(portions > 0)) { r.ok = false; r.erreurs.push('nombre de portions illisible'); portions = 1; }
    (fiche.lignes || []).forEach(function (l, i) {
      var a = ix[String(l.code)], q = num(l.qte);
      var perte = (l.perte == null || String(l.perte).trim() === '') ? 0 : num(l.perte);
      var L = { n: i + 1, code: String(l.code), qte: q, unite: l.unite, perte: perte };
      if (!a || !a.ok) { L.erreur = 'article introuvable ou sans prix (code ' + l.code + ')'; }
      else if (!(q > 0)) { L.erreur = 'quantité vide'; }
      else if (!(perte >= 0)) { L.erreur = 'perte illisible'; }
      else if (perte >= 95) { L.erreur = 'perte impossible (' + perte + ' %)'; }
      else {
        var qb = quantiteBase(q, l.unite, a.base);
        if (qb == null) L.erreur = 'unité « ' + l.unite + ' » impossible pour cet article (vendu en ' + nomBase(a.base) + ')';
        else {
          var brut = qb / (1 - perte / 100) / portions;
          L.article = a.article; L.base = a.base; L.qteBase = brut;
          L.cout = brut * a.parBase;
          if (a.premierParBase == null) r.sansPremier = true; else L.cout0 = brut * a.premierParBase;
          if (a.doute) { L.doute = a.doute; r.doutes.push(a.article + ' : ' + a.doute); }
          r.cout += L.cout; r.cout0 += (L.cout0 || 0);
        }
      }
      if (L.erreur) { r.ok = false; r.erreurs.push('ligne ' + (i + 1) + ' : ' + L.erreur); }
      r.lignes.push(L);
    });
    if (!(fiche.lignes || []).length) { r.ok = false; r.erreurs.push('aucun ingrédient'); }
    if (produit) {
      var tva = num(produit.tva); if (!(tva >= 0)) tva = 10;
      r.prixTTC = num(produit.prix); r.tva = tva;
      if (!(r.prixTTC > 0) && fiche.prixRef != null && String(fiche.prixRef).trim() !== '') { r.prixTTC = num(fiche.prixRef); r.prixRef = true; }
      r.prixHT = r.prixTTC / (1 + tva / 100);
      if (!(r.prixTTC > 0)) { r.ok = false; r.erreurs.push(r.prixRef ? 'prix de référence illisible' : 'prix libre en caisse : saisis un prix de référence'); }
    }
    r.cout = arrondi(r.cout, 4); r.cout0 = arrondi(r.cout0, 4);
    if (r.ok) {
      r.pct = arrondi(100 * r.cout / r.prixHT, 1);
      r.marge = arrondi(r.prixHT - r.cout, 2);
      r.ecart = r.sansPremier ? null : arrondi(r.cout - r.cout0, 2);
    }
    /* Un doute (article compté en colis) rend le chiffre « à confirmer » : jamais présenté comme sûr. */
    r.fiable = r.ok && !r.doutes.length;
    return r;
  }
  function nomBase(b) { return { kg: 'kilos', l: 'litres', piece: 'pièces', unite: 'colis' }[b] || b; }

  /* Lignes au format de l'onglet « Fiches stock » : Plat (nom caisse) | Article | Quantite par portion | Note.
     Seules les fiches complètes et sans doute partent : une fiche à moitié juste sous-déduirait le stock en silence. */
  function versFichesStock(fiches, ix, carte) {
    var lignes = [], refusees = [];
    fiches.forEach(function (f) {
      if (!f || !(f.lignes || []).length) return;
      var r = calculer(f, ix, carte);
      if (!r.ok) { refusees.push({ nom: r.nom || ('plat ' + f.plat), raison: r.erreurs[0] }); return; }
      if (r.doutes.length) { refusees.push({ nom: r.nom, raison: 'à vérifier : ' + r.doutes[0] }); return; }
      r.lignes.forEach(function (L) {
        lignes.push([r.nom, L.article, arrondi(L.qteBase, 4), L.base + ' brut par portion (perte comprise) ; ' + (/^M:/.test(L.code) ? 'autre fournisseur, ' + L.code.split(':')[1] : 'code Makro ' + L.code) + (L.perte ? ' ; perte ' + String(L.perte).replace('.', ',') + ' %' : '')]);
      });
    });
    return { lignes: lignes, refusees: refusees };
  }

  /* Couleur d'un pourcentage par rapport au repère choisi par Bastien (réglable). */
  function niveau(pct, repere) {
    if (pct == null || !isFinite(pct)) return 'inconnu';
    if (pct <= repere) return 'ok';
    if (pct <= repere + 5) return 'surveiller';
    return 'haut';
  }

  var api = { num: num, contenu: contenu, prixArticle: prixArticle, indexer: indexer, ajouterManuel: ajouterManuel, calculer: calculer,
    versFichesStock: versFichesStock, niveau: niveau, quantiteBase: quantiteBase, nomBase: nomBase };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else racine.CoutRevient = api;
})(this);
