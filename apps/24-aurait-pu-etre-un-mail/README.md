# 24 · Aurait pu être un mail

> Le compteur qui calcule, en direct et au centime près, combien coûte ta réunion. En taximètre, en ticket de caisse ou en cours de bourse.

Jour 24/30 du défi [Apphéro](https://apphero.cloud), sortie le vendredi 11 décembre 2026 à 18 h. Défi tiré par la roue : « Qui calcule ».

## C'est quoi

- On règle qui est autour de la table (stagiaires, salariés, cadres, direction), on lance, et le coût grimpe en direct.
- Cinq skins, mêmes fonctions : **Taxi** (taximètre), **Ticket** (ticket de caisse), **Bourse** (terminal de cotation), **Plateau** (jaune Apphéro), **Mail** (sobre).
- « Un moment à facturer ? » : tour de table, « Vous m'entendez ? », retardataire… chaque moment est noté avec son prix.
- Équivalences (croissants, pizzas, pleins d'essence, mois de SMIC…), pause, plein écran, partage du total.

## Le calcul

Coût d'une heure = salaire brut annuel × 1,45 (charges patronales, ordre de grandeur) ÷ 1 607 heures travaillées par an (35 h).
Stagiaire : gratification sans charges. Les salaires de chaque profil se changent dans l'app.

## Comment c'est fait

- `app/index.html` : un seul fichier HTML, CSS et JavaScript, sans bibliothèque ni serveur. L'état est gardé dans le navigateur (`localStorage`), donc le compteur continue même si on ferme la page.
- L'écran reste allumé pendant la réunion (Wake Lock API, si le navigateur le permet).
- Polices Orbitron, Space Mono, IBM Plex Mono, Inter Tight, Rubik et Bagel Fat One (OFL, `app/fonts/OFL.txt`).
