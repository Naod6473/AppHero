# 20 · MeetIA

> Vous déléguez déjà vos mails à une IA. Déléguez maintenant vos rendez-vous amoureux à votre agent.

Jour 20/30 du défi [Apphéro](https://apphero.cloud), sortie le lundi 7 décembre 2026. Défi : « Idée d'un abonné ».

## C'est quoi

Une fausse startup de rencontre, présentée comme une vraie : votre agent IA, Mitya, drague à votre place.

- `app/` : la landing (forfaits, comparatif MeetIA / TindIA / Faire soi-même, FAQ, carrières, cookies satiriques, spot « 02:14 »).
- `app/jouer/` : l'app. Jumeau numérique en dix questions, mensonges autorisés, 47 consentements, création de l'agent, prospection éclair, swipe automatique avec pubs ciblées, conversation entre agents (lecture payante), convergence, briefing du rendez-vous, note publique, Mode Belle-famille, semaine amoureuse, burn-out de Mitya et Kevin, l'agent intérimaire.

## Comment c'est fait

- HTML, CSS et JavaScript sans bibliothèque. Textes et scénarios dans `app/jouer/donnees.js`.
- Aucune IA : toutes les conversations sont écrites à l'avance. Rien n'est envoyé, l'état reste dans le navigateur (localStorage).
- Photos libres de droits Pexels (voir `app/photos/CREDITS.txt`).
- Musique du spot et de la vidéo : « Easy Lemon », Kevin MacLeod (incompetech.com), CC BY 4.0.

MeetIA est une œuvre satirique. L'entreprise, ses chiffres, ses témoignages et ses agents sont inventés.
