# 22 · Seed phrase

> Une vraie phrase de récupération de 24 mots, tirée au hasard dans ton navigateur. Rien ne bouge, rien n'est envoyé.

Jour 22/30 du défi [Apphéro](https://apphero.cloud), sortie le mercredi 9 décembre 2026 à 18 h. Défi : « Sans aucune animation ».

## C'est quoi

- Une page sobre qui affiche, d'un coup, une phrase de récupération BIP39 de 24 mots, numérotés de 1 à 24.
- Aucune animation, aucune transition, aucun effet au survol.
- Trois boutons : **Nouvelle phrase** (recharge la page), **Copier** (les 24 mots séparés par des espaces), **Imprimer** (seulement la grille).

## Comment c'est fait

- `app/index.html` : un seul fichier HTML, CSS et JavaScript, sans bibliothèque.
- 256 bits d'aléa avec `crypto.getRandomValues`, somme de contrôle = les 8 premiers bits du SHA-256 (`crypto.subtle`), découpage en 24 groupes de 11 bits, liste anglaise officielle BIP39 (2 048 mots, SHA-256 `2f5eed53…24dbda`).
- Vérifié avec la bibliothèque de référence `mnemonic` (Trezor) sur 300 phrases : toutes valides.
- Face au quantique, l'algorithme de Grover divise la sécurité par deux en bits : il reste 128 bits.
- Polices IBM Plex Mono et IBM Plex Sans (OFL, `app/fonts/OFL.txt`), servies par le site.
