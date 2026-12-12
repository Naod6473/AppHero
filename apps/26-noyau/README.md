# 26 · NOYAU

> Ronge des planètes pixel par pixel jusqu'au noyau, ramasse leurs débris et rentre à la base avant la panne sèche.

Jour 26/30 du défi [Apphéro](https://apphero.cloud).

## C'est quoi

Un shooter incrémental en pixel art, vu du dessus. Chaque planète est faite de couches de pixels : on tire, les pixels se détachent et deviennent des débris à ramasser. Quand on touche le noyau, la planète devient critique puis explose en un nuage de pixels. On rentre à la base pour déposer le butin, faire le plein et améliorer le vaisseau.

- 5 vaisseaux (Flèche, Bloc, Losange, Trident, Aiguille), 4 armes (canon, tir triplé, missiles, perforant), 4 modules.
- Sentinelles à laser, drones kamikazes, lanceurs de missiles, bastions, nuées de pixels vivantes, et deux boss.
- Planètes instables, en cristal ou coffres, tempêtes de météores, trou noir errant, cargo à piller, zones (glace, nébuleuse, zone rouge).
- Combo de récolte, missions, avant-postes, téléporteur, renaissance contre des noyaux.
- Clavier et souris, manette, ou deux joysticks tactiles sur mobile (portrait et paysage).

## Contrôles

ZQSD / WASD / flèches pour piloter, souris pour viser, clic gauche pour tirer, Espace ou clic droit pour esquiver, Maj pour le boost, F pour une balise, T pour le téléporteur, Échap pour la pause.

## Code

Le jeu est servi déjà construit (`index.html` et `assets/`). Les sources sont dans `source/` : Vite, TypeScript et PixiJS v8, avec un framebuffer basse résolution agrandi en nearest-neighbor.

```
cd source
npm install
npm run dev
```

Police Silkscreen (SIL Open Font License). Tous les sons sont générés par la Web Audio API.
