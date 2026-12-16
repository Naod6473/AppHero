# 11 · Excuse du jour

> Un mot d'excuse tout prêt pour ton retard. Absurde, mais crédible. Tamponné VALIDÉ.

Jour 11/30 du défi [Apphéro](https://apphero.cloud), sortie le samedi 28 novembre 2026 à 18 h. Défi : « Idée perso ».

## C'est quoi

- Une feuille de cahier à grands carreaux, un mot d'excuse écrit au stylo bleu, signé, et tamponné VALIDÉ en rouge.
- L'excuse du jour est la même pour tout le monde. Le bouton « Une autre excuse » en fabrique une nouvelle (plus de 120 000 possibles).
- Pour le boulot, l'école ou un rendez-vous (là, on tutoie).
- Copier le mot, ou le partager sur X. Barre d'espace sur ordinateur.

## Comment c'est fait

- `jeu/index.html`, `jeu/style.css`, `jeu/app.js` : HTML, CSS et JavaScript, sans bibliothèque.
- `jeu/excuses.js` : les morceaux d'excuses (ouverture, cause, complication, fin), assemblés au hasard.
- L'excuse du jour vient d'un hasard « à graine » : la date du jour, donc la même pour tout le monde.
- Les lignes Seyès sont en CSS, le grain du tampon est un filtre SVG, le « tchac » et le stylo sont fabriqués avec Web Audio.
- Polices : Caveat et Special Elite (SIL Open Font License), servies depuis le dossier de l'app.
