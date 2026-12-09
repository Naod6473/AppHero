# Tetris : empile les pièces, complète des lignes pour les effacer.
# Pour jouer chez toi : pip install pygame-ce   puis   python tetris.py
import asyncio
import random
import pygame

# --- Réglages ---
VITESSE = 2           # lignes descendues par seconde au départ
ACCELERATION = 10     # nombre de lignes effacées avant d'accélérer
COLONNES = 10         # largeur du puits
LIGNES = 20           # hauteur du puits
TAILLE_CASE = 26      # en pixels
FOND = (18, 20, 32)
JOUEUR = (88, 214, 120)
CIBLE = (240, 84, 96)
TEXTE = (245, 245, 245)

pygame.init()
PANNEAU = 6 * TAILLE_CASE
LARGEUR, HAUTEUR = COLONNES * TAILLE_CASE + PANNEAU, LIGNES * TAILLE_CASE
ecran = pygame.display.set_mode((LARGEUR, HAUTEUR))
pygame.display.set_caption("Tetris")
police = pygame.font.Font(None, 28)
horloge = pygame.time.Clock()

# Les 7 pièces, chacune décrite par ses cases (x, y)
PIECES = [
    [(0, 1), (1, 1), (2, 1), (3, 1)],  # I
    [(0, 0), (1, 0), (0, 1), (1, 1)],  # O
    [(1, 0), (0, 1), (1, 1), (2, 1)],  # T
    [(1, 0), (2, 0), (0, 1), (1, 1)],  # S
    [(0, 0), (1, 0), (1, 1), (2, 1)],  # Z
    [(0, 0), (0, 1), (1, 1), (2, 1)],  # J
    [(2, 0), (0, 1), (1, 1), (2, 1)],  # L
]


