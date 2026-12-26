# Labo — Coût de revient par plat (prototype du 04/12/2026)

**Idée** : savoir ce que coûte vraiment chaque plat avec les prix d'achat réels, comme la fonction « coût de revient
des livraisons jusqu'au food cost de chaque plat » ajoutée par la caisse Last.app le 11/11/2026
(https://www.last.app/en/product/actualizaciones, entrée du 11 nov. 2026).
Chez nous, les prix d'achat existent déjà : le QG lit chaque confirmation Makro (onglet `Makro_Prix`,
copie locale `phx_village` → `makro.articles`) ; la carte et ses prix sont dans `caisse.html` (`var D`).
Il manquait le lien entre les deux : la fiche recette. L'onglet « Fiches stock » du classeur existe, mais il est vide
(en-tête seulement : `Plat (nom caisse Agora) | Article | Quantite par portion | Note`) — c'est aussi ce qui bloque
le chantier accepté « Déduire le stock des ventes par produit » (a1f3c9e702).

**Ce que fait la page** (`index.html`, lecture seule, rien n'est envoyé) :
- choisir un plat de la carte de la caisse (boissons exclues ; « prix libre » signalé, avec un champ prix de référence) ;
- ajouter les articles Makro (recherche), taper le grammage d'une portion, la perte (parures, cuisson) et, pour une
  sauce ou un fond, le nombre de portions de la recette ;
- voir tout de suite : coût d'une portion, coût matière en % du prix HT (TVA de la caisse, 10 % par défaut),
  marge brute, et ce que le plat a pris depuis les premiers prix Makro connus ;
- comparer au repère choisi par Bastien (30 % proposé, réglable — ce n'est pas une norme) ;
- télécharger les fiches au format exact de l'onglet « Fiches stock » (quantité brute par portion, perte comprise).

**Autres fournisseurs (26/12/2026)** : « Article d'un autre fournisseur » enregistre à la main un achat hors Makro
(GM Cash, Belgiumfoods…) : nom, fournisseur, prix HT, contenu et unité. Même article et même fournisseur = prix mis à
jour, premier prix gardé pour voir la hausse. Gardé sur le téléphone (`phx_cout_articles`), jamais en exemple. Un
article utilisé dans une fiche ne se supprime pas.

**Règles tenues** : un article dont le contenu ne se lit pas sûrement (fourchette de poids hors prix au kilo, sachets,
pièces « 5/6 », contenu absent) est compté en colis et tout le résultat passe « à confirmer » ; une unité impossible
(grammes d'huîtres), une quantité, une perte, des portions ou un prix illisibles rendent la fiche « incomplète » ;
seules les fiches complètes et sans doute se téléchargent, les autres sont nommées avec la raison ; prix Makro à 0 €
refusé ; premier prix inconnu → « — ». Sans QG relié : données d'exemple fictives, bandeau, rien gardé ni téléchargé.
La saisie n'est jamais redessinée pendant la frappe. Fiches gardées sur le téléphone (`phx_fiches_cout`).

**Tests**
```
node labo/cout-revient/test-cout.js       # 144 vérifications (37 libellés Makro réels, calculs, refus, export, 176 fiches < 200 ms)
python3 labo/cout-revient/e2e-cout.py     # 75 vérifications (iPhone 13, 320 px sombre, stockage bloqué, caisse injoignable, injection, export CSV)
MAKRO=<catalogue réel>.json python3 labo/cout-revient/e2e-cout.py   # même parcours sur le vrai catalogue Makro (non publié)
```
`capture-cout.png` est faite avec les prix de TEST du fichier e2e (30 €/kg, 250 g) : ce ne sont ni de vrais prix ni de vrais grammages.

**Résultat sur les vraies données** (catalogue Makro des 3 commandes du 22/10, 28/10 et 11/11/2026, 74 articles ; vraie carte de la caisse) :
- 68 articles sur 74 (92 %) convertis seuls en prix au kilo, au litre ou à la pièce ; 6 comptés en colis et signalés
  (safran « 4SB 0,4G », poireaux « 5/6 UDS », lait concentré « 900 » sans unité, pain burger, pousses de pois, poches à douille) ;
- une hausse réelle remonte seule dans le coût des plats : Béarnaise Knorr 1 L de 10,70 € (22/10) à 11,70 € (11/11), +9,3 % ;
- 7 produits de la caisse sont à prix libre : Plateau de fromages, Sélection de viande en suggestion, Bœuf Black Angus et les 4 « hors carte » ; ils demandent un prix de référence ;
- une fiche de 2 ingrédients se fait en 5 gestes ; le calcul de toute la carte (176 fiches × 8 lignes) prend moins de 200 ms.
Aucun coût matière réel n'est encore calculé : il faut les grammages de Clément.

**Pour l'adopter** : lien depuis QG ▸ pôle Cuisine/Achats ; Clément ou Bastien remplit d'abord les 10 plats les plus
vendus ; puis le moteur écrit les fiches téléchargées dans « Fiches stock » (au lieu d'un fichier) pour que le chantier
stock (a1f3c9e702) puisse déduire les sorties, et le rapport hebdo du lundi ajoute le coût matière des plats vendus.
