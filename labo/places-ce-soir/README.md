# Labo — « Il reste des tables ? » (prototype du 25/12/2026)

Quand la salle est vide, l'équipe prépare en deux appuis un message daté en FR/ES/EN/NL
(statut WhatsApp, Facebook, post Google, discussion WhatsApp) : service et date du jour,
tables libres, un vrai atout de la Brasserie Phoenix, et le WhatsApp pour réserver.

- Pourquoi : sur la plateforme TheFork, 38 % des réservations se font moins de 3 h avant le repas
  (TheFork Radar 2027, rapporté par amuse-media.com le 22/12/2026). La Brasserie Phoenix n'utilise pas
  TheFork : que ces clients de dernière minute réservent par WhatsApp est une hypothèse à vérifier.
  En basse saison, le Labo du 01/12 a relevé au plus 7 tables encaissées sur un service
  (onglet Ventes caisse, 15–30/11, ligne Labo hrut853q0s).
- `index.html` + `places.js` : service proposé selon l'heure de Madrid jusqu'à 1 h avant la fermeture
  de la cuisine ; horaires de cuisine, fermetures et jours « complet » (journée ou seulement midi / soir)
  relus dans `data/infos.json` du site public à l'ouverture puis chaque heure (copie de secours du 25/12
  si le site ne répond pas ; partage bloqué 6 s au plus pendant la lecture) ; mercredi refusé.
- Le message porte toujours le jour et la date (une story ou un statut reste visible 24 h).
- Rien n'est affirmé par défaut : la personne choisit le nombre de tables (« Quelques » ou 1 à 6) avant
  de pouvoir partager. Atouts : pierre de lave, pâtes fraîches, fruits de mer, terrasse, lunch du chef
  17,90 € (le midi seulement).
- Rien ne part seul : « Partager » ouvre le choix d'appli du téléphone ; « WhatsApp » ouvre une
  discussion avec le texte ; « Copier ». C'est du texte : une story Instagram demande une photo.
  Le texte est recalculé à l'appui ; si le service choisi est passé, la page prévient et ne bascule
  jamais seule sur l'autre service.
- Gardé sur le téléphone : atouts et langues (`phx_places_choix`). Jamais le nombre de tables ni la terrasse (faits du jour) ; une page restée ouverte la nuit oublie tout le lendemain.
- À confirmer par Bastien : le lunch n'est pas proposé le dimanche (QG.md, reel lunch : « le dimanche
  (pas de lunch) », règle aussi appliquée dans `qg.html`) ; aucune source publique ne le dit.
- Limites : la page ne lit ni les réservations ni le plan de salle ; le prix du lunch est écrit dans
  `places.js` et un test vérifie qu'il est toujours celui de `lunch.json` ; un test vérifie aussi que
  la copie de secours suit `infos.json` ; aucun lien depuis le QG ni la caisse tant que ce n'est pas accepté.
- Tests : `node labo/places-ce-soir/test-places.js` (63) et `python3 labo/places-ce-soir/e2e-places.py` (53).
