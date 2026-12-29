# Labo — Allergie sur un plat précis (29/12/2026)

**Idée de départ** : Lightspeed Restaurant K-Series, notes de version de novembre 2026 (jour non indiqué) :
l'alerte allergène s'attache à une ligne de commande et sort sur le bon et l'écran cuisine sous le plat concerné.
https://k-series-support.lightspeedhq.com/hc/en-us/articles/57470575339931-What-s-New-November-2026-Lightspeed-AI-POS-KDS-and-more

**Ce que fait la caisse aujourd'hui** (lu dans `caisse.html`) :
- une allergie se déclare **une seule fois, à l'ouverture de la table** (« Allergie déclarée ») et s'imprime en tête de
  **chaque** bon de la table, sans dire quelle assiette est concernée ;
- une allergie apprise ensuite (en prenant la commande, ou après l'envoi) **ne peut plus être ajoutée à la table** : il reste
  la « précision » libre, à taper au clavier avant d'ajouter le plat, imprimée comme une option ordinaire (`   > « … »`) ;
  une fois le plat ajouté, « Modifier » permet quantité, remise, prix, offert ou suppression, mais plus de précision.

**Le prototype** (`allergie.js`, chargé après `caisse.html`, sans la modifier) :
- dans la fenêtre d'un plat, une ligne **« ⚠ Allergie sur ce plat ▸ »** (fermée : les autres commandes ne changent pas) ;
  un appui l'ouvre sur les **14 allergènes réglementaires** (Règlement UE 1169/2011, annexe II), un appui par allergène ;
- le plat porte alors **« ALLERGIE : gluten, fruits à coque »** en tête de ses retraits : en rouge en salle et sur
  l'écran cuisine, en majuscules avec « ! » sur le bon imprimé, **toujours en français sur le bon** (boutons dans la langue
  de la caisse : FR / ES / PT / AR, libellés EN / NL prêts) ;
- dans « Modifier » d'une ligne : même bloc. Si le plat est **déjà lancé en cuisine**, rien ne part tout seul : un bouton
  **« 📣 Prévenir la cuisine de l'allergie »** imprime un bon `ALLERGIE` (ou `ALLERGIE RETIRÉE`) qui reprend le plat avec
  ses options et sa précision, pour reconnaître l'assiette ; noté au journal de la caisse. Tant qu'il n'est pas appuyé,
  la ligne de la table reste marquée **« ⚠ Cuisine pas prévenue de l'allergie »** avec le même bouton. Un plat en attente
  (« À suivre ») n'est pas encore parti : l'écran cuisine « À suivre » se met à jour, et l'allergie part avec « Faire marcher » ;
- le bon `ALLERGIE` n'a pas de lien « servi » : « ✓ Servi » sur ce bon ne marque pas le plat servi ;
- sans imprimante (impression coupée, pas de relais), le message dit « affiché sur l'écran cuisine, pas imprimé : dis-le aussi en cuisine » ;
- quantité 2 ou plus (plats « pour 2 ») : le bloc dit que l'allergie vaut pour toute la ligne, et d'ajouter le plat à part pour un seul ;
- **donnée de santé** : l'allergie n'apparaît **jamais** sur l'addition, la note imprimée, le ticket client ni la vente envoyée au
  classeur ; seulement en salle, sur l'écran cuisine et les bons cuisine. Prix, addition, encaissement et Z ne changent pas.

**Gain** : une allergie précise se note en **2 appuis** (ouvrir + allergène) au lieu de taper ~23 caractères
(« allergie fruits à coque ») ; elle est imprimée comme une alerte sous la bonne assiette au lieu d'une option entre
guillemets ; et elle devient possible **après l'envoi**, ce que la caisse ne permet pas aujourd'hui.
Fréquence réelle : **inconnue** (les précisions et allergies ne sont pas gardées dans « Ventes caisse ») ; c'est une
sécurité, pas un gain de chiffre.

**Limites** : les allergènes ne sont pas reliés aux fiches des plats (0 fiche validée par la cuisine au 27/11, voir
Labo `zzmyesw7c5`) : la caisse ne dit pas si le plat **contient** l'allergène, elle transmet ce que dit le client.
Menus (dégustation, sous-lignes de menu) : pas de bloc, l'allergie de table et la précision restent. Une tablette
**sans le script** n'affiche ni n'imprime la mention (même sur un bon qu'elle envoie) : à l'intégration, toutes les tablettes
doivent être rechargées le même jour. Le bon « Quantité réduite » de la caisse ne rappelle pas l'allergie ; un bon ALLERGIE d'un plat ensuite annulé n'est pas barré à l'écran (le bon ANNULATION sort normalement). Deux tablettes qui
modifient **la même table au même instant** : la synchro garde la table la plus récente, une allergie cochée à cette seconde-là
sur l'autre tablette pourrait être perdue (non reproduit, à vérifier à l'intégration).

## Branchement (pour l'agent Évolution, si Bastien accepte)
Le script enveloppe `optionsTexte()` **seulement pendant** `optionsBon()`, `renderTable()` et `feuilleLigne()` (compteur `ACTIF`),
plus `dessinerFeuille()`, `validerProduit()`, `emettreTickets()`. Pour l'intégrer pour de bon :
- champ `alg` (codes) sur la ligne ; mention ajoutée en tête de `r` dans `optionsBon()` et dans l'affichage salle / « Modifier »,
  **jamais dans `optionsTexte()` seul** (sinon elle sortirait sur l'addition, la note, le ticket client et la vente) ;
- `algEnv` posé dans `emettreTickets()` sur la ligne elle-même (pas sur la copie du « + ») ;
- bon `ALLERGIE` / `ALLERGIE CHANGÉE` comme `rappelCuisine()`, avec `optionsBon(l)` et sans `lid` ; journal « allergie transmise » sans l'allergène ;
- `annonceEcran(tb)` après un changement sur un plat en attente.

## Tests
- `node labo/allergie-plat/test-allergie.js` — logique (31) : 14 allergènes, 6 langues, ordre, doublons, valeurs abîmées, double chargement, 20 000 lignes.
- `python3 labo/allergie-plat/e2e-allergie.py` — parcours réel dans `caisse.html` (98) : fenêtre fermée puis ouverte, précision gardée, salle,
  bon cuisine et papier (cp858 : « œ » → « OE »), écran cuisine, pas de faux rappel après Envoyer, allergie ajoutée / retirée après envoi
  (fenêtre ou ligne de la table), « ✓ Servi » sur le bon ALLERGIE, plat en attente et écran « À suivre », quantité 2, sans imprimante,
  addition / note / ticket client / vente sans allergie, injection, encaissement, dégustation, double chargement, FR 820 px, ES / PT / AR 390 px au toucher, 320 px sombre. `SANS=1` : témoin sans le script. `CAPTURES=1` : refait les captures.
- `python3 labo/allergie-plat/e2e-deux-tablettes.py` — vrai Phoenix Relais + 2 tablettes (8), coupure de wifi comprise.
