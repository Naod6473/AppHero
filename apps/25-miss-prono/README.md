# 25 · Miss Prono

> Ton top de Miss France 2027, contre ta famille dans un salon privé et contre toute la France au classement général.

Jour 25/30 du défi [Apphéro](https://apphero.cloud), sortie le samedi 12 décembre 2026 à 18 h, trois heures avant l'élection (21 h 10 sur TF1). Défi : « Surprise ».

## C'est quoi

- Un pseudo, et c'est parti : le navigateur se souvient de toi.
- Un seul format : le top 5 (choix de Simon le 12/12). On tape les candidates dans l'ordre (la première tapée est ta Miss France).
- Des salons privés façon Kahoot : l'hôte crée le salon, les autres flashent le QR code ou tapent le code à 5 lettres. Mode télé pour projeter le classement.
- Des paris bonus (une candidate trébuche, Jean-Pierre Foucault se trompe de prénom…), validés par l'hôte de chaque salon pendant l'émission.
- Un classement général par format, et « la projection » : qui les joueurs voient gagner.
- Une carte 9:16 à partager.
- Tout se verrouille à 21 h 10. Les points tombent au fil de la soirée.

## Points

2 pts par candidate de ton pronostic qualifiée dans le top 15, 5 de plus si elle est dans le top 5, 20 si ta n° 1 est Miss France, 5 par dauphine à la bonne place. Les paris bonus ne comptent que dans les salons.

## Comment c'est fait

- `site/public/missprono/` (en ligne sur https://apphero.cloud/missprono/, à part du calendrier) : HTML, CSS et JavaScript sans framework. QR code par qrcode-generator (MIT). Polices Playfair Display et Lora (OFL).
- `worker/src/missprono.js` : l'API (`/api/missprono/`), tables D1 `mp_*` (voir `worker/schema.sql`).
- `shared/missprono.js` : candidates, paris bonus et calcul des points.
- `shared/missprono-resultats.json` : les résultats officiels (top 15, top 5, classement final), mis à jour pendant l'émission puis redéployés. Les scores se recalculent à chaque lecture.
- Pendant le direct, l'organisateur saisit les résultats sur `/missprono/resultats/` (code organisateur = ADMIN_TOKEN, jamais stocké). Ils sont gardés dans la table D1 `mp_results` et passent devant le fichier ; « Tout effacer » revient au fichier. Même chose en ligne de commande : `PUT /api/admin/missprono/results`.
- Compte : chaque joueur reçoit un code de récupération (« Mon compte » en touchant son pseudo, « Retrouver mon compte » à l'accueil).

Carte : départements simplifiés de [france-geojson](https://github.com/gregoiredavid/france-geojson) (données IGN / INSEE, Licence Ouverte), regroupés par région Miss France dans `site/public/missprono/carte.js` (le Var est compté en Provence). Photos officielles des candidates © Miss France / TF1, recadrées en 300 × 400 dans `site/public/missprono/photos/` (numéro = index de la candidate).
