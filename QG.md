# Le QG — Brasserie Phoenix

`qg.html` est l'application du restaurant : le village des agents IA, installable sur le téléphone
(`qg.webmanifest`, « Ajouter à l'écran d'accueil »). Un seul fichier, aucune dépendance, servi par GitHub Pages.

## Les quatre onglets

- **Village** — le plateau isométrique : 11 pôles, 34 agents qui travaillent, circulent, se rendent visite. Fiche par agent, missions à Phénix (`@Prénom` pour viser un agent), filtre par outil, inventaire, réunion des chefs. Le décor grandit avec le niveau du village ; les évolutions acceptées apparaissent en chantier (grue).
- **Scanner** — photo ou PDF d'un ticket Z, d'une facture, d'un bon de livraison, d'un ticket de dépense ou d'une feuille de comptage. Gemini reconnaît la pièce et en sort les chiffres ; Bastien vérifie et valide ; la pièce part à sa place (Ventes, Factures, Stock) et l'image est rangée dans Drive.
- **Journée** — ce que le village attend de Bastien aujourd'hui (en pratique : la photo du Z, les photos des pièces reçues, les tâches), le niveau du village, la semaine, ce que les agents ont fait.
- **Makro** (depuis le pôle Achats, l'onglet Journée ou une tâche de Hugo) — tes vrais prix Makro lus dans chaque confirmation de commande, les hausses, un panier et « refaire ma dernière commande ».
- **À faire** — les tâches créées par les agents, l'envoi des factures payées à Nati en un geste, les propositions d'évolution, le stock estimé.

## L'agenda local : `agenda.json` (public)

Dates locales utiles (fêtes, événements, escales) relevées par la veille, chacune avec sa source :
`{maj, origine, consigne, evenements:[{du, au, heure?, evenement, lieu, source, url}]}` (dates `AAAA-MM-JJ`).
Le QG les affiche dans **Journée ▸ Autour de nous** (14 prochains jours, « en cours », « aujourd'hui »,
« restaurant fermé » pour un mercredi). Les agents le lisent à
`https://schoenaersb-crypto.github.io/phoenix-dashboard/agenda.json`. Mis à jour par l'agent Évolution du QG
à partir de la veille : dates réelles et sourcées uniquement, jamais d'invitation un mercredi.

## Échéances légales et concurrents : `echeances.json`, `concurrents.json` (publics)

- `echeances.json` : `{maj, origine, consigne, echeances:[{obligation, date? (AAAA-MM-JJ) | vers (texte), statut, note, source, url}]}`.
  Le QG les affiche dans **Journée ▸ Échéances légales** (à venir seulement) avec un **rappel 30 jours avant** la date.
  Une date calculée par un cabinet reste « à confirmer avec Nati ».
- `concurrents.json` : `{maj, origine, consigne, nous:{lunch, formule, detail, source}, concurrents:[{nom, lieu, creneau, prix?, prix_detail?, note?, remarque?, releve, source, url}]}`.
  Affichés dans **Journée ▸ Concurrents suivis** ; un prix sous notre prix le plus bas (formule 15 €) est signalé.
- Agents : `https://schoenaersb-crypto.github.io/phoenix-dashboard/echeances.json` et `…/concurrents.json`.
  Mis à jour par l'agent Évolution du QG à partir de la veille hebdomadaire (par une PR, pas automatiquement) : données réelles et sourcées uniquement, « non relevé » plutôt qu'un chiffre deviné. La date « maj » est affichée sous chaque titre.
- Limites : pas d'onglet dans Phoenix Data (le moteur n'est pas modifiable ici) ; le rappel ne vit que dans Journée (pas de mail) ; une échéance passée disparaît le lendemain, y compris l'ancienne date Verifactu du 1/1/2027 même si le RDL 43/2026 n'est pas convalidé — mettre la ligne à jour après la décision du Congrès.

## Rappels de réservation : `labo/rappel-resa/` (chantier p23p3mokjo)

