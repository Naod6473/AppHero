# 19 · Fake It SaaS

> Le SaaS pour faire semblant d'avoir un SaaS : faux chiffres, fausses courbes, vraies captures à partager.

Jour 19/30 du défi [Apphéro](https://apphero.cloud), sortie le dimanche 6 décembre 2026. Défi : « Avec un chat dedans ».

## C'est quoi

- Tu donnes un nom de startup et une phrase d'accroche (ou tu laisses le dé inventer).
- Tu obtiens un tableau de bord : MRR, ARR, clients, churn, valorisation, et une courbe en crosse de hockey qui monte en direct.
- De faux paiements tombent en notification, avec un bruit de caisse.
- Curseur « Niveau de mensonge » (modeste, ambitieux, licorne, décacorne) et trois boutons : lever des fonds, pivoter vers l'IA, un investisseur arrive.
- Cinq designs : Licorne violette, Épuré, Crypto nuit, Tableur 2003, Grand groupe.
- Trois captures à partager : le tableau de bord (16:9), la pluie de paiements sur l'écran du téléphone (4:5), le cap franchi (« 10 M€ d'ARR »).
- Un site vitrine généré (faux logos clients, témoignages, tarifs) et des posts LinkedIn / X prêts à copier.
- Le chat du défi : il dirige la société, dans les conditions générales.

## Comment c'est fait

- `app/index.html` : un seul fichier HTML, CSS et JavaScript, sans bibliothèque.
- Courbes et captures dessinées dans des `<canvas>`, aux couleurs du design choisi.
- Bruit de caisse fait avec Web Audio.
- Tes réglages restent sur ton appareil (localStorage).
- Tous les chiffres, entreprises et témoignages sont inventés. Les captures portent une petite mention « Chiffres imaginaires ».
