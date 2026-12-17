# Voie rapide, le jeu (app 28)

> On file sur l'autoroute en vue cockpit, on frôle les voitures, la nuit tombe.

Jeu de conduite arcade, inspiré du « slalom dans le trafic » en vue intérieure, sans reprendre de jeu existant.

## Jouer en local

```
cd apps/28-voie-rapide/source
npm install
npm run dev
```

Puis ouvrir `http://localhost:5173` (sur le téléphone : l'adresse « Network », même Wi-Fi).

Pour essayer la caméra (le pilote qui imite le joueur) comme elle tournera en ligne, lancer plutôt la version construite :

```
npm run build
npm run preview
```

Puis ouvrir `http://localhost:4173`. Avec `npm run dev`, la caméra marche aussi, mais le suivi du visage tourne
dans la page au lieu du worker (le serveur de développement ne sait pas servir ce worker), donc moins souvent.

La caméra ne marche que sur `localhost` ou en https : c'est une règle des navigateurs.
Sur un téléphone, il faut donc une adresse https (le site en ligne), pas l'adresse « Network ».

## Ce qu'il y a

- Écran titre : la voiture roule, vue de l'extérieur. On y choisit sa voiture et son décor de départ.
- Quatre voitures, chacune avec son habitacle, son capot, son moteur et son caractère :
  La Rouge (équilibrée, 265 km/h), La Puce (étroite, 225), Le Costaud (large et haut, 240), La Flèche (basse et rapide, 300).
- Quatre décors : Ville, Bord de mer, Désert, Montagne. Un tunnel tous les 3 km environ fait passer au décor suivant.
- Vue conducteur : capot, tableau de bord, compteurs à aiguilles (vitesse, régime), volant et mains qui tournent,
  rétroviseur central et rétro gauche rendus en direct.
- Accélération automatique, on ne fait que diriger, de façon analogique.
- Trafic sur les quatre voies, par rangées : il reste toujours un passage, mais il faut slalomer pour le prendre.
- Frôlements : FRÔLÉ, DE PRÈS, AU POIL !, plus ENTRE DEUX (passer entre deux véhicules) et SLALOM (enchaîner un côté puis l'autre).
- Score = distance × vitesse × combo. Le combo (jusqu'à ×10) monte à chaque frôlement et retombe si on reste
  quelques secondes sans frôler, ou si on racle la glissière. Tout est dans `src/rules.ts`.
- Cycle jour/nuit, pluie avec gouttes sur le pare-brise et essuie-glaces automatiques.
- Pas de HUD plaqué : le score et le combo sont projetés sur le pare-brise.
- Crash : secousse, pare-brise fissuré, ralenti, écran de fin, record gardé dans le navigateur.
- Vue extérieure en bonus (V ou bouton œil). Son coupé avec M.
- Sons et musique synthwave générés en direct (Web Audio), aucun fichier audio.

## Le pilote dans le rétroviseur

Le rétroviseur central montre le conducteur : un petit bonhomme low-poly, différent pour chaque voiture
(bandeau, bonnet, casquette, casque). Il cligne des yeux, jette un œil au rétro, se penche dans les virages,
sourit quand on frôle, écarquille les yeux quand ça passe au poil, râle quand le combo tombe, panique au crash.

Sur l'écran titre, le bouton « Mon visage anime le pilote » allume la caméra : le pilote imite alors le joueur
(tête, yeux, sourcils, bouche, clignements). Détails :

- Rien ne sort de l'appareil. L'image de la caméra n'est ni envoyée ni enregistrée : elle passe au suivi du visage,
  qui tourne dans la page et ne rend que quatorze nombres (`src/facepose.ts`).
- Le suivi utilise MediaPipe Face Landmarker (Google, licence Apache 2.0). Le moteur et le modèle sont servis
  avec le jeu, dans `mediapipe/` : aucun appel à un autre site. Ils ne sont chargés que si on allume la caméra.
- Le suivi tourne dans un worker, pour ne pas faire sauter d'images au jeu. Si le worker ne peut pas tourner,
  la page prend le relais, moins souvent.
- Le bouton n'apparaît que là où la caméra est possible (https ou localhost, hors cadre d'un autre site).
  Onglet caché : la caméra est mise en pause.

## Contrôles

- Clavier : ← → ou A / D (Q / D en AZERTY).
- Téléphone : glisser le doigt, ou incliner le téléphone (au choix sur l'écran titre ; iOS demande l'autorisation).
- Manette : stick gauche ou croix, A pour démarrer.

## Technique

Vite + TypeScript + Three.js, sans moteur physique (collisions boîte contre boîte).
Le joueur reste en z = 0 et c'est le monde qui défile (pas de dérive de précision sur les longues parties).
Décor et trafic en instancing. Rendu en trois passes : le monde, le post-traitement (flou de vitesse, vignette),
puis l'habitacle par-dessus, net. La résolution s'adapte toute seule pour tenir la cadence.

- `src/main.ts` : boucle de jeu, écran titre, crash, interface
- `src/rules.ts` : score, frôlements, combo
- `src/world.ts` : ciel, route, les quatre décors, tunnel, pluie
- `src/traffic.ts` : véhicules low-poly, rangées, frôlements, collisions
- `src/cars.ts` : les quatre voitures du joueur
- `src/cockpit.ts` : habitacle, compteurs, rétroviseurs, gouttes et essuie-glaces, voiture vue de l'extérieur
- `src/avatar.ts` : le pilote du rétroviseur
- `src/selfie.ts`, `src/face.worker.ts`, `src/facetrack.ts`, `src/facepose.ts` : caméra et suivi du visage
- `src/env.ts` : cycle jour/nuit et météo
- `src/fx.ts` : post-traitement, qualité adaptative
- `src/audio.ts` : moteur, vent, pluie, crissements, crash, musique
- `src/input.ts` : clavier, doigt, gyroscope, manette
- `scripts/face-assets.mjs` : avant `dev` et `build`, recopie le moteur du suivi depuis `node_modules`
  vers `public/mediapipe/` (le modèle `face_landmarker.task`, lui, est dans le dépôt)

## Pour les essais

- `?debug` expose `window.__vr` (pilote automatique `bot(1)` prudent ou `bot(2)` joueur, `advance(s)`, `god(true)`,
  `scenery(id)`, `tunnelIn(m)`, `freeze(true)`…).
- `?fixe` coupe la qualité adaptative.
- `?debug&noworker` : suivi du visage dans la page, sans worker. `?debug&badworker` : worker qui échoue, pour vérifier le relais.

## Sur le site

Le dossier parent (`apps/28-voie-rapide/`) porte la page de présentation et `build.mjs`, que le build du site appelle :
il lance `npm run build` ici (qui prépare aussi `mediapipe/`) et range le jeu dans `jeu/`, à côté de la page.
Le plus gros fichier, le moteur du suivi du visage, pèse 15 Mo. Sur le site, la fiche Apphéro flottante est coupée
(`<meta name="apphero-fiche" content="off">`) : un lien vers la page de l'app apparaît dans le menu à la place.
