# 19 · Fake It SaaS

> Le SaaS pour faire semblant d'avoir un SaaS : faux chiffres, fausses courbes, vraies captures à partager.

Jour 19/30 du défi [Apphéro](https://apphero.cloud), sortie le dimanche 6 décembre 2026. Défi : « Avec un chat dedans ».

## C'est quoi

- Tu donnes un nom de startup, une phrase d'accroche, ton prénom et la date de lancement (ou tu laisses le dé inventer).
- Un tableau de bord jour par jour : MRR, clients payants, revenu net, visiteurs, conversion, churn, avec 7 j / 30 j / 90 j / depuis le lancement.
- Plus de stats : entonnoir, mouvements du MRR, rentabilité (dépenses, marge), sources de trafic, formules, pays, panier moyen, LTV, CAC, rétention par cohorte.
- Le direct : nouveaux abonnés, essais gratuits, résiliations, remboursements, cartes refusées. Notifications et son désactivables.
- Niveau de mensonge (side project, indie qui décolle, startup, licorne), 4 scénarios de courbe, Lever des fonds, Pivoter vers l'IA, Un investisseur arrive.
- « Rejouer depuis le lancement » : tout le parcours en 15 secondes, avec les caps franchis.
- Cartes réseaux pour X, Threads, Instagram (carré et story) et LinkedIn : appli mobile, tableau de bord, cap franchi, build in public, stats du mois, ma semaine, pluie de paiements, citation inspirante (satire des influenceurs SaaS et IA). Chaque carte a son texte à poster et se partage directement (feuille de partage sur téléphone ; sur ordinateur, le réseau s'ouvre avec le texte, l'image est enregistrée), avec ou sans le lien apphero.cloud/19.
- Stats de compte : captures téléphone 1080 × 1920 façon X, Threads, Instagram et Facebook (mise en page et ambiance, sans logo ni nom de réseau), impressions, vues, interactions, abonnés, courbes, meilleur post. Petite mention « Stats simulées » en bas à droite.
- 13 designs pour les chiffres (le tableau de bord et les cartes ; le reste de l'app ne change pas) : Licorne violette, Appli mobile sombre, Bento pastel, Apphéro jaune / rose / nuit, Portfolio crème / vert / nuit, Épuré, Crypto nuit, Tableur 2003, Grand groupe.
- Un site vitrine généré (faux logos clients, témoignages, tarifs).
- Le chat du défi : il dirige la société, dans les conditions générales.

## Comment c'est fait

- `app/index.html` : un seul fichier HTML, CSS et JavaScript, sans bibliothèque (+ deux polices).
- La simulation est déterministe (graine aléatoire) : mêmes réglages, mêmes chiffres.
- Graphiques et cartes dessinés dans des `<canvas>`. Bruits faits avec Web Audio.
- Tes réglages restent sur ton appareil (localStorage).
- Tous les chiffres, entreprises et témoignages sont inventés.
