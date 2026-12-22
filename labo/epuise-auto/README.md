# Labo — Les « épuisés » reviennent en vente au jour suivant (22/12/2026)

**Idée de départ** : Square permet de fixer l'heure à laquelle un article épuisé redevient disponible
(notes de version du 24/09/2026 : https://squareup.com/us/en/release-notes/release-notes-september-24th).

**Le problème chez nous** : dans `caisse.html`, « Épuisé ce soir » et « Il en reste N » (Dispo du jour,
Mode gérant) ne s'effacent qu'à la **clôture Z** (`etatNeuf()`). Or la journée de caisse reste souvent
ouverte plusieurs jours. Dans l'onglet « Ventes caisse » (15/11 → 18/12/2026, calcul fait hors dépôt,
aucun montant publié ici) : **sur 21 jours avec des ventes, 19 ont eu lieu dans une journée de caisse
ouverte un jour précédent** ; la journée ouverte le 17/11 n'a été clôturée que le 06/12. Un plat épuisé
un soir restait donc refusé les jours suivants tant que personne ne pensait à le remettre « Dispo ».
Le témoin (`SANS=1`) le reproduit : le lendemain, la caisse refuse encore de vendre le plat.

**Le prototype** (`epuise-auto.js`, se charge après la caisse, sans la modifier) :
- note sur l'appareil, dès le geste, le jour de service (coupure 5 h, `jourService()` de la caisse) de chaque
  épuisé ou compteur (`localStorage` `phx_epuise_vu`) ;
- au jour de service suivant (vérifié à l'ouverture, au retour sur l'appli et toutes les 30 s), le remet en
  vente avec **le même geste que le bouton « Dispo »** : retrait de `S.rupture`, ligne « dispo (nouveau jour) »
  au journal signée « Caisse (auto) », `sauve()` → partagé par le relais avec l'autre tablette ;
- avec deux tablettes, **ne lève rien avant d'avoir relu le relais** depuis l'ouverture ou le retour sur l'appli
  (sinon une tablette rallumée avec sa vieille copie effaçait l'épuisé marqué entre-temps sur l'autre : trouvé
  par le juge, reproduit puis corrigé) ; un épuisé reçu de l'autre tablette est daté dès sa réception ;
- message court : « Nouveau jour : 1 produit épuisé remis en vente » (FR/ES/PT/AR, langues de la caisse ; EN/NL prévus) ;
- n'efface **jamais** un épuisé vu pour la première fois aujourd'hui ; mémoire illisible, date du futur ou
  stockage bloqué : rien n'est effacé (sens sûr : au pire il reste épuisé, comme aujourd'hui) ;
- ne redessine rien pendant une saisie.
Pour un produit arrêté plusieurs jours : « Masqué de la caisse » (Mode gérant), inchangé.

**Gain** : un plat épuisé un soir revient en vente dès le service suivant (risque présent 19 jours de vente sur 21),
sans geste « Dispo » à penser chaque matin. Limite : une tablette qui n'a vu l'épuisé que le lendemain le garde
un jour de plus si l'autre reste éteinte (sens sûr). L'onglet « Ventes caisse » ne garde pas les épuisés :
la fréquence réelle des ruptures n'est pas mesurable d'ici.

## Branchement (pour l'agent Évolution, si Bastien accepte)
Recopier le script à la fin de `caisse.html` (bloc « LABO INTÉGRÉ », comme `arrondi.js`), ou dater
l'épuisé directement dans `S.rupture`. Il enveloppe `sauve()`, `syncApplique()` et `syncFetch()` (appelées par leur nom
global) : avant de renommer l'une d'elles, mettre ce script à jour.

## Tests
- `node labo/epuise-auto/test-epuise.js` — le calcul seul (15 vérifications, aucune donnée réelle).
- `python3 labo/epuise-auto/e2e-epuise.py` — parcours réel dans `caisse.html`, horloge et fuseau de Madrid
  fixés, aucun appel ne sort (36 vérifications) : vrai geste Dispo du jour, refus de vente le soir même,
  23 h 30 et 4 h 59 inchangés, 5 h 01 levé par l'horloge du script, vente de nouveau possible, compteur,
  tablette rallumée le lendemain, saisie en cours intacte, ES/PT/AR à 390 px, 320 px sombre, stockage bloqué,
  script chargé deux fois, **deux tablettes avec le vrai Phoenix Relais** (levée partagée, pas de retour
  5 s plus tard, nouvel épuisé de l'autre tablette jamais effacé) et **script inclus dans la page servie par le relais**
  (tablette rallumée avec sa vieille copie : l'épuisé du jour marqué ailleurs reste épuisé ; ce test est rouge si l'on
  retire le garde « relais relu »). `SANS=1 DEUX=0` : témoin sans le script (le plat reste refusé le lendemain).
- Juge neuf : 1 bloquant (vieille copie d'une tablette rallumée) + 3 corrections (écran carte non redessiné,
  journal signé par le serveur connecté, journée du relais différente) → corrigés ; verdict utile / sans bug bloquant / conforme.
- Kit privé complet vert sur la branche, et caisse + relais verts avec le script inclus dans la page.

Coût : 0 €.
