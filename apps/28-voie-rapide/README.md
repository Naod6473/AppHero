# 28 · Voie rapide

> Fonce sur l'autoroute en vue cockpit et slalome dans le trafic. Plus tu frôles de près, plus le score grimpe. Jusqu'au crash.

Jour 28/30 du défi [Apphéro](https://apphero.cloud), case du mardi 15 décembre 2026. Défi : « Idée d'un abonné ».

## C'est quoi

- Un jeu de conduite arcade en vue conducteur : la voiture accélère toute seule, on ne fait que diriger.
- Frôler les autres véhicules fait monter le combo (jusqu'à ×10). Score = distance × vitesse × combo.
- Quatre voitures, quatre décors reliés par des tunnels, le jour, la nuit, la pluie.
- Un pilote dans le rétroviseur qui réagit à la conduite. En option, la caméra lui fait imiter le joueur (l'image ne quitte pas l'appareil).

## Comment c'est rangé

- `index.html`, `logo.svg`, `media/` : la page de présentation.
- `source/` : le jeu (Vite + TypeScript + Three.js). Tout est expliqué dans [`source/README.md`](source/README.md).
- `build.mjs` : appelé par le build du site (`"build"` dans `app.json`). Il construit le jeu et range le tout dans `dist/` : la page à la racine, le jeu dans `jeu/`.

## Lancer le jeu en local

```
cd apps/28-voie-rapide/source
npm install
npm run dev
```
