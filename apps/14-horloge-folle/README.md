# 14 · Horloge folle

> L'heure ne tient pas en place : chaque seconde, ses chiffres explosent et se reconstruisent.

Jour 14/30 du défi [Apphéro](https://apphero.cloud), sortie le mardi 1er décembre 2026 à 18 h. Défi : « Que des animations ».

## C'est quoi

- Une horloge plein écran : heures en rose, minutes en jaune, secondes en cyan.
- Cinq styles : Particules, Glyphes, Code, ASCII, Dominos. Le mode fou change de style tout seul toutes les 8 secondes.
- Rien n'est jamais immobile : chaque seconde les chiffres se refont, et entre deux secondes ils tremblent, ondulent ou se balancent.
- Le doigt ou la souris dérange les chiffres, un appui fait tout exploser.

## Comment c'est fait

- `jeu/index.html` : un seul fichier HTML, CSS et JavaScript, sans bibliothèque, dessiné dans un canvas.
- Chaque chiffre est tracé hors écran avec la police Bagel Fat One, puis lu point par point pour savoir où poser les grains, les signes ou les dominos.
- Particules : des ressorts tirent chaque grain vers sa place. Dominos : chacun bascule avec un petit retard selon sa position, ce qui fait la vague.
- Glyphes, Code et ASCII partagent une grille de caractères (JetBrains Mono) ; l'ASCII choisit le caractère selon la densité du chiffre flouté.
- Rien n'est envoyé, rien n'est gardé.
