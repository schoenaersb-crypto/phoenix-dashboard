# Labo — Allergènes (26/12/2026)

**Idée** : reprise du jeu de données ouvert `menuella/food-safety` (MIT) ; textes, codes et page écrits ici, rien n'est importé.
La caisse porte déjà des allergènes par plat, mais aucun n'est validé (`algv` = 0 partout au 26/12/2026).

**Ce que fait la page** : la cuisine ouvre un plat, corrige les 14 allergènes proposés, met son prénom et confirme. La fiche
client s'imprime ensuite en français, espagnol, anglais, néerlandais, allemand ou italien.

**Règles tenues** : un plat non confirmé porte « Demandez à notre équipe », jamais une supposition ; un nom ou une description
modifiés dans `caisse.html` annulent la confirmation ; lunch, menus et hors carte ne sont pas imprimés ; rien n'est envoyé.

**Limites** : le registre reste sur un seul téléphone (`phx_allergenes`). Les produits changés en Mode gérant sur la caisse ne
sont pas vus. Noms de plats allemands et italiens : l'anglais est utilisé, faute de traduction. Les boissons n'y sont pas.

**Tests** : `node labo/allergenes/test-allergenes.js` et `python3 labo/allergenes/e2e-allergenes.py`.
