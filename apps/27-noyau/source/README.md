# NOYAU

Shooter incrémental spatial en pixel art, vue du dessus : on ronge des planètes couche par couche jusqu'au noyau, elles explosent en nuages de pixels, on ramasse les pixels et on rentre à la base avant la panne sèche pour améliorer son vaisseau.

Jeu original, entièrement gratuit, sans aucun paiement ni achat intégré.

## Lancer le jeu

```bash
npm install
npm run dev        # serveur de dev (http://localhost:5173, accessible aussi depuis le téléphone sur le même Wi-Fi)
npm run build      # vérification TypeScript + build de production dans dist/
npm run preview    # sert le build de production
npm run build:web  # build léger pour l'hébergement (PixiJS via CDN) dans dist-web/
```

Node 18 ou plus récent.

## Contrôles

| | Ordinateur | Mobile | Manette |
|---|---|---|---|
| Piloter | ZQSD, WASD ou flèches | pouce gauche (joystick virtuel) | stick gauche |
| Viser | souris | automatique (cible la plus proche), ou pouce droit | stick droit (sinon visée auto) |
| Tirer | clic gauche maintenu (ou « Tir automatique » dans les réglages) | automatique dès qu'une cible est à portée, ou pouce droit | gâchette droite / A |
| Esquive (dash latéral, invulnérable un instant) | Espace ou clic droit | bouton Esquive | LB / X |
| Boost | Maj maintenu | bouton Boost maintenu | LT / B |
| Balise d'avant-poste | F | bouton Balise | Y |
| Téléporteur | T | bouton Téléport | Select |
| Pause | Échap ou P | bouton en haut à gauche | Start |

Le jeu marche en portrait et en paysage.

## Boucle de jeu

- Chaque sortie part de la base avec une réserve de carburant, qui baisse en volant, en tirant et même à l'arrêt.
- Tirer sur une planète détache ses pixels. Les couches profondes sont plus dures. Toucher le noyau rend la planète **CRITICAL** : un trou noir se forme puis elle explose en un grand nuage de pixels, avec la valeur totale affichée.
- Les pixels sont attirés quand on passe près d'eux. Il faut les **déposer à la base** (flèche et distance en haut de l'écran).
- Plus on s'éloigne, plus les planètes sont grosses, dures et riches, et plus les **sentinelles** arrivent souvent et nombreuses (« Sentinels incoming! ») : lasers violets après un temps de charge visible, orbes rouges. Elles lâchent des pixels en explosant.
- Les **sabliers orange** donnent un bonus de 12 s : tir rapide, aimant ou bouclier.
- Vaisseau détruit ou panne sèche loin de la base : la sortie échoue et la moitié des pixels non déposés est perdue. Près de la base, la station remorque le vaisseau sans perte.
- À la base : bilan de la sortie et boutique (dégâts, cadence, moteurs, réservoir, aimant, coup critique, résistance). À chaque sortie, un nouvel univers est généré. La progression est sauvegardée dans le `localStorage`.

## Vaisseaux, armes, ennemis

