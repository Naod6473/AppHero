# 27 · The Midnight Pursuit

> Trois témoins d'un meurtre ont jusqu'au matin pour échapper au tueur. Un jeu de course en deux couleurs, raconté par la victime.

Jour 26/30 du défi [Apphéro](https://apphero.cloud), sorti le mercredi 16 décembre. Contrainte du jeu : **deux couleurs max**.

## C'est quoi

Un jeu de course façon polar noir. 23 h 40, quai n° 4 : un homme est abattu. Trois témoins, et le tueur les a vus. Une seule nuit pour lui échapper : 2 500 m, de 23 h 45 à 5 h 10. Ceux qui arrivent au bout ont droit à leur épilogue ; les autres inscrivent leur distance au tableau des survivants.

- **Trois témoins.** Le Vieux file au commissariat central, La Môme vers le car de 5 h 10, Le Borgne au port pour vendre le nom du tueur. Chacun a sa palette (noir/blanc, bleu électrique/rose néon, violet nuit/vert acide) et sa ville : immeubles à toits de zinc, gare routière, docks.
- **Le tueur ne fait que marcher.** Il avance au bord gauche avec sa lampe torche. S'il te rattrape, il tire. Ses hommes guettent dans les rues.
- **Deux couleurs, jamais plus.** Une tape inverse le monde : ce qui a la couleur du fond disparaît. Plateformes fantômes, hommes en pointillés qui ne te voient pas.
- **Le mort raconte.** La victime commente la course dans des cadres de récit, et livre un morceau de vérité à 200, 500, 1 000, 2 000 et 2 350 m, différent pour chaque témoin.

### Le tuto

À la première partie, les 150 premiers mètres servent d'apprentissage. Le tueur n'est pas encore là et la distance ne compte pas. Le narrateur présente chaque geste (sauter, inverser, les pointillés, frapper, ralentir, le coup spécial) avec la touche à utiliser. Devant chaque obstacle, le jeu ralentit jusqu'au bon geste, et un raté fait reprendre juste avant. On le passe avec Entrée ou le bouton « Passer le tuto », et on le revoit depuis l'écran titre.

### Commandes

| Clavier | Mobile | Action |
|---|---|---|
| ↑ | taper à gauche | sauter (maintenir = plus haut) |
| F | automatique | frapper |
| Espace | taper à droite | inverser le monde |
| ↓ | glisser vers le bas | coup spécial (1 par quartier) |
| M | | couper ou remettre le son |
| T | | ouvrir le tableau des survivants (écran titre et fin de partie) |
| ← / → | glisser à gauche / à droite, doigt posé | ralentir / accélérer (marcher soigne) |

### Le tableau des scores

Sur apphero.cloud, les scores sont partagés : le Worker les garde dans D1 (table `cj_scores`, code dans `worker/src/contrejour.js`). Le classement montre le meilleur score de chaque nom. Le serveur refuse un score plus long que ce que permet la durée de la partie, et limite les envois par réseau et par jour. Ouvert en local (ou avant la sortie), le jeu garde les scores dans le navigateur.

### Les fichiers

- `index.html` : la page de présentation (gabarit « plateau » du site).
- `jouer/index.html` : le jeu, en un seul fichier (sprites, décors et effets intégrés).
- `jouer/audio/` : les deux boucles de musique (menu, poursuite).
- Sous le jeu, un bouton réduit les flashs (inversions, coups de feu) ; il suit aussi le réglage « réduire les animations » du système.
- En fin de partie, « Partager la fiche » crée une image du verdict (partage du téléphone, ou téléchargement).
- `media/` : la vidéo de présentation, son image, l'icône.

### Crédits

- Effets : [Artefacts](https://naod.fr) (pluie #0184, barre de vie #0196, giclée #1012, poussière #1014), ramenés en deux couleurs.
- Persos et décors : packs [CraftPix](https://craftpix.net) (« Homeless » et « Free City Backgrounds »), recolorés en deux couleurs. Ces images restent sous la [licence CraftPix](https://craftpix.net/file-licenses/) et ne sont pas réutilisables hors de ce jeu.
- Musiques (libres de droits) : « While the City Sleeps — Jazz Noir for Late Nights » (menu, 2 premières minutes) et « The Midnight Pursuit — Dark Noir Jazz » de The Bastard Of Buffalo (poursuite), coupées en boucles de 2 minutes.
- Polices : Bebas Neue et Special Elite (SIL Open Font License), via Fontsource.

## Lancer en local

Ouvre `jouer/index.html` dans ton navigateur, ou depuis la racine du repo : `npm run dev` puis va sur `/apps/26-the-midnight-pursuit/`.

## Récupérer juste cette app

```
npx degit Naod6473/AppHero/apps/26-the-midnight-pursuit 26-the-midnight-pursuit
```

## Ce que j'ai appris

À compléter.
