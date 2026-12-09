# L'usine à jeux Python (en attente d'une case)

Générateur de mini-jeux Python : on choisit un jeu parmi 10 (Snake, 2048, Morpion, Tetris, Pong, Casse-briques, Démineur, Puissance 4, Pendu, Échecs), on le règle (vitesse, taille, couleurs…), le code Python complet se met à jour et on y joue dans la page (Pyodide 0.27.7 + pygame-ce).

Prévu pour la case 23 (défi Python), remplacé le 9/12 par une autre app. Code gardé pour une autre case.

- `app/index.html` + `app/usine.js` : l'interface (rayons qui tournent).
- `app/jeux/*.py` : les 10 jeux, chacun lançable chez soi avec `pip install pygame-ce` puis `python <jeu>.py`.
- Reste à faire : tester les 7 nouveaux jeux dans le navigateur, page de présentation, app.json, médias.
