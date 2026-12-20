# Labo — Checklist d'ouverture / fermeture et relevé des températures (11/12/2026)

**Idée** : Lightspeed K-Series « Tasks » (What's New, juin 2026 — jour non indiqué sur la page) :
checklists planifiées (récurrence, date de fin) et récapitulatif quotidien/hebdomadaire envoyé au gérant
avec le taux de réalisation.
https://k-series-support.lightspeedhq.com/hc/en-us/articles/51821808439579-What-s-New-June-2026-Service-insights-promotions-task-summary-emails-and-more

**Adapté à la Brasserie Phoenix** : une page téléphone/tablette, en FR/ES/EN/NL, que l'équipe coche à l'ouverture et à la
fermeture, avec le relevé des températures des froids (registre demandé par le plan d'hygiène APPCC).
Seuils : Real Decreto 3484/2000, art. 7.1 — congelées ≤ -18 °C, réfrigérées plus de 24 h ≤ 4 °C
(≤ 8 °C si moins de 24 h ; la page prend 4 °C, le plus prudent). https://www.boe.es/buscar/act.php?id=BOE-A-2001-809

## Ce que fait la page (`index.html`)

- Prénom une fois (gardé), onglets **Ouverture / Fermeture** (choisi selon l'heure de Madrid), grosses cases.
- Température : on tape le nombre (« 3,5 », « -18 », « −18 », « 3 °C ») → OK si dans la limite ; sinon
  « Trop chaud » et un appui sur l'action faite (porte refermée / produits déplacés / Bastien prévenu) ;
  « 18 » pour un congélateur → « signe moins oublié ? » avec un bouton « Oui, il fait vraiment 18 °C » (la panne passe
  alors en alerte et se consigne) ; frigo sous -5 °C → « relisez » puis confirmation ; valeur impossible → « relisez ».
- Un relevé enregistré ne se décoche pas : « Nouveau relevé (recontrôle) » garde l'ancien (affiché, dans le récap et le registre).
- Tâches hebdomadaires (un jour de la semaine) et mensuelles (jour 1 à 28) : un jour qui tombe un mercredi passe au
  jeudi ; non faite, la tâche reste affichée « en retard » jusqu'à la fin de sa période.
- Mercredi : « restaurant fermé », rien à cocher.
- **Récap WhatsApp / e-mail** : texte prêt (taux par moment, ce qui manque, températures hors limite avec l'action),
  sans destinataire ni envoi automatique : la personne choisit à qui l'envoyer.
- **Gérer la liste** : ajouter / retirer une tâche (un appareil retiré garde ses relevés dans le registre) (case, frigo, congélateur ; tous les jours / semaine / mois).
  La liste de départ est un **exemple générique** à adapter avec Clément (bandeau tant qu'elle n'est pas modifiée).
- **Registre CSV** des températures (jour, heure, appareil, °C, seuil, verdict, action, prénom), dans la langue de la page,
  séparateur « ; » et virgule décimale (Excel espagnol).
- Page laissée ouverte sur la tablette : nouveau jour à 5 h et onglet selon l'heure, vérifiés chaque minute et au retour
  sur la page (jamais pendant une saisie) ; un appui sur une page restée sur la veille ne coche rien, il recharge le jour.
- `?date=` / `?moment=` : `?date=` n'est accepté qu'en local (tests), jamais en ligne (pas de registre antidaté).
- Mémoire : `localStorage` (`phx_checklist_liste`, `phx_checklist_coches`, `phx_checklist_qui`, `phx_checklist_lg`),
  400 jours gardés ; mémoire bloquée → bandeau, la page marche quand même pour la séance.

## Limites (à régler dans la vraie version)

- **Une mémoire par appareil** : deux téléphones ne voient pas les cases l'un de l'autre. Prototype à utiliser sur
  UNE tablette (cuisine). La vraie version écrira dans un onglet du classeur (moteur), et le récap partira tout seul
  le soir à Bastien.
- Aucune donnée réelle n'est utilisée ni écrite ; la page n'est reliée ni au QG ni à la caisse.

## Tests

- `node labo/checklist/test-checklist.js` — 73 vérifications (coupure 5 h et changement d'heure, mercredi, échéances
  hebdo/mensuelles et passage d'année, lectures de températures, récap, CSV échappé, purge, 730 relevés < 200 ms).
- `python3 labo/checklist/e2e-checklist.py` — 76 vérifications (iPhone 13, parcours complet, panne de congélateur confirmée, recontrôle, appareil retiré, page restée ouverte la nuit, ?date= ignoré en ligne, rechargement, lendemain,
  mercredi, ajout/retrait, injection, CSV, 4 langues sans reste de français, 320 px sombre, zones ≥ 44 px, stockage
  bloqué, deux appareils).
