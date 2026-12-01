# Labo — Contrôle des anomalies de caisse (prototype, 01/12/2026)

**Idée** : Toast a lancé des « agents configurables » qui surveillent seuls la caisse et signalent les annulations inhabituelles, les oublis, etc. (Toast IQ, *Fall Release*, 6 octobre 2026 — https://pos.toasttab.com/news/toast-fall-release-2026). Ici, la même idée **sans IA ni abonnement** : des règles fixes et lisibles qui lisent la journée de NOTRE caisse et disent en 10 secondes ce qui mérite un coup d'œil, pour que Bastien n'ait pas à lire les 3 pages du Z (le Z1 du 15/11 contient 35 suppressions détaillées).

- `anomalies.js` : fonctions pures, aucun accès réseau, aucune écriture. 8 règles :
  1. **Ticket encaissé deux fois** (même table, même total, mêmes plats à moins de 10 min, même depuis deux tablettes) — rouge ;
  2. **Pas de Z** depuis 2 jours de service ou plus (journée de caisse jamais clôturée) — rouge ;
  3. **Plats supprimés avec le motif « Test »** (Test, Tezt, Trst, Essai, Prueba, Proef…) — orange ;
  4. **Beaucoup de suppressions** par une même personne (≥ 5 plats ou ≥ 100 €, hors tests) — orange ;
  5. **Gros offert / grosse remise / prix baissé** (≥ 30 €), **part des gestes** > 5 % du chiffre — orange ; **prix monté à la main** (carte à corriger ?) — info ;
  6. **Ticket encaissé puis annulé** — rouge si payé en espèces ;
  7. **Tiroir ouvert sans vente en espèces** à ± 2 min — orange ;
  8. **Pourboire > 20 %** (erreur au pavé ?) — info.
  Seuils modifiables (`seuils`), heures de Madrid, coupure de journée à 5 h comme la caisse. Textes FR/ES/EN/NL.
- `index.html` : page téléphone/tablette, **à ouvrir sur la tablette de la caisse** (même adresse GitHub Pages, donc elle lit la journée en cours `phx_caisse_v2` et les copies des 5 derniers Z `phx_z_<jour>_<no>` gardées par la caisse). Pastilles rouge / orange / bleu, une carte par point, « Voir le détail ». Sans données : exemple + bandeau (`?exemple=1` pour forcer). Rien n'est modifié dans la caisse, rien n'est envoyé.
- `depuisFeuille()` : lit aussi une copie de l'onglet **Ventes caisse** (pour un agent qui travaillerait sur le classeur).
- `donnees-exemple.js` : données **fictives** (« Plat A », « Serveur A/B », aucun vrai plat ni prix), en **centimes** comme la caisse, qui reproduisent les défauts trouvés dans la vraie caisse.
- **Unités** : la caisse compte tout en centimes (`cts()`, `eur(c) = c/100`) ; la page appelle `analyse({…, unite:'centimes'})`. L'onglet Ventes caisse (et `depuisFeuille`) est en euros.
- **Z clôturé un autre jour** : la copie `phx_z_<jour>_<no>` porte le jour de clôture, ses tickets le jour d'ouverture ; tous ces jours (et `jourOuverture`) sont considérés clos.

## Résultat sur les vraies données (copie locale, jamais poussée)
Onglet Ventes caisse (35 tickets du 15 au 30/11) + journal du Z1 (35 suppressions) : **7 points en 1,4 ms**, dont
- **aucun Z de caisse depuis le 17/11** : 27 tickets (2 607,65 €) du 17 au 30/11 rangés sous la date du 17/11 ;
- **un ticket de 155,20 € enregistré deux fois** à 23 secondes d'écart (table T6, mêmes plats, carte) — à vérifier sur le relevé Comercia ;
- 28 plats supprimés avec un motif « Test » (618,20 €) le jour du Z1, un offert de 43,40 €, deux prix montés à la main (huîtres, melon) qui signalent une carte de caisse à corriger.
Total des suppressions retrouvé à l'euro près (618,20 + 51,85 = 670,05 € = ligne « Annulations » du Z1).

## Tests
- `node labo/anomalies-caisse/test-anomalies.js` (141) : motifs « test » mal tapés, jour de service (5 h, changement d'heure), lecture de l'onglet (virgules, heure d'été/hiver, colonnes dans le désordre, ligne illisible), centimes de la caisse (offert de 2,80 € sans alerte, 30,00 € avec), Z clos le 17 pour une journée du 15, doublons (9/11 min, autre table, autre total, plats dans le désordre, triple, deux tablettes, ticket déjà annulé), journée sans Z (hier/avant-hier, date impossible, jour clos), seuils exacts (30 €, 5 %, 20 %), tiroir (y compris paiement partagé espèces + carte), entrées abîmées, textes des 10 types dans les 4 langues, exemple sans vrai prénom, 2 000 tickets + 5 000 lignes de journal en < 500 ms (≈ 45 ms).
- `python3 labo/anomalies-caisse/e2e-anomalies.py` (59) : page servie par interception, réseau coupé ; iPhone 13, 320 px en mode sombre, zones tactiles ≥ 44 px, aucun débordement dans les 4 langues, langue du téléphone (ES), langue gardée, Z gardé sélectionnable (ouvert le 22, clos le 24 : pas de « Pas de Z »), montants de la caisse en centimes affichés en euros, journée propre « Rien d'anormal », stockage bloqué, données corrompues, injection (`<img onerror>`, `<script>`) neutralisée, lecture seule vérifiée, ticket d'une 2e tablette pris en compte.

## Ce qu'il faudra pour de bon (agent « Évolution du QG »)
1. Un bouton « Contrôle » dans le menu de la caisse (Mode gérant) qui ouvre cette page, et la même analyse affichée au moment du Z.
2. Un résumé (comptes seulement) dans QG ▸ Journée, à partir de Ventes caisse + Cloture caisse — le journal détaillé n'est aujourd'hui que dans le texte du Z : le moteur devrait le garder en colonnes.
3. Régler les seuils avec Bastien après deux semaines (aujourd'hui une seule journée clôturée sert de référence).
