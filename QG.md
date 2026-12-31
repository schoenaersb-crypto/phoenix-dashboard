# Le QG — Brasserie Phoenix

`qg.html` est l'application du restaurant : le village des agents IA, installable sur le téléphone
(`qg.webmanifest`, « Ajouter à l'écran d'accueil »). Un seul fichier, aucune dépendance, servi par GitHub Pages.

## « Ce matin » : l'écran d'arrivée (demande de Bastien, 22/12/2026)

Un seul écran, cinq blocs au plus, un bouton par ligne. Les autres onglets restent, ils deviennent secondaires.

- **Clients qui attendent une réponse** : Léa a déjà rédigé la réponse dans la langue du client. Bastien la lit en entier, la corrige s'il veut,
  appuie sur Envoyer puis sur Confirmer. S'il manque une décision (acompte, place), Léa pose une question ; il dicte, elle rédige, il relit.
  « Déjà réglé » retire la ligne. Une réponse partie de la boîte autrement referme la demande toute seule.
- **À décider** : le lunch à valider et la première mission bloquée. **Recette** : le vrai Z, sinon une estimation (carte + espèces notées en
  caisse), affichée comme telle et jamais écrite dans Ventes. **Avis à lire** : 3 étoiles ou moins, 30 jours, sans réponse.
  **Factures à payer** : statut « Impayée » seulement, jamais « À vérifier ».
- **Recettes à confirmer** (remplace le bloc Recette quand il y en a) : les jours des trois dernières semaines sans clôture. La carte vient de la
  banque, les espèces de la caisse, les deux se corrigent. Un jour ou tous d'un coup, toujours en deux appuis ; « tout » n'apparaît qu'une fois
  tous les jours affichés. Action `recette_valide` : la ligne `CB` est remplacée, un vrai Z n'est jamais touché. Moteur plus ancien : l'estimation d'avant.
- Données : `VILLAGE.matin`, rempli par le moteur (`vlgMatin_`), et l'onglet `Reponses` du classeur. Actions : `reponse_envoi`,
  `reponse_consigne`, `reponse_ecarte`, `facture_payee`, `recette_valide`. Avec un moteur plus ancien, seuls les clients, le lunch et les questions s'affichent.
- Règles : rien ne part sans les deux appuis ; le texte envoyé est celui de l'écran ; ne pas ajouter de sixième bloc.
- Scanner : une facture sans mention de paiement est proposée « À vérifier », plus « Impayée ».

## Les autres onglets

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

