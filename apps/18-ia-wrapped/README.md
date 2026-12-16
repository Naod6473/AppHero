# 18 · IA Wrapped

> Ton année avec l'IA, façon Wrapped : un prompt, la réponse de ton IA, et ta vidéo parodique est prête.

Jour 18/30 du défi [Apphéro](https://apphero.cloud), sortie le samedi 5 décembre 2026 à 18 h. Défi : « Un seul fichier ».

## C'est quoi

1. **Copie le prompt** et colle-le dans Claude, ChatGPT, Gemini… Ton IA répond avec tes stats de l'année, en JSON.
2. **Colle sa réponse** : l'app retrouve le JSON même avec du texte autour, reconnaît ton IA (nom, logo, mascotte) et crée ton Wrapped.
3. **Ton Wrapped** : 13 slides animées (44 s) qui se mettent à jour en direct. À partager en vidéo (MP4 ou WebM) ou en image JPG récap (1080 × 1920, toutes les stats sur une carte), aussi en GIF (405 × 720, 12 i/s) ou en page HTML autonome, et un texte prêt à poster avec tes 3 plus gros chiffres.

## Comment c'est fait

- `app/index.html` : un seul fichier HTML, CSS et JavaScript, sans build ni serveur. Polices et gif.js passent par un CDN.
- Tout est dessiné dans un canvas 720 × 1280 par `drawFrame(t)`, à partir de l'objet `data` : on peut rejouer n'importe quel instant.
- La vidéo : `canvas.captureStream(30)` + `MediaRecorder`, une boucle exacte. Le GIF : gif.js, worker chargé en Blob, sans tramage.
- L'export HTML réutilise le moteur de la page (le script `#engine`) avec tes données et la police embarquée : il marche hors ligne.
- Ton dernier Wrapped est gardé sur ton appareil (localStorage) pour le retrouver.

Parodie, aucun lien avec Spotify ni avec une IA.
