# 23 · Vivarium

> Dessine quelques cellules, lance, et regarde la vie se débrouiller : une infection qui ronge un tissu, le Jeu de la vie, Lenia. Tout est calculé en Python.

Jour 23/30 du défi [Apphéro](https://apphero.cloud), sortie le jeudi 10 décembre 2026 à 18 h. Défi : « Python ».

## C'est quoi

Un automate cellulaire : une grille de cases qui vivent ou meurent selon quelques règles simples.

- **Infection** : un tissu vivant rongé par trois parasites qui poussent en labyrinthe, le Ver, le Lierre et le Corail. Ils mangent la chair, meurent de faim en laissant une nécrose qui cicatrise, se battent entre eux. Réglages : défense de la chair, spores dormantes. Outil Antidote.
- **Jeu de la vie** (B3/S23), **Couleurs** (les naissances mélangent les couleurs des parents), **Labyrinthe** (B3/S12345), **Lenia** (version continue).
- Dessin au doigt ou à la souris, formes célèbres (planeur, canon à planeurs de Gosper, vaisseaux, pulsar, gland, Orbium), vitesse, taille de grille de 64 à 256.
- Capture en PNG ou en GIF de 3 secondes.

## Comment c'est fait

- `app/moteur.py` : tout le calcul, en Python avec NumPy (voisines par `np.roll`, Lenia par `np.fft`). Il produit directement l'image RGBA de chaque génération.
- `app/index.html` : l'interface. Elle charge [Pyodide](https://pyodide.org) 0.27.2 et NumPy depuis cdn.jsdelivr.net, exécute `moteur.py`, puis lit l'image produite par Python sans copie (`getBuffer`).
- `app/gifenc.js` : [gifenc](https://github.com/mattdesl/gifenc) 1.0.3 (MIT) pour les GIF.
- Orbium : catalogue de Lenia de Bert Chan ([Chakazul/Lenia](https://github.com/Chakazul/Lenia)).
- Polices Syne, Instrument Sans et JetBrains Mono (OFL, `app/fonts/OFL.txt`).

Pour essayer le moteur sans navigateur :

```
pip install numpy
python -c "import moteur as m; m.reset(64, 'vie'); m.hasard([255, 0, 0]); m.step(100); print(m.population())"
```
