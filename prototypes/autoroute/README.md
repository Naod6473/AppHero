# Voie rapide (prototype, case à choisir)

> On file sur l'autoroute en vue cockpit, on frôle les voitures, la nuit tombe.

Jeu de conduite arcade, inspiré du « slalom dans le trafic » en vue intérieure, sans reprendre de jeu existant.

## Jouer en local

```
cd prototypes/autoroute
npm install
npm run dev
```

Puis ouvrir l'adresse affichée (sur le téléphone : l'adresse « Network », même Wi-Fi).

## Ce qu'il y a

- Vue conducteur : capot rouge, tableau de bord années 80, compteurs à aiguilles (vitesse, régime), volant et mains qui tournent, rétroviseur central et rétro gauche (rendus en direct).
- Autoroute infinie à 4 voies : glissières, mur antibruit, lampadaires, portiques « SORTIE », ville sur les côtés et skyline au bout, train qui passe sur la gauche.
- Accélération automatique (130 → 265 km/h), on ne fait que diriger, de façon analogique.
- Trafic dans le même sens : voitures, citadines, vans, semi-remorques. Une vitesse par voie, et à chaque apparition on vérifie qu'il reste toujours un passage.
- Frôlement : flou et aberration sur les bords, traits de vitesse, « whoosh », combo jusqu'à x8.
- Cycle jour/nuit (coucher de soleil → nuit → aube → jour), pluie avec gouttes sur le pare-brise et essuie-glaces automatiques.
- Aucun HUD : le score et les km sont sur l'écran de l'autoradio.
- Crash : secousse, pare-brise fissuré, ralenti, écran de fin, record gardé dans le navigateur.
- Vue extérieure en bonus (V ou bouton œil). Son coupé avec M.
- Sons et musique synthwave générés en direct (Web Audio), aucun fichier audio.

## Contrôles

- Clavier : ← → ou A / D (Q / D en AZERTY).
- Téléphone : glisser le doigt, ou incliner le téléphone (au choix sur l'écran titre ; iOS demande l'autorisation).
- Manette : stick gauche ou croix, A pour démarrer.

## Technique

Vite + TypeScript + Three.js, sans moteur physique (collisions boîte contre boîte).
Le joueur reste en z = 0 et c'est le monde qui défile (pas de dérive de précision sur les longues parties).
Décor recyclé (instancing pour les tirets, joints, lampadaires, immeubles), une passe de post-traitement maison.

- `src/main.ts` : boucle de jeu, score, crash, interface
- `src/world.ts` : ciel, route, décor, train, pluie
- `src/traffic.ts` : véhicules low-poly, apparition, frôlements, collisions
- `src/cockpit.ts` : habitacle, compteurs, autoradio, rétroviseurs, gouttes et essuie-glaces
- `src/env.ts` : cycle jour/nuit et météo
- `src/fx.ts` : flou radial, aberration, traits de vitesse, flash
- `src/audio.ts` : moteur, vent, pluie, crissements, crash, musique
- `src/input.ts` : clavier, doigt, gyroscope, manette

Pour l'intégrer à une case : copier le dossier dans `apps/NN-nom/jeu/` (ou ajouter un `"build"` dans l'`app.json`).
