# Échecs : mets le roi adverse échec et mat.
# Pour jouer chez toi : pip install pygame-ce   puis   python echecs.py
# Version courte : roque et promotion (en dame) compris, pas de prise en passant.
import asyncio
import random
import pygame

# --- Réglages ---
CONTRE_ORDI = True    # False : deux joueurs sur le même écran
NIVEAU_ORDI = 2       # de 1 à 3 : combien de coups l'ordinateur regarde en avance
TAILLE_CASE = 64      # en pixels
FOND = (18, 20, 32)
JOUEUR = (88, 214, 120)
CIBLE = (240, 84, 96)
TEXTE = (245, 245, 245)

pygame.init()
HAUT = 44
ecran = pygame.display.set_mode((8 * TAILLE_CASE, 8 * TAILLE_CASE + HAUT))
pygame.display.set_caption("Échecs")
police = pygame.font.Font(None, 30)
horloge = pygame.time.Clock()

# Majuscules = blancs, minuscules = noirs, "." = case vide
DEPART = ["rnbqkbnr", "pppppppp", "........", "........",
          "........", "........", "PPPPPPPP", "RNBQKBNR"]
VALEUR = {"P": 100, "N": 300, "B": 320, "R": 500, "Q": 900, "K": 20000}
SAUTS = {"N": [(1, 2), (2, 1), (-1, 2), (-2, 1), (1, -2), (2, -1), (-1, -2), (-2, -1)],
         "K": [(1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (1, -1), (-1, 1), (-1, -1)]}
GLISSES = {"B": [(1, 1), (1, -1), (-1, 1), (-1, -1)], "R": [(1, 0), (-1, 0), (0, 1), (0, -1)]}
GLISSES["Q"] = GLISSES["B"] + GLISSES["R"]


def melange(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def couleur(piece):
    return "." if piece == "." else ("b" if piece.isupper() else "n")


def coups_bruts(jeu, camp):
    """Tous les coups possibles, sans vérifier si le roi reste en échec."""
    p, coups = jeu["plateau"], []
    for l in range(8):
        for c in range(8):
            piece = p[l][c]
            if couleur(piece) != camp:
                continue
            t = piece.upper()
            if t == "P":
                sens = -1 if camp == "b" else 1
                if 0 <= l + sens < 8 and p[l + sens][c] == ".":
                    coups.append((l, c, l + sens, c))
                    depart = 6 if camp == "b" else 1
                    if l == depart and p[l + 2 * sens][c] == ".":
                        coups.append((l, c, l + 2 * sens, c))
                for dc in (-1, 1):
                    if 0 <= l + sens < 8 and 0 <= c + dc < 8 and couleur(p[l + sens][c + dc]) not in (".", camp):
                        coups.append((l, c, l + sens, c + dc))
            elif t in SAUTS:
                for dl, dc in SAUTS[t]:
                    if 0 <= l + dl < 8 and 0 <= c + dc < 8 and couleur(p[l + dl][c + dc]) != camp:
                        coups.append((l, c, l + dl, c + dc))
            else:
                for dl, dc in GLISSES[t]:
                    ll, cc = l + dl, c + dc
                    while 0 <= ll < 8 and 0 <= cc < 8 and couleur(p[ll][cc]) != camp:
                        coups.append((l, c, ll, cc))
                        if p[ll][cc] != ".":
                            break
                        ll, cc = ll + dl, cc + dc
    # le roque : roi et tour jamais bougés, cases libres et non attaquées
    ligne = 7 if camp == "b" else 0
    roi = "K" if camp == "b" else "k"
    if p[ligne][4] == roi and not attaque(jeu, ligne, 4, camp):
        if jeu["roques"].get(camp + "petit") and p[ligne][5] == p[ligne][6] == "." \
                and not attaque(jeu, ligne, 5, camp):
            coups.append((ligne, 4, ligne, 6))
        if jeu["roques"].get(camp + "grand") and p[ligne][1] == p[ligne][2] == p[ligne][3] == "." \
                and not attaque(jeu, ligne, 3, camp):
            coups.append((ligne, 4, ligne, 2))
    return coups


def attaque(jeu, l, c, camp):
    """La case (l, c) est-elle attaquée par l'adversaire de camp ?"""
    p = jeu["plateau"]
    for dl, dc in SAUTS["N"]:
        if 0 <= l + dl < 8 and 0 <= c + dc < 8:
            x = p[l + dl][c + dc]
            if x.upper() == "N" and couleur(x) not in (".", camp):
                return True
    for t, dirs in (("B", GLISSES["B"]), ("R", GLISSES["R"])):
        for dl, dc in dirs:
            ll, cc, pas = l + dl, c + dc, 1
            while 0 <= ll < 8 and 0 <= cc < 8:
                x = p[ll][cc]
                if x != ".":
                    if couleur(x) != camp and (x.upper() in (t, "Q") or (pas == 1 and x.upper() == "K")):
                        return True
                    break
                ll, cc, pas = ll + dl, cc + dc, pas + 1
    sens = -1 if camp == "b" else 1  # un pion adverse attaque en diagonale vers nous
    for dc in (-1, 1):
        if 0 <= l + sens < 8 and 0 <= c + dc < 8:
            x = p[l + sens][c + dc]
            if x.upper() == "P" and couleur(x) not in (".", camp):
                return True
    return False


def jouer(jeu, coup):
    """Joue le coup et renvoie de quoi l'annuler."""
    l, c, l2, c2 = coup
    p = jeu["plateau"]
    sauvegarde = ([ligne[:] for ligne in p], dict(jeu["roques"]))
    piece = p[l][c]
    p[l2][c2], p[l][c] = piece, "."
    if piece.upper() == "P" and l2 in (0, 7):
        p[l2][c2] = "Q" if piece.isupper() else "q"
    if piece.upper() == "K" and abs(c2 - c) == 2:  # roque : la tour suit le roi
        tour_c, tour_c2 = (7, 5) if c2 == 6 else (0, 3)
        p[l][tour_c2], p[l][tour_c] = p[l][tour_c], "."
    for (ll, cc), droit in {(7, 4): "b", (7, 7): "bpetit", (7, 0): "bgrand",
                             (0, 4): "n", (0, 7): "npetit", (0, 0): "ngrand"}.items():
        if (l, c) == (ll, cc) or (l2, c2) == (ll, cc):
            for cle in list(jeu["roques"]):
                if cle.startswith(droit):
                    jeu["roques"][cle] = False
    return sauvegarde


def annuler(jeu, sauvegarde):
    jeu["plateau"], jeu["roques"] = sauvegarde


def en_echec(jeu, camp):
    roi = "K" if camp == "b" else "k"
    for l in range(8):
        for c in range(8):
            if jeu["plateau"][l][c] == roi:
                return attaque(jeu, l, c, camp)
    return True


def coups_legaux(jeu, camp):
    legaux = []
    for coup in coups_bruts(jeu, camp):
        s = jouer(jeu, coup)
        if not en_echec(jeu, camp):
            legaux.append(coup)
        annuler(jeu, s)
    return legaux


def evaluer(jeu):
    """Score du point de vue des noirs (l'ordinateur) : matériel + pièces au centre."""
    score = 0
    for l in range(8):
        for c in range(8):
            x = jeu["plateau"][l][c]
            if x == ".":
                continue
            v = VALEUR[x.upper()] + (8 - abs(3.5 - l) * 2 - abs(3.5 - c) * 2 if x.upper() in "NP" else 0)
            score += v if x.islower() else -v
    return score


def recherche(jeu, profondeur, camp, alpha, beta):
    if profondeur == 0:
        return evaluer(jeu) if camp == "n" else -evaluer(jeu)
    coups = coups_bruts(jeu, camp)
    coups.sort(key=lambda m: jeu["plateau"][m[2]][m[3]] == ".")  # les prises d'abord
    meilleur = -10**9
    adverse = "b" if camp == "n" else "n"
    for coup in coups:
        if jeu["plateau"][coup[2]][coup[3]].upper() == "K":
            return 10**6  # on peut prendre le roi : la position d'avant était illégale
        s = jouer(jeu, coup)
        score = -recherche(jeu, profondeur - 1, adverse, -beta, -alpha)
        annuler(jeu, s)
        meilleur = max(meilleur, score)
        alpha = max(alpha, score)
        if alpha >= beta:
            break
    return meilleur


def coup_ordi(jeu):
    coups = coups_legaux(jeu, "n")
    random.shuffle(coups)
    meilleur, choix = -10**9, coups[0]
    for coup in coups:
        s = jouer(jeu, coup)
        score = -recherche(jeu, NIVEAU_ORDI - 1, "b", -10**9, 10**9)
        annuler(jeu, s)
        if score > meilleur:
            meilleur, choix = score, coup
    return choix


def nouvelle_partie():
    return {"plateau": [list(l) for l in DEPART], "tour": "b", "choisie": None, "fin": None,
            "roques": {"bpetit": True, "bgrand": True, "npetit": True, "ngrand": True}}


def apres_coup(jeu):
    jeu["tour"] = "n" if jeu["tour"] == "b" else "b"
    if not coups_legaux(jeu, jeu["tour"]):
        if en_echec(jeu, jeu["tour"]):
            jeu["fin"] = "Échec et mat ! " + ("Les blancs" if jeu["tour"] == "n" else "Les noirs") + " gagnent"
        else:
            jeu["fin"] = "Pat : match nul"


# Les pièces, dessinées avec des formes simples (coordonnées de 0 à 1 dans la case)
FORMES = {
    "P": [[(.36, .74), (.43, .46), (.57, .46), (.64, .74)]],
    "R": [[(.3, .2), (.38, .2), (.38, .28), (.46, .28), (.46, .2), (.54, .2), (.54, .28), (.62, .28),
           (.62, .2), (.7, .2), (.7, .36), (.63, .4), (.63, .74), (.37, .74), (.37, .4), (.3, .36)]],
    "N": [[(.36, .74), (.42, .5), (.3, .46), (.28, .36), (.46, .18), (.58, .18), (.68, .32), (.68, .74)]],
    "B": [[(.5, .2), (.64, .42), (.57, .56), (.6, .74), (.4, .74), (.43, .56), (.36, .42)]],
    "Q": [[(.28, .24), (.38, .46), (.42, .2), (.5, .42), (.58, .2), (.62, .46), (.72, .24), (.65, .74), (.35, .74)]],
    "K": [[(.37, .74), (.32, .38), (.68, .38), (.63, .74)], [(.46, .12), (.54, .12), (.54, .2), (.62, .2), (.62, .27),
          (.54, .27), (.54, .38), (.46, .38), (.46, .27), (.38, .27), (.38, .2), (.46, .2)]],
}


def dessiner_piece(piece, x, y):
    t = TAILLE_CASE
    corps, bord = ((250, 248, 240), (20, 20, 24)) if piece.isupper() else ((28, 28, 34), (235, 235, 230))
    formes = FORMES[piece.upper()] + [[(.27, .74), (.73, .74), (.73, .84), (.27, .84)]]
    for forme in formes:
        points = [(x + px * t, y + py * t) for px, py in forme]
        pygame.draw.polygon(ecran, corps, points)
        pygame.draw.polygon(ecran, bord, points, 2)
    if piece.upper() == "P":
        pygame.draw.circle(ecran, corps, (x + t * .5, y + t * .36), t * .12)
        pygame.draw.circle(ecran, bord, (x + t * .5, y + t * .36), t * .12, 2)
    if piece.upper() == "B":
        pygame.draw.circle(ecran, bord, (x + t * .5, y + t * .16), t * .05)


def dessiner(jeu):
    ecran.fill(FOND)
    if jeu["fin"]:
        titre = jeu["fin"] + " (clic)"
    elif CONTRE_ORDI and jeu["tour"] == "n":
        titre = "L'ordinateur réfléchit…"
    else:
        titre = ("Aux blancs" if jeu["tour"] == "b" else "Aux noirs") + (" · Échec !" if en_echec(jeu, jeu["tour"]) else "")
    ecran.blit(police.render(titre, True, TEXTE), (10, 12))
    clair, fonce = melange(FOND, TEXTE, 0.7), melange(FOND, JOUEUR, 0.65)
    cibles = []
    if jeu["choisie"]:
        cibles = [(m[2], m[3]) for m in coups_legaux(jeu, jeu["tour"]) if (m[0], m[1]) == jeu["choisie"]]
    for l in range(8):
        for c in range(8):
            x, y = c * TAILLE_CASE, HAUT + l * TAILLE_CASE
            pygame.draw.rect(ecran, clair if (l + c) % 2 == 0 else fonce, (x, y, TAILLE_CASE, TAILLE_CASE))
            if jeu["choisie"] == (l, c):
                pygame.draw.rect(ecran, CIBLE, (x, y, TAILLE_CASE, TAILLE_CASE), 4)
            if jeu["plateau"][l][c] != ".":
                dessiner_piece(jeu["plateau"][l][c], x, y)
            if (l, c) in cibles:
                pygame.draw.circle(ecran, CIBLE, (x + TAILLE_CASE // 2, y + TAILLE_CASE // 2), TAILLE_CASE // 8)
    pygame.display.flip()


async def main():
    jeu = nouvelle_partie()
    while True:
        for evenement in pygame.event.get():
            if evenement.type == pygame.QUIT:
                pygame.quit()
                return
            if evenement.type != pygame.MOUSEBUTTONDOWN:
                continue
            if jeu["fin"]:
                jeu = nouvelle_partie()
                continue
            if CONTRE_ORDI and jeu["tour"] == "n":
                continue
            l, c = (evenement.pos[1] - HAUT) // TAILLE_CASE, evenement.pos[0] // TAILLE_CASE
            if not (0 <= l < 8 and 0 <= c < 8):
                continue
            if couleur(jeu["plateau"][l][c]) == jeu["tour"]:
                jeu["choisie"] = (l, c)
            elif jeu["choisie"]:
                coup = (*jeu["choisie"], l, c)
                jeu["choisie"] = None
                if coup in coups_legaux(jeu, jeu["tour"]):
                    jouer(jeu, coup)
                    apres_coup(jeu)
        dessiner(jeu)
        if CONTRE_ORDI and jeu["tour"] == "n" and not jeu["fin"]:
            await asyncio.sleep(0.05)  # le temps d'afficher ton coup
            jouer(jeu, coup_ordi(jeu))
            apres_coup(jeu)
        horloge.tick(30)
        await asyncio.sleep(0)  # laisse respirer le navigateur (sans effet sur PC)


asyncio.run(main())
