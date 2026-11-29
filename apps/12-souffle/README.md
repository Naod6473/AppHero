# 12 · Souffle

> Trois minutes pour faire redescendre la pression. Ondine gonfle, Ondine se dégonfle, tu respires avec elle.

Jour 12/30 du défi [Apphéro](https://apphero.cloud), sortie le dimanche 29 novembre 2026 à 18 h. Défi : « 2 h chrono ».

## C'est quoi

- Une séance de cohérence cardiaque guidée par Ondine, la mascotte d'Apphéro, qui gonfle et se dégonfle au rythme du souffle.
- Chrono : 1, 3 ou 5 min, ou personnalisé (1 à 30 min). L'anneau autour d'Ondine se remplit avec le temps.
- Rythmes : 5-5 (cohérence), 4-6 (apaiser), 4-7-8 (dormir).
- Son guide, vibration, mode yeux fermés (écran noir), musique de fond si un fichier `jeu/musique/detente.mp3` est présent.

## Comment c'est fait

- `jeu/index.html` : un seul fichier HTML, CSS et JavaScript, sans bibliothèque.
- Ondine est dessinée en SVG ; la respiration la déforme à chaque image (échelle, rebond, couleur, visage).
- Le son guide est fabriqué avec Web Audio. L'écran reste allumé pendant la séance (Wake Lock).
- Réglages et séances du jour gardés dans le navigateur (localStorage). Rien n'est envoyé.
