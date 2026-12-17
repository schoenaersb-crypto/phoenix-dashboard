# Labo — Montants arrondis en un appui au règlement (08/12/2026)

**Idée de départ** : Square POS propose des montants de pourboire suggérés (notes de version du
3/12/2026 : https://squareup.com/ca/en/release-notes/release-notes-2026-12-03).

**Ce que disent nos vraies ventes** (onglet « Ventes caisse », 65 tickets du 15/11 au 8/12/2026 ; calcul fait
hors dépôt, aucun montant réel publié ici) : 13 tickets ont un pourboire et **12 sur 13 arrondissent le paiement
à un multiple de 5 €** ; personne ne donne un pourcentage. Les boutons actuels du pavé (Compte juste, +1, +2,
+5 €) n'en couvrent que 2 sur 13 : pour 10 autres, la salle a tapé 27 touches. Une faute de frappe
(« 1100 » au lieu de « 110 ») enregistrerait aujourd'hui un pourboire de près de 1 000 € sans avertissement.

**Le prototype** (`arrondi.js`) n'affiche **rien au client** et ne change ni l'addition ni le ticket :
sur l'écran de règlement (carte ou espèces), il ajoute à la suite des boutons existants les 3 multiples de 5 €
au-dessus du montant + le multiple de 50 € suivant, sans répéter un bouton déjà présent et sans jamais
proposer un montant qui ferait un pourboire plus grand que l'addition (une note de 3,20 € n'a que « 5,00 € »).
Un appui remplit le pavé comme si on l'avait tapé ; **Valider reste un geste à part**. En carte, si le montant
saisi dépasse le double de l'addition, une alerte « vérifie le montant » s'affiche juste au-dessus du pavé (sans bloquer) ;
en espèces, ce qui dépasse est d'abord de la monnaie à rendre : l'alerte se place seulement juste au-dessus du
bouton « Pourboire · rien à rendre » (une faute de frappe « 1100 » y est donc signalée aussi).
Avec les arrondis, **12 pourboires réels sur 13 se saisissent en un appui** (au lieu de 2) : 10 appuis au lieu
de 27 touches sur la période. Le gain de temps est modeste ; l'apport principal est la saisie sans faute
et l'alerte contre un pourboire démesuré.

**Limite** : sur un téléphone de 640 px de haut, les arrondis ajoutent selon le total jusqu'à une ligne de boutons
(Valider jusqu'à ~45 px plus bas ; il dépassait déjà l'écran avant). Sur la tablette de la caisse (820×1180), Valider reste visible sans défiler.

Pourquoi pas de pourboire suggéré imprimé sur l'addition, comme Square : ce n'est pas l'usage avec la
clientèle locale et les données montrent que nos clients arrondissent d'eux-mêmes ; on aide la salle,
on ne pousse pas le client.

## Branchement (pour l'agent Évolution, si Bastien accepte)
Le prototype enveloppe `dessineEspeces()` de `caisse.html` et réutilise les boutons `data-esp` déjà gérés.
Pour l'intégrer pour de bon : ajouter la rangée directement dans `dessineEspeces()` (après les boutons
`data-esp` existants, « Compte juste » restant le premier) et l'alerte sous l'écran du montant.

## Tests
- `node labo/arrondi-paiement/test-arrondi.js` — calculs, montants tous fictifs, cas limites, 4 langues de la caisse (FR/ES/PT/AR).
- `python3 labo/arrondi-paiement/e2e-arrondi.py` — parcours réel dans `caisse.html` (lancer d'abord
  `node tests/server-caisse.js` du kit) : carte, espèces, règlement partiel, faute de frappe, effacer,
  Z, espèces sans fausse alerte, ES/PT/AR à 390 px, 320 px sombre, téléphone court, tablette, script chargé deux fois. `SANS=1` : témoin sans le script. `CAPTURES=1` : refait les captures.
- Kit privé complet vert sur la branche, et caisse + relais verts avec le script inclus dans la page.

Coût : 0 €.

## Trouvé en passant (hors piste)
Dans `caisse.html`, `dessineEspeces()` : la ligne qui ajoute le bouton « Annuler » (`+ '<button class="go sec" id="annProd">…'`)
est placée après la fermeture du `if/else` et n'est jamais exécutée : l'écran de règlement n'a pas de bouton Annuler.

## Intégré dans la caisse (15/12/2026, PR #47)
Ce script est recopié tel quel à la fin de `caisse.html` (bloc « LABO INTÉGRÉ »). Le modifier ici, puis recopier le bloc : le test `tests/test-caisse-labos.js` du kit privé vérifie que les deux copies sont identiques. Le témoin `SANS=1` n’a plus de sens sur la caisse à jour : il faut le lancer sur une caisse d’avant le 15/12.
