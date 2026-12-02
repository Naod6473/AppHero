# 15 · Tetripe

> Des aliens bâtissent une antenne au fond du puits. Écrase-les avec tes pièces avant qu'ils appellent leur vaisseau.

Jour 15/30 du défi [Apphéro](https://apphero.cloud), sortie le mercredi 2 décembre 2026 à 18 h. Défi : « Idée perso ».

## C'est quoi

- Un jeu de blocs qui tombent, avec des aliens qui sortent d'un cratère au fond du puits et bâtissent une antenne.
- On les écrase en posant une pièce sur eux. Perdu si l'antenne touche la ligne rouge ou si le puits déborde.
- Entre deux vagues, on choisit une carte : un bonus contre un renfort alien.
- Sur téléphone : manette façon console (croix + A/B) ou gestes sur le puits.

## Comment c'est fait

- `jeu/index.html` : un seul fichier HTML, CSS et JavaScript, sans bibliothèque, dessiné dans un canvas.
- Rotation SRS avec décalages contre les murs, sac de 7 pièces, réserve, T-spin et combos.
- Musique et bruitages créés en direct avec la Web Audio API.
- Les records, le codex et le choix des commandes restent sur l'appareil (localStorage). Rien n'est envoyé.
- Police Pixelify Sans (SIL Open Font License).