- **Vaisseaux** (hangar de la base) : Flèche (équilibré), Bloc (PV +60 %, bouclier qui se recharge), Losange (dégâts et critiques), Trident (cadence, 2 canons latéraux), Aiguille (vitesse, carburant, aimant).
- **Armes** : Canon, Tir triplé, Missiles (tête chercheuse, cratère large, dégâts de zone), Perforant (traverse les ennemis et creuse un tunnel).
- **Ennemis** : sentinelles (lasers), drones kamikazes en essaim, lanceurs de missiles à tête chercheuse (qu'on peut abattre), bastions qui tirent des anneaux d'orbes. Plus on s'éloigne de la base, plus le mélange est dur.
- **Nuées** : certains secteurs abritent des nuées de pixels vivantes qui chassent le vaisseau et font des dégâts au contact. Chaque pixel abattu devient un débris.
- **Boss** : le Gardien (spirales d'orbes, salves, laser rotatif) et la Ruche (essaims de drones, missiles, anneaux d'orbes) apparaissent à 1 700 de distance puis tous les 2 000.
- **Combo** : ramasser sans interruption fait monter un multiplicateur (jusqu'à x5), perdu si tu es touché.
- **Planètes spéciales** : instable (son explosion déclenche une réaction en chaîne), cristal (vaut double mais renvoie une partie des tirs), coffre (lâche une caisse : module rare ou gros bonus).
- **Modules** (2 emplacements) : drone allié, tourelle arrière, aimant à impulsion, mines.
- **Événements** : tempête de météores, trou noir errant qui aspire tout, cargo à piller qui fuit.
- **Zones** : champ de glace (on glisse), nébuleuse (radar brouillé), zone rouge (gains x2, ennemis plus fréquents).
- **Station** : balises d'avant-poste à déployer (touche F, plein et réparations) et téléporteur de retour (touche T).
- **Renaissance** : tout recommencer contre des noyaux (+10 % de pixels et +4 % de dégâts chacun, pour toujours).
- **Missions** : trois à la fois, récompensées à la base.
- **Radar** en haut à droite (base, planètes, ennemis, sabliers). Sur mobile, deux joysticks fixes s'allument quand on les touche : direction à gauche, tir à droite.

## Technique

- **Vite + TypeScript + PixiJS v8** (WebGL).
- **Rendu pixel** : toute la scène est dessinée dans un framebuffer basse résolution (`Uint32Array`, environ 240 pixels sur le petit côté de l'écran), envoyé chaque image dans une texture PixiJS et agrandi par un facteur **entier** en nearest-neighbor. Les halos (sentinelles, lasers, orbes, base, sabliers) sont des sprites PixiJS en mélange additif par-dessus.
- **Planètes** (`src/planet.ts`) : grille `Uint8Array` d'indices de couche plus une grille de résistance. Les couches sont concentriques et déformées par des sommes de sinus, et la croûte a des bords « rongés ». Un impact enlève les cellules dans un rayon, et chaque cellule enlevée devient un débris de sa couleur.
- **Débris** (`src/debris.ts`) : pool de 100 000 particules en tableaux typés (structure de tableaux, liste libre, aucune allocation en jeu). 60 000 débris coûtent environ 1,5 ms de CPU par image (mesuré dans Chrome sans GPU).
- **Univers procédural** (`src/universe.ts`) : secteurs de 520 px générés à partir d'une graine autour du vaisseau, puis déchargés quand on s'éloigne. Les planètes entamées sont gardées en mémoire.
- **Collisions** : cercle contre cercle pour les vaisseaux et les projectiles. Pour les planètes, on lit la grille : les tirs avancent pixel par pixel pour ne jamais traverser une croûte fine.
- **Audio** (`src/audio.ts`) : tous les sons et la musique électronique sont synthétisés en direct avec la Web Audio API. Il n'y a aucun fichier audio.
- **Interface** : HTML/CSS par-dessus le canvas, police pixel **Silkscreen** de Jason Kottke (SIL Open Font License, via `@fontsource/silkscreen`). Les textes dans le monde (CRITICAL, +12,345) utilisent une petite police 3x5 originale (`src/font.ts`).

## Fichiers

```
src/main.ts      boucle, états (titre, jeu, pause, base), sauvegarde
src/game.ts      vaisseau, caméra, tir, carburant, base, bonus, rendu de la scène
src/planet.ts    génération et destruction des planètes
src/debris.ts    pool de particules
src/enemies.ts   sentinelles, drones, lanceurs, bastions
src/loadout.ts   vaisseaux et armes
src/swarm.ts     nuées
src/boss.ts      boss
src/events.ts    événements
src/modules.ts   modules
src/missions.ts  missions
src/station.ts   station et renaissance
src/universe.ts  génération procédurale par secteurs
src/upgrades.ts  améliorations et coûts
src/save.ts      localStorage
src/input.ts     clavier, souris, manette, joysticks tactiles
src/audio.ts     effets et musique synthétisés
src/hud.ts, src/screens.ts, src/style.css   interface
src/view.ts      PixiJS : texture du framebuffer, mise à l'échelle, halos
```

L'historique git suit les 6 étapes de construction (`git log`).