- **Depuis le 22/12/2026 : lunch surprise** (décision de Bastien). Le chef compose le lunch chaque jour : toujours 3 services,
  entrée, plat (un poisson et une viande au choix), dessert, à 17,90 € ; 15 € pour 2 services. **Plus aucun lunch à valider.** `lunch.json` porte
  `"surprise": true` et des intitulés génériques (« poisson surprise du chef »…), sans date : la caisse n'avertit pas « lunch périmé ».
  Tant que `surprise` vaut `true` : la carte « Lunch à valider / à choisir » ne s'affiche plus, `outils/relance-lunch.js` ne propose aucun mail,
  et la **consigne ci-dessous est suspendue** (ne plus mettre à jour `lunch-propose.json`, ne rien envoyer, ne pas mettre à jour `lunch.json`
  d'après un dossier). Dans toute publication : ne pas dire de quoi le lunch est fait ni comment il est composé.
  Pour revenir à un lunch validé chaque semaine, Bastien le demande : retirer `surprise` de `lunch.json`.
- **Journée ▸ Lunch à valider** (tout en haut, si le QG est relié) : les 4 plats du dernier « Dossier production Phoenix » pour la semaine
  du jeudi qui suit, la limite (mercredi 10 h 23), une zone « un changement ? » et **Je valide ce lunch** → mail prêt vers
  brasseriephoenixrestaurant@gmail.com, objet `Je valide le lunch <semaine>[ avec changements] — Dossier production Phoenix`. L'agent
  « Site web + caisse » du mercredi accepte déjà « un email de lui approuvant ce menu ». Rien ne part sans l'appui de Bastien sur Envoyer.
  Même bouton (« Voir et valider ») sur la tâche « Valider le lunch… » d'À faire.
- `lunch-propose.json` (public, **jamais lu par la caisse**) : `{_commentaire, maj, dossier, du, au, semaine, entree, plats:[{type, nom} ×2], dessert}`.
  La carte disparaît quand `lunch.json` va jusqu'à `au`, et dès le lundi de fin de semaine ; elle attend d'avoir lu `lunch.json`.
- **Site et dossier en désaccord** (chantier mwp625lhho) : la carte lit le bandeau publié du site (`outils/lunch-site.js`, même règle que les mails). S'il annonce un autre
  menu pour la même semaine, elle devient « Lunch à choisir » : les deux menus et deux boutons, **Garder le menu du site** (objet `Lunch <semaine> : je garde le menu du site`,
  signé « Choix de Bastien depuis le QG ») et **Prendre le menu du dossier** (validation habituelle + « Il remplace le menu affiché sur le site. »). Pas de bouton tant que le site
  n'a pas répondu (8 s au plus) ; site illisible : c'est écrit sur la carte. Un changement se dicte sous le menu concerné et ne part qu'avec lui.
- État « mail préparé / envoyé » sur le téléphone (`phx_besoin_envoye`, clé `lunch:<du>`, empreinte du menu, et `choix` + empreinte du bandeau en cas de désaccord : un menu
  ou un bandeau modifié redemande l'accord ; une panne du site ne l'efface pas).
  Le changement dicté est gardé aussi (`phx_lunch_rep`, seulement pour le menu affiché) : il survit à un rechargement de l'appli.
- **Consigne pour l'agent Évolution du QG (Phénix), à chaque passage** :
  1. Lire le dernier mail « Dossier production Phoenix — … » (envoyé le lundi vers 7 h). Semaine à afficher = celle du **jeudi qui suit la date du
     dossier**, jamais la deuxième (elle peut encore changer). Si ses dates **ou ses plats** diffèrent de `lunch-propose.json`, mettre le fichier à
     jour mot pour mot (`maj` = date du dossier) par une PR ; fusion possible à tout moment.
  2. Rattrapage : si Bastien (son adresse personnelle, ou la boîte du restaurant avec « Validation de Bastien depuis le QG » ou
     « … depuis le mail », ou une réponse « je valide » dans le fil du dossier ou de notre mail) a validé la semaine
     affichée (celle du jeudi qui suit le dossier), **quelle que soit l'heure du mail**, et que `lunch.json` ne la porte pas après le passage du mercredi 10 h 23, mettre `lunch.json` à
     jour avec ces plats et ses changements (structure inchangée) ; fusion seulement entre 23 h et 11 h ou le mercredi.
  3. **Dossier du lundi, relance du mardi, question « site ou dossier ? » tous les jours** (chantiers 21f63n7rup et mwp625lhho), après le point 1, **à chaque passage, chaque jour** :
     - Du mercredi au dimanche, le script n'écrit que si le site et le dossier se contredisent encore pour la semaine en cours, sans réponse de Bastien ni lunch en caisse ;
       passé mercredi 10 h 23, le mail ne cite plus cette échéance.
     - Chercher dans Gmail : une validation de la semaine affichée (mêmes règles qu'au point 2) → `--valide` ; un mail déjà envoyé à Bastien pour
       cette semaine, objet « Lunch à valider — <semaine> » → `--deja-dossier`, objet « À valider avant mercredi 10 h 23 — lunch <semaine> » → `--deja-relance` ;
       objet « Lunch à choisir — <semaine> : site ou dossier ? » envoyé **aujourd'hui** → `--deja-ecart`.
     - Le script lit aussi le **bandeau publié du site** (`site.etat` : `meme`, `ecart`, `autre-semaine`, `sans-date`, `absent`, `illisible`, ou `non-lu` quand il n'a pas eu à le comparer : ne rien en conclure). En cas d'`ecart`
       (autre menu pour des jours de la même semaine), il ne demande pas un accord : il montre les deux menus et demande lequel garder (type `ecart`, qui remplace
       le mail habituel du jour ; `joindre: true` → joindre le PDF du dossier, et compter le dossier comme envoyé). Si `raison` contient « ATTENTION », le dire dans le compte rendu.
       `illisible` : ouvrir soi-même le bandeau (constante `SITE` du script) et dire dans le compte rendu ce qu'il affiche, avant d'envoyer le mail.
     - Réponse à cette question : objet « Lunch <semaine> : je garde le menu du site », ou ces mots en réponse → **pas** une validation du dossier ; « Je valide le lunch… », ou
       « je prends le menu du dossier » → validation du dossier. Le même objet arrive depuis la carte du QG. C'est la **semaine citée dans l'objet** qui compte, même si un nouveau dossier est arrivé depuis (réponse du dimanche soir). La plus récente l'emporte ; un « oui », « ok » ou « je valide » sans choix dans ce fil ne compte pas. Menu du dossier choisi → `--valide` ; menu du site → `--choix-site` (plus d'alerte),
       sauf si le bandeau du site a changé après lui. Menu du site : `lunch.json` reprend mot pour mot les plats du site et ce que Bastien a ajouté (point 2, mêmes heures de fusion) ;
       le type (poisson / viande) se note quand le nom du plat le dit sans aucun doute (« bar », « bœuf ») ; s'il manque un plat, ou si le type est incertain, ne rien compléter, ne pas toucher à `lunch.json`, poser la question. Jamais un plat du dossier mélangé au menu du site.
     - `--valide` seulement si l'accord est **postérieur au dernier dossier** et porte sur sa première semaine, avec les mêmes plats : un « je valide »
       donné pour la semaine d'avant, ou avant un menu modifié, ne compte pas. Une demande de changement de Bastien vaut accord avec ce changement.
       Si les plats ont changé depuis notre mail, ne pas mettre `--deja-…` : le nouveau menu doit lui être soumis.
     - Passage commencé avant minuit et fini après : ajouter `--maintenant=<AAAA-MM-JJTHH:MM du début du passage>`.
     - Pas de dossier reçu le lundi : aucun mail, le dire dans le compte rendu.
     - Lancer `node outils/relance-lunch.js` avec ces options : il dit s'il faut écrire (`envoyer`) et donne l'objet et le HTML, à envoyer tels quels
       depuis la boîte du restaurant à l'adresse personnelle de Bastien **seulement** (jamais un autre destinataire ; l'adresse ne s'écrit pas dans
       ce dépôt). Puis relire le mail envoyé (Gmail retire les fonds de couleur : le bouton tient sur sa bordure et son texte foncé souligné). Type `dossier` (lundi) : joindre le PDF du dernier dossier. Type `relance` (mardi) : pas de pièce jointe.
     - Un seul mail de chaque type par semaine (la question « site ou dossier ? » : une fois par jour, tous les jours tant que l'écart dure) ; rien si le lunch est validé ou déjà en caisse. « À mettre à jour d'abord » → refaire le point 1, relancer.
     - Un mail envoyé par nous n'est **jamais** une validation, même s'il contient les mots « je valide » : seule compte une réponse de Bastien.
     - Test : `node outils/relance-lunch.test.js` (aucun envoi).
- À trancher par Bastien (chantier mwp625lhho) : relance le mardi à 18 h et second passage le jeudi à 9 h pour le site **et** la caisse ; il faut deux tâches planifiées de plus,
  que l'agent ne crée pas de lui-même. Premier envoi réel du dossier du lundi à vérifier le 21/12/2026.
- Limites : le bandeau sans date (« lunch de la semaine ») n'est jamais traité comme un écart, sa semaine est inconnue ;
  un choix du menu du dossier reçu après mercredi 10 h 23 ne change que la caisse, pas le bandeau du site ;
  la carte « Lunch à choisir » disparaît le lundi de fin de semaine, avec le dossier suivant ;
  la relance part au passage de 13 h 17 le mardi (et non à 18 h), ou à celui de 23 h 17 si le premier n'a pas eu lieu ; le jeudi, c'est le
  rattrapage du point 2 qui remplace un second passage de l'agent du mercredi (caisse seulement) : le bandeau du site n'est mis à jour que par
  l'agent du mercredi ; une validation reçue le jeudi n'est en caisse que vers 23 h 17, donc pour le vendredi ; la consigne de l'agent du mercredi
  ne dit pas que nos mails ne valent pas accord (c'est écrit dans le mail lui-même) ; le QG ne sait pas si le mail est parti, il le demande.

## Reel à filmer : `tournage.json` (chantier hp1f0u69hw)

- **Journée ▸ Reel à filmer** (après « J'ai besoin de toi », si le QG est relié ; rien le mercredi) : un reel en entier (plans mot pour mot),
  les autres en une ligne. Montré : le premier non filmé, non reçu, dont la **publication prévue** (`jour`) n'est pas passée ; sinon le plus ancien
  en retard, jusqu'à `fin` ; **Voir les plans** ouvre un autre reel. Un reel filmé mais pas déposé est rappelé jusqu'à `fin` + 14 jours. Boutons : **Déposer la vidéo** (dossier Drive du reel) et **C'est filmé** (note sur le téléphone, `phx_tournage`, annulable).
- Reel qui montre un plat du lunch (`lunch:{au, mots, plat}`) : « En attente » tant que `lunch.json` ne finit pas à `au` ou ne contient aucun des
  `mots` (mot entier, singulier accepté au pluriel), et le dimanche (pas de lunch).
- `tournage.json` (public, **jamais lu par la caisse**, fusion à toute heure) : `{_commentaire, maj, reels:[{id, pack, titre, jour, heure, fin, note?, lunch?, plans:[…],
  dossier, recu}]}`. `id` = `<jour>-<n>`, **jamais réutilisé**. Ni légendes, ni chiffres Instagram, ni prix d'achat, ni nom d'une personne.
- **Consigne pour l'agent Évolution du QG (Phénix), à chaque passage** :
  1. Pour chaque reel sans `recu`, lire son dossier Drive (`dossier`) : au moins une vidéo dedans → `recu` = date du dépôt (heure de Madrid). Une vidéo
     posée à la racine de « Phoenix Studio – Rushes » : la rattacher seulement si son nom le dit, sinon ne rien cocher et le signaler dans le compte rendu.
  2. Lundi (ou dès qu'un nouveau mail « Phoenix Studio — Pack reels semaine du … » est arrivé) : créer dans « Phoenix Studio – Rushes » un sous-dossier
     par reel (« Reel JJ-MM - titre »), **ajouter** les reels du pack (titre et plans mot pour mot, consignes résumées), garder ceux du pack en cours
     sans `recu` jusqu'à `fin` + 14 jours (filmés, peut-être pas déposés), retirer ensuite, et ceux qui ont `recu` depuis plus de 7 jours. `maj` = date du jour.
  3. Vérifier que le dossier Rushes n'est partagé avec personne : les liens sont publics, pas le contenu. S'il est partagé par lien, le signaler à Bastien.
  4. Tout passe par une PR ; pas de PR si rien ne change.
- Limites : la fermeture suit les passages de l'agent et la fusion de sa PR (jusqu'à 14 h d'attente) ; seul le compte Google de Bastien ouvre les dossiers ; le premier clip
  suffit à compter le reel comme reçu ; le dépôt depuis l'app installée n'a pas été essayé sur le téléphone de Bastien.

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

## Carte de l'équipe : l'équipe modifie la carte, Oscar relit, Bastien décide (chantier e5a3f7b691)

- **Caisse ▸ bouton du serveur ▸ « ✏️ Carte de l'équipe »** (sans code du patron) : la personne connectée ajoute un plat ou une boisson
  (nom, prix, rayon, cuisine/bar) ou corrige le nom, le prix, le rayon, l'envoi d'un produit, et peut le marquer « Épuisé ce soir »
  (journal de la journée, avec son prénom). **Menus composés** (correction du 31/12) : « + Menu » crée un menu (nom, prix par personne,
  rayon, services dans l'ordre : 1 à 8 services, 1 à 6 plats chacun) ; un menu existant se rouvre pour changer prix et services.
  Le moteur n'accepte des services que sur un nouveau menu ou sur un produit qui est **déjà** un menu (un plat ne devient jamais un menu
  ici) ; un menu part toujours en cuisine. Pas de suppression, pas de masquage, ni allergènes, description, options, prix du jour,
  coup de cœur, ni **Menu Dégustation** : tout cela reste au **Mode gérant**, inchangé (code du patron).
- Garde-fous (tablette **et** moteur) : prix de 0 à 200 € ; une baisse de plus de 30 % demande un deuxième appui (comptée depuis l'état
  d'avant le premier changement pas encore décidé) ; un produit modifié entre-temps sur une autre caisse est refusé (« rouvre le produit ») ;
  deux tablettes qui créent le même produit : le second reçoit un suffixe (si le serveur l'a corrigé entre-temps, sa correction
  attend sous le nouvel identifiant : aucune copie sous l'ancien) ; un produit supprimé en Mode gérant ne revient pas. Menu : prix > 0.
- Envoi `caisse_carte_equipe` (par paquets de 5), signé par le **jeton de la tablette, qui doit appartenir au prénom** (pas de repli sans
  jeton). En attente sur la tablette (`phx_carte_file_eq`, « ⏳ ») tant que le réseau ou le moteur manque ; retiré après 20 h sans envoi ;
  bouton « Annuler mes changements en attente ». Un changement du patron sur le même produit passe devant.
- Moteur : « Carte caisse » est écrite tout de suite (MajPar « <prénom> (équipe) ») ; l'onglet **« Carte equipe »** garde une ligne ouverte
  par produit (Avant = état avant le premier changement non décidé, Après, Par, Quand = heure de la tablette, Statut « à revoir »).
  De 23 h à 4 h, **Oscar** relit (prix et %, nom, rayon, doublon, majuscules / espaces, ventes du jour une fois le Z arrivé dans
  Ventes_Produits, « jamais vendu sur 30 jours ») et tient **une** tâche « Changements de carte du jour : N à valider » (action `carte`).
- **QG ▸ À faire** : « Voir les changements » (avant / maintenant / revue ; pour un menu, ses services) → **Garder** (« validé ») ou **Revenir en arrière** / **Retirer ce
  produit** (deuxième appui) ; **Garder tout** (deuxième appui, seulement ce qu'Oscar a relu). Action `carte_equipe_decide` (code du patron).
  Revenir : l'ancienne ligne de « Carte caisse » revient, ou la ligne disparaît (produit de la carte d'origine ou nouveau) ; refusé si le
  produit a changé depuis. Un changement repris en Mode gérant passe « remplacé (gérant) ». Plus rien à revoir : la tâche se ferme.
- Limites : les autres tablettes voient le changement à leur prochain tirage de la carte (5 minutes au plus, ou à l'ouverture) ; un
  serveur qui se déconnecte laisse ses changements en attente sur la tablette jusqu'à sa reconnexion (20 h au plus) ; les ventes d'un
  produit au prix du jour se lisent par le nom de la ligne ; les doublons avec la carte d'origine viennent de la tablette.

## Compte rendu de chaque passage de l'agent Évolution du QG (chantier hc9p3dbnvu)

- **Consigne pour l'agent Évolution du QG (Phénix), à chaque passage, à la fin** : envoyer depuis la boîte du restaurant **à elle-même**
  un mail d'objet `[QG] Passage Évolution — JJ/MM HH h MM` (heure de Madrid du début du passage), corps en texte simple : une ligne par
  mission et par chantier (fait + lien, en attente et de quoi, sauté et pourquoi), le nombre de tests passés, les leçons ajoutées.
  Jamais de nom de client, d'adresse ni de numéro. Ce mail est le seul ; il ne remplace pas la notification à Bastien.
- Ces mails ne sont **ni** des chantiers **ni** des réponses de Bastien : l'agent les ignore dans ses recherches (`[QG] Évolution acceptée`,
  `[QG] Réponse — mission`), et Léa ne les trie pas.
- Le moteur (`vlgPassagesLus_` avant le verrou, `vlgPassagesSuite_` sous le verrou) en fait une ligne « 🏗️ Passage de l'agent Évolution du
  JJ/MM à HH h MM : … » dans `Village_Journal` (Phénix, pôle dir ; l'heure affichée est celle de l'envoi du mail, celle de l'objet est le début du passage), une seule fois par mail, 450 caractères au plus, adresses et numéros
  retirés. Sans compte rendu depuis plus de 26 h : une ligne « ⚠️ Aucun compte rendu de l'agent Évolution du QG depuis … » par jour, tant que
  le silence dure. Gmail en panne : rien écrit, aucune alerte.
- Limites : seuls les mails des 3 derniers jours sont lus ; un compte rendu rangé par Gmail dans les indésirables n'est pas lu (il compte alors
  comme un silence) ; le moteur ne lit pas le contenu des chantiers, il recopie ce que l'agent écrit.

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
