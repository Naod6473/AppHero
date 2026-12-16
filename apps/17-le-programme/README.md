# 17 · Le Programme

> Ta ville, ton budget, ton humeur, la météo : on te tire ton samedi et ton dimanche, heure par heure.

Jour 17/30 du défi [Apphéro](https://apphero.cloud), sortie le vendredi 4 décembre 2026 à 18 h. Défi tiré par la roue : « Pour le week-end ».

## C'est quoi

- Tu donnes ta ville, ton budget pour les deux jours, ton humeur (flemme, sortie, en famille, en amoureux, sportif) et la météo.
- L'app tire un planning du samedi (10 h → 22 h) et du dimanche (10 h 30 → 19 h).
- Un créneau ne te plaît pas : tu le relances, sans dépasser le budget.
- À la fin, une affiche à partager (image 1080 × 1350).

## Comment c'est fait

- `app/index.html` : un seul fichier HTML, CSS et JavaScript, sans bibliothèque ni serveur.
- Une centaine d'activités, chacune avec son prix, ses créneaux possibles, dedans ou dehors, et les humeurs qui vont avec.
- Le tirage avance dans un ordre au hasard et garde une part du budget pour chaque créneau ; s'il pleut ou fait froid, rien dehors.
- Tes réglages et ton dernier programme restent sur ton appareil (localStorage).
- Design : affiche de concert jaune à rayons, mélangée au style de simonvictor.fr (traits noirs, ombres pleines, onglets de dossier).