- **Journée ▸ Rappels de demain** (le mardi : « Rappels de jeudi », mercredi fermé ; le mercredi : rien) : seulement des comptes
  (confirmées à rappeler, à valider d'abord, autres statuts, lignes sans date ou heure lisible), calculés par `labo/rappel-resa/rappel.js`
  sur `DATA.reservations` (action `data` existante), jamais de nom ni de numéro. Visible seulement si le QG est relié.
- Bouton **Préparer les rappels** → `labo/rappel-resa/index.html`, ouvert dans la même fenêtre (l'app installée garde sa mémoire) :
  la page lit la copie locale `phx_pilotage_data` du téléphone (si `phx_admin` présent et `ok !== false`), sinon données d'exemple
  avec un bandeau « Exemple » (`?exemple=1` pour forcer). Un appui ouvre WhatsApp ou l'e-mail avec le message prêt ; rien ne part seul.
- Limites : « Rappel envoyé » est gardé sur le téléphone (la colonne Rappel du classeur et les contacts en texte dépendent du moteur,
  chantier yvfojl682r) ; le formulaire public ne demande pas encore l'indicatif pays.

## « J'ai besoin de toi » : questions bloquantes en tête de Journée (chantier 5zwgts1kdo, corrigé le 7/12)

- **Journée ▸ J'ai besoin de toi** (tout en haut, si le QG est relié) : au plus 5 éléments de `VILLAGE` — missions au statut exactement
  « bloquée » (la question = `resultat` sans le préfixe « Question pour Bastien : ») et tâches pour Bastien de priorité « haute », sauf
  celles dont le titre commence par « Alerte de sécurité » (elles restent dans À faire). « + N autres dans À faire » au-delà.
- **Échéance** : champ `echeance` du moteur s'il existe un jour (AAAA-MM-JJ, ou date avec heure lue en jour local), sinon la PREMIÈRE date
  citée après un mot de date (« du », « le », « au », « pour », « avant », « dès », « jusqu'au », un jour de la semaine) dans le titre / la
  question, puis le détail / la demande. JJ/MM sans année : année de `aujourdhui()` (coupure 5 h), ou la suivante au passage d'année.
  Gardée seulement entre aujourd'hui et +60 jours, sans repli sur une autre date du texte (« 1/2 bouteille », « Z du 15/11 » : rien).
  Affichée « ⏰ Échéance : jeu. 31/12 — dans 24 jours » (« restaurant fermé » un mercredi). Ordre : d'abord les éléments avec échéance
  (la plus proche d'abord, mission avant tâche à date égale), puis les missions sans échéance (la plus ancienne d'abord), puis les tâches
  hautes sans échéance (la plus récente d'abord). L'ancienneté (« en attente depuis N jours ») reste affichée.
- Tâche : Scanner / Voir Makro si besoin, « Fait », « Écarter » (`tache_maj`, comme dans À faire).
- Mission : **réponse d'un appui** quand la question s'y prête — Oui / Non pour une question fermée (« Autorises-tu… ? », « Est-ce que… ? »,
  « … ou pas ? »), ou les deux options d'un « A ou B ? » ; jamais de boutons si la question contient un mot interrogatif (quel, où, qui…),
  une demande d'information (transmettre, envoyer, préciser, prix, photo…, « confirmer les … ») ou plusieurs « ? ». Sinon (et toujours en
  secours) Bastien dicte (micro du clavier) ou écrit. Le choix ou « Envoyer ma réponse » ouvre son appli mail avec un message prêt vers
  brasseriephoenixrestaurant@gmail.com, objet `[QG] Réponse — mission <id>` (sans id : `mission du <reçue> (<agent>)`), corps = mission,
  agent, demande, question, réponse (« Oui — texte tapé » si les deux). Rien ne part sans son appui sur Envoyer.
- Ensuite la carte demande « Mail préparé le … — est-il bien parti ? » : « Oui, envoyé » → « Réponse envoyée le … » ; « Non, pas envoyé » →
  la note disparaît. Gardé sur le téléphone (`phx_besoin_envoye` : `{k: {t: AAAA-MM-JJ, etat: 'prep'|'envoye', q: empreinte de la question}}`,
  l'ancienne forme texte est relue ; un état ne s'affiche plus si la question de la mission a changé). La saisie n'est jamais effacée par un
  rafraîchissement, et Journée ne se redessine jamais pendant un appui (rattrapé au relâcher). Jamais de `mission_ajout` ni d'écriture de mission.
- **Consigne pour l'agent Évolution du QG (Phénix), à chaque passage** : chercher dans la boîte du restaurant les mails dont l'objet commence par
  `[QG] Réponse — mission` sans le libellé « QG/fait » ; pour chacun, retrouver la mission (Id, ou date de réception + agent) encore « bloquée »,
  la passer « en cours » et la réaliser avec la réponse de Bastien comme une mission normale, puis poser « QG/fait » sur le mail.
- Limites : la réponse n'est pas écrite dans la ligne Missions (il faut une action du moteur, chantier saodw6d80n « proposé », et le moteur
  en place v62 n'est pas dans le kit) : le statut ne change qu'au passage suivant de l'agent (13 h 17 ou 23 h 17). Aucune tâche ni mission n'a
  encore de champ `echeance` côté moteur : l'échéance vient du texte.
  Non reconnus : les dates en toutes lettres (« le 31 décembre »), et une échéance déjà dépassée n'est pas montrée (l'élément reprend sa
  place par ancienneté). Fractions (« du 1/2 homard », « le 3/4 des couverts ») écartées ; un champ `echeance` en jj/mm/aaaa est refusé.

## Lunch à valider d'un appui : `lunch-propose.json` (chantier uawrbkkpx3)

- **Journée ▸ Lunch à valider** (tout en haut, si le QG est relié) : les 4 plats du dernier « Dossier production Phoenix » pour la semaine
  du jeudi qui suit, la limite (mercredi 10 h 23), une zone « un changement ? » et **Je valide ce lunch** → mail prêt vers
  brasseriephoenixrestaurant@gmail.com, objet `Je valide le lunch <semaine>[ avec changements] — Dossier production Phoenix`. L'agent
  « Site web + caisse » du mercredi accepte déjà « un email de lui approuvant ce menu ». Rien ne part sans l'appui de Bastien sur Envoyer.
  Même bouton (« Voir et valider ») sur la tâche « Valider le lunch… » d'À faire.
- `lunch-propose.json` (public, **jamais lu par la caisse**) : `{_commentaire, maj, dossier, du, au, semaine, entree, plats:[{type, nom} ×2], dessert}`.
  La carte disparaît quand `lunch.json` va jusqu'à `au`, et dès le lundi de fin de semaine ; elle attend d'avoir lu `lunch.json`.
- État « mail préparé / envoyé » sur le téléphone (`phx_besoin_envoye`, clé `lunch:<du>`, empreinte du menu : un menu modifié redemande l'accord).
  Le changement dicté est gardé aussi (`phx_lunch_rep`, seulement pour le menu affiché) : il survit à un rechargement de l'appli.
- **Consigne pour l'agent Évolution du QG (Phénix), à chaque passage** :
  1. Lire le dernier mail « Dossier production Phoenix — … » (envoyé le lundi vers 7 h). Semaine à afficher = celle du **jeudi qui suit la date du
     dossier**, jamais la deuxième (elle peut encore changer). Si ses dates **ou ses plats** diffèrent de `lunch-propose.json`, mettre le fichier à
     jour mot pour mot (`maj` = date du dossier) par une PR ; fusion possible à tout moment.
  2. Rattrapage : si Bastien (son adresse personnelle, ou la boîte du restaurant avec « Validation de Bastien depuis le QG ») a validé la semaine
     en cours, **quelle que soit l'heure du mail**, et que `lunch.json` ne la porte pas après le passage du mercredi 10 h 23, mettre `lunch.json` à
     jour avec ces plats et ses changements (structure inchangée) ; fusion seulement entre 23 h et 11 h ou le mercredi.
- Limites : rien ne relance Bastien le mardi soir (tâche planifiée à créer, chantier mwp625lhho) ; le bandeau du site n'est mis à jour que par
  l'agent du mercredi ; le QG ne sait pas si le mail est parti, il le demande.

## Contrôle de la caisse et coût de revient : `labo/anomalies-caisse/`, `labo/cout-revient/` (chantiers jddqcuyjkl, ie85dku65g)

- **Contrôle de la caisse** (pôles Finance et Salle & Caisse, inventaire) : 8 règles fixes (ticket encaissé deux fois, pas de Z,
  suppressions « Test », gros offerts, tiroir sans vente…) sur la journée de la caisse (`phx_caisse_v2`, copies `phx_z_<jour>_<no>`).
  Lecture seule (seule la langue choisie est gardée, `phx_anom_lg`). Ouverte depuis le QG avec `?depuis=qg` : le retour ramène au QG.
  Limite : ces données n'existent que sur la tablette de la caisse ; sur le téléphone la page montre l'exemple (bandeau).
  La caisse n'a pas encore de lien vers cette page (à ajouter hors service), et sur la tablette il faut l'ouvrir dans la même app que la caisse.
- **Coût de revient** (pôles Cuisine & Production et Achats, inventaire) : prix Makro de la copie locale du QG (`phx_village.makro.articles`,
  si `phx_admin`) et carte lue dans le texte de `caisse.html` (motif `var D = {...};` suivi d'un retour à la ligne : si la caisse change
  de forme, la page repasse sur l'exemple — le test du kit `e2e-qg-labos.py` le vérifie). Garde sur le téléphone ses fiches et réglages
  (`phx_fiches_cout`, `phx_cout_repere`, `phx_cout_plat`), jamais en mode exemple ; export manuel au format de l'onglet « Fiches stock ».
  Aucun coût matière réel tant que les grammages ne sont pas saisis.
- Les deux pages s'ouvrent dans la même fenêtre (4e élément `true` d'un lien de pôle, 6e d'un élément d'inventaire) pour que l'app installée garde sa mémoire.

## Le moteur : `village.gs` (backend, hors dépôt)

Le backend Apps Script n'est pas dans ce dépôt public (retiré le 19/10/2026). Le module `village.gs`
s'ajoute comme un fichier à part dans le projet Apps Script, avec une seule ligne dans le routeur de `Code.gs` :

```js
if (typeof villageRoute_ === 'function') { var vlg = villageRoute_(body); if (vlg) return json(vlg); }
```

Actions : `makro_sync` (lecture des PDF « Order-Confirmation » de Makro dans Gmail → feuilles `Makro_Prix` et `Makro_Commandes`, livraisons → `Stock`), `scan`, `scan_valide`, `cloture_photo`, `cloture_valide` (le bouton « Photographier le Z » du Pilotage),
`village`, `tache_maj`, `evolution_maj`, `gestora_envoi`. Feuilles créées : `Scans`, `Journal`, `Taches`, `Evolutions`, `Stock`
(+ colonnes `Fichier`, `ScanId` ajoutées à `Factures`, sans toucher aux autres). Déclencheur `vlgBattement` toutes les heures.

Règles fixes : rien n'est écrit sans validation ; une facture impayée ne part jamais chez Nati ; rien ne part
à l'extérieur sans un geste de Bastien.

## Comment le village évolue

1. Chaque nuit à 3 h, Phénix (Gemini) lit l'état du village et propose au plus une amélioration (3 en attente maximum).
2. Bastien l'accepte dans « À faire » → un e-mail `[QG] Évolution acceptée — …` part vers sa boîte.
3. Deux fois par jour (13 h 17 et 23 h 17), la tâche planifiée Claude « Évolution du QG » lit ces e-mails, construit le chantier
   et ouvre une proposition de modification sur ce dépôt. Le code backend éventuel est envoyé par e-mail, jamais publié ici.

## Faire évoluer à la main

Pôles : `POLES` · agents : `AGENTS` · inventaire : `INVENTAIRE` · répartition des missions : `ROUTE`.
Avant chaque push, vérifier l'absence de clé : `sk-ant`, `AQ.`, `AIza`, `api_key`, `PHX-`.
