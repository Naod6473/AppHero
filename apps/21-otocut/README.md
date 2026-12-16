# 21 · Otocut

> Glisse un son, on le débarrasse de ses silences : tes bruitages découpés en fichiers séparés, ou ton audio sans les blancs.

Jour 21/30 du défi [Apphéro](https://apphero.cloud), sortie le mardi 8 décembre 2026 à 18 h. Défi : « Idée perso ».

Version simplifiée d'[otocut.app](https://otocut.app) : seulement la découpe aux silences.

## C'est quoi

- **Sons séparés** : une piste de bruitages (des sons séparés par des silences) devient un `.zip` de WAV, un fichier par son, numérotés ou renommés un par un, avec `liste_sons.csv`.
- **Sans les blancs** : un audio ou le son d'une vidéo, sans ses silences, en un seul WAV.
- Réglages : seuil de silence (bouton Auto d'après le bruit de fond), silence minimum, son minimum, marge.
- Forme d'onde avec les passages gardés et les silences hachurés, écoute de chaque son, de tout à la suite.

## Comment c'est fait

- `app/index.html` : un seul fichier HTML, CSS et JavaScript, sans bibliothèque.
- Le navigateur décode le fichier (Web Audio). La détection est un portage de `detect_segments` et `estimate_threshold` d'Autocut (niveau RMS par fenêtre de 10 ms, seuil = bruit de fond + 12 dB).
- WAV 16 bits et `.zip` (sans compression) écrits à la main. Rien n'est envoyé.
- `app/pack-demo.mp3` : bruitages synthétiques du pack démo d'Otocut. Police Inter (OFL, `app/OFL.txt`).
