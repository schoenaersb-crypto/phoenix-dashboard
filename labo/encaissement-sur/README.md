# Labo — Encaissement sûr : pas de table payée deux fois, paiement corrigeable (15/12/2026)

**Idée de départ** : Square POS 7.36, notes du 3/12/2026 — rouvrir une addition payée et retirer le moyen de
paiement d'origine (https://squareup.com/es/ca/release-notes/release-notes-2026-12-03).

**Le défaut, reproduit ici avec le vrai relais et deux tablettes** : une tablette perd le wifi, l'autre encaisse la table ; quand
la première revient, elle renvoie sa vieille copie et la table déjà payée réapparaît, sans avertissement. On peut
l'encaisser une deuxième fois.

## Ce que fait le prototype (`encaissement.js`, chargé après `caisse.html`, qui n'est pas modifiée)
1. **Avant d'encaisser** — à l'appui sur Espèces, Carte ou Acompte, puis encore à la validation, après avoir relu l'état du relais
   (lecture seule, 1,5 s au plus, « Vérification… » affiché si c'est long) :
   - même heure d'ouverture au millième qu'une vente de la journée → « ⚠ Table déjà encaissée », avec heure, montant, moyen :
     **Libérer la table, sans encaisser** ; s'il y a des plats ajoutés depuis, ils sont nommés et le bouton devient **Garder seulement ces plats** ;
   - même table, mêmes plats, même jour de service (coupure 5 h) → une question ; le bouton doré est « Nouveaux clients : encaisser ».
   Si l'autre tablette vient de prendre un paiement, ou si le montant dépasse le reste à payer, rien n'est encaissé : la caisse demande de vérifier.
   Rien ne se libère tout seul, un double appui est ignoré, et une table libérée se **remet** depuis Journée (copie complète au journal).
2. **Après** : **Corriger** à côté d'« Annuler » dans Journée ▸ Tickets du jour : Carte / Espèces / Les deux, et les pourboires.
   Le montant du ticket ne change jamais. La vente d'origine reste intacte : la correction est une ligne ajoutée au journal
   (`paiement_corrige`, avec l'avant et l'après), lue par `ventesValides()`. Acomptes jamais touchés.
3. **Dernier filet** : deux ventes d'une même table (une tablette hors ligne, ou deux validations à la même seconde) ne peuvent pas être
   empêchées ; elles sont signalées en haut de Journée et en bas du Z, pour annuler le ticket en trop.
Corrections et tables libérées sont imprimées en bas du Z : qui, quand, quel ticket.

## Limites
- Correction possible avant le Z seulement. La ligne du ticket dans l'onglet « Ventes caisse » garde le premier moyen de paiement
  (écrite à l'encaissement par le moteur) ; c'est le Z qui porte les bons montants.
- **Défaut existant de la synchro, avec ou sans ce script** : après une coupure de wifi, une vente peut ne jamais arriver à l'autre tablette
  si toutes les deux ont travaillé entre-temps ; elle manquerait alors au Z, et le signal de double ne se verrait que sur la tablette qui a vendu. Avant le Z,
  comparer le total des deux tablettes ; s'ils diffèrent, ne pas clôturer et prévenir Bastien.
- « Garder seulement ces plats » n'a pas de bouton « Remettre » (la copie reste au journal), et n'est pas proposé si un nouveau paiement couvre déjà ces plats.
- Pas reconnues : une table fusionnée dans une autre puis revenue ; une table payée avant le Z qui revient après le Z.
- Si de nouveaux clients sont déjà installés quand la vieille copie revient, elle remplace leur commande : défaut de la synchro, pas réparé ici.
- Les tablettes doivent être à la même heure (à quelques minutes près, un plat recommandé juste après le paiement peut passer pour payé).
- C'est un filet. La cause est dans la synchro de `caisse.html` : après un envoi raté, `syncPousse()` remet `SYNC_OMBRE = null`, donc tout est
  renvoyé comme neuf (`mod` = maintenant) et le relais accepte une table plus récente que sa « pierre tombale » ; et `SYNCV = j.v` fait croire à la
  tablette qu'elle est à jour. Réparation à étudier à part (non écrite, non testée ici).
- Le contrôle des anomalies (`labo/anomalies-caisse`) lit les ventes brutes : il ne voit pas les paiements corrigés.

## Branchement (agent Évolution, si Bastien accepte)
Recopier la garde dans les traitements de `data-paie`, `mAcompte`, `data-okesp`, `data-okpb`, `acOk` ; « Corriger », « Remettre » et le signal dans
`renderJour()` ; la lecture dans `ventesValides()` ; les notes dans `notesZ()`. À faire hors service.

## Tests (aucun appel ne sort, données fictives)
- `node labo/encaissement-sur/test-encaissement.js` — calculs et cas limites.
- `python3 labo/encaissement-sur/e2e-encaissement.py` — parcours dans la vraie caisse, FR/ES/PT/AR (les langues de la caisse), 390 px, 320 px sombre.
- `python3 labo/encaissement-sur/e2e-deux-tablettes.py` — vrai relais, deux tablettes, coupure de wifi ; `SANS=1` : témoin sans le script.

Coût : 0 €.

## Intégré dans la caisse (15/12/2026, PR #47)
Ce script est recopié tel quel à la fin de `caisse.html` (bloc « LABO INTÉGRÉ »). Le modifier ici, puis recopier le bloc : le test `tests/test-caisse-labos.js` du kit privé vérifie que les deux copies sont identiques. Le témoin `SANS=1` n’a plus de sens sur la caisse à jour : il faut le lancer sur une caisse d’avant le 15/12.