def melange(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


COULEURS = [melange(JOUEUR, CIBLE, i / 6) for i in range(7)]


def tourner(cases):
    # rotation d'un quart de tour autour du centre de la pièce
    cote = max(max(x, y) for x, y in cases) + 1
    return [(cote - 1 - y, x) for x, y in cases]


def nouvelle_piece():
    numero = random.randrange(7)
    return {"cases": PIECES[numero], "couleur": numero, "x": COLONNES // 2 - 2, "y": 0}


def position_libre(puits, cases, x, y):
    for cx, cy in cases:
        px, py = x + cx, y + cy
        if px < 0 or px >= COLONNES or py >= LIGNES:
            return False
        if py >= 0 and puits[py][px] is not None:
            return False
    return True


def nouvelle_partie():
    return {"puits": [[None] * COLONNES for _ in range(LIGNES)], "piece": nouvelle_piece(),
            "suivante": nouvelle_piece(), "score": 0, "lignes": 0, "temps": 0.0, "perdu": False}


def vitesse(jeu):
    return VITESSE + jeu["lignes"] // ACCELERATION


def poser(jeu):
    p = jeu["piece"]
    for cx, cy in p["cases"]:
        if p["y"] + cy >= 0:
            jeu["puits"][p["y"] + cy][p["x"] + cx] = p["couleur"]
    pleines = [l for l in range(LIGNES) if all(c is not None for c in jeu["puits"][l])]
    for l in pleines:
        del jeu["puits"][l]
        jeu["puits"].insert(0, [None] * COLONNES)
    jeu["lignes"] += len(pleines)
    jeu["score"] += [0, 100, 300, 500, 800][len(pleines)]
    jeu["piece"], jeu["suivante"] = jeu["suivante"], nouvelle_piece()
    if not position_libre(jeu["puits"], jeu["piece"]["cases"], jeu["piece"]["x"], jeu["piece"]["y"]):
        jeu["perdu"] = True


def bouger(jeu, dx, dy):
    p = jeu["piece"]
    if position_libre(jeu["puits"], p["cases"], p["x"] + dx, p["y"] + dy):
        p["x"] += dx
        p["y"] += dy
        return True
    return False


def pivoter(jeu):
    p = jeu["piece"]
    tournee = tourner(p["cases"])
    for decalage in (0, -1, 1, -2, 2):  # petit coup de pouce contre les murs
        if position_libre(jeu["puits"], tournee, p["x"] + decalage, p["y"]):
            p["cases"] = tournee
            p["x"] += decalage
            return


def case(x, y, couleur):
    pygame.draw.rect(ecran, couleur, (x + 1, y + 1, TAILLE_CASE - 2, TAILLE_CASE - 2), border_radius=4)


def dessiner(jeu):
    ecran.fill(FOND)
    pygame.draw.rect(ecran, melange(FOND, TEXTE, 0.06), (0, 0, COLONNES * TAILLE_CASE, HAUTEUR))
    for y, ligne in enumerate(jeu["puits"]):
        for x, c in enumerate(ligne):
            if c is not None:
                case(x * TAILLE_CASE, y * TAILLE_CASE, COULEURS[c])
    p = jeu["piece"]
    # l'ombre montre où la pièce va tomber
    ombre = p["y"]
    while position_libre(jeu["puits"], p["cases"], p["x"], ombre + 1):
        ombre += 1
    for cx, cy in p["cases"]:
        pygame.draw.rect(ecran, melange(FOND, TEXTE, 0.25),
                         ((p["x"] + cx) * TAILLE_CASE + 2, (ombre + cy) * TAILLE_CASE + 2,
                          TAILLE_CASE - 4, TAILLE_CASE - 4), 2, border_radius=4)
        case((p["x"] + cx) * TAILLE_CASE, (p["y"] + cy) * TAILLE_CASE, COULEURS[p["couleur"]])
    gauche = COLONNES * TAILLE_CASE + 16
    for i, texte in enumerate([f"Score : {jeu['score']}", f"Lignes : {jeu['lignes']}", "Suivante :"]):
        ecran.blit(police.render(texte, True, TEXTE), (gauche, 16 + i * 30))
    for cx, cy in jeu["suivante"]["cases"]:
        case(gauche + cx * TAILLE_CASE, 110 + cy * TAILLE_CASE, COULEURS[jeu["suivante"]["couleur"]])
    if jeu["perdu"]:
        for i, texte in enumerate(["Perdu !", "Espace pour", "rejouer"]):
            ecran.blit(police.render(texte, True, CIBLE if i == 0 else TEXTE), (gauche, 200 + i * 28))
    pygame.display.flip()


async def main():
    jeu = nouvelle_partie()
    avant = pygame.time.get_ticks()
    while True:
        maintenant = pygame.time.get_ticks()
        ecoule, avant = (maintenant - avant) / 1000, maintenant
        for evenement in pygame.event.get():
            if evenement.type == pygame.QUIT:
                pygame.quit()
                return
            if evenement.type != pygame.KEYDOWN:
                continue
            if jeu["perdu"]:
                if evenement.key == pygame.K_SPACE:
                    jeu = nouvelle_partie()
            elif evenement.key == pygame.K_LEFT:
                bouger(jeu, -1, 0)
            elif evenement.key == pygame.K_RIGHT:
                bouger(jeu, 1, 0)
            elif evenement.key == pygame.K_UP:
                pivoter(jeu)
            elif evenement.key == pygame.K_DOWN:
                if bouger(jeu, 0, 1):
                    jeu["score"] += 1
            elif evenement.key == pygame.K_SPACE:
                while bouger(jeu, 0, 1):
                    jeu["score"] += 2
                poser(jeu)
        if not jeu["perdu"]:
            jeu["temps"] += ecoule
            if jeu["temps"] >= 1 / vitesse(jeu):
                jeu["temps"] = 0
                if not bouger(jeu, 0, 1):
                    poser(jeu)
        dessiner(jeu)
        horloge.tick(60)
        await asyncio.sleep(0)  # laisse respirer le navigateur (sans effet sur PC)


asyncio.run(main())
