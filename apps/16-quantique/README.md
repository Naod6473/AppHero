# 16 · Quantic Panic (Qubit ou double ?)

> Colle le lien d'un site : on te dit s'il survivra à l'ordinateur quantique.

Jour 16/30 du défi [Apphéro](https://apphero.cloud), sortie le jeudi 3 décembre 2026 à 18 h. Défi tiré : « Hors ligne » (assumé : l'app a besoin d'Internet pour aller tester les sites).

## C'est quoi

- On colle le lien d'un site. L'app dit s'il faut **paniquer** (exposé aux ordinateurs quantiques), avoir une **petite frayeur** (à moitié protégé) ou rester **zen**.
- Risque 1, « enregistrer maintenant, déchiffrer plus tard » : le site accepte-t-il l'échange de clés post-quantique `X25519MLKEM768` ?
- Risque 2, la fausse identité : son certificat est-il en RSA ou ECDSA (cassables) ou en ML-DSA ?
- Bonus : qui répond (Cloudflare devant ou le serveur lui-même), et un verdict à partager.

Inspiré de l'appel du patron de Cloudflare à quitter RSA et les courbes elliptiques ([feuille de route Cloudflare](https://blog.cloudflare.com/post-quantum-roadmap/)).

## Comment c'est fait

- `app/index.html` : un seul fichier HTML, CSS et JavaScript, sans bibliothèque.
- `worker/src/quantique.js` (route `GET /api/quantique/check?u=`) :
  - une poignée de main TLS 1.3 écrite à la main (socket TCP du Worker) qui propose `X25519MLKEM768` ; le site garde la proposition → post-quantique, il demande autre chose (HelloRetryRequest) → classique ;
  - si le secret facultatif `CF_RADAR_TOKEN` existe, l'API Cloudflare Radar est utilisée d'abord ;
  - les Workers ne peuvent pas ouvrir de socket vers une adresse Cloudflare : pour ces sites, l'en-tête `server: cloudflare` suffit (Cloudflare active le post-quantique pour tous ses visiteurs) ;
  - le certificat vient des journaux publics (API Cert Spotter) et est décodé (DER) pour trouver sa clé.
- Aucun lien testé n'est enregistré. Résultat en cache une heure, 120 tests par réseau et par jour. Les derniers tests restent sur l'appareil (localStorage).
