# Puissance 4 : aligne 4 jetons avant l'ordinateur.
# Pour jouer chez toi : pip install pygame-ce   puis   python puissance4.py
import asyncio
import random
import pygame

# --- Réglages ---
COLONNES = 7
LIGNES = 6
ALIGNER = 4           # combien de jetons à aligner pour gagner
CONTRE_ORDI = True    # False : deux joueurs sur le même écran
NIVEAU_ORDI = 3       # de 1 à 5 : combien de coups l'ordinateur regarde en avance
TAILLE_CASE = 80      # en pixels
FOND = (18, 20, 32)
JOUEUR = (88, 214, 120)
CIBLE = (240, 84, 96)
TEXTE = (245, 245, 245)

pygame.init()
HAUT = 60
ecran = pygame.display.set_mode((COLONNES * TAILLE_CASE, LIGNES * TAILLE_CASE + HAUT))
pygame.display.set_caption("Puissance 4")
police = pygame.font.Font(None, 32)
horloge = pygame.time.Clock()


def melange(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def ligne_libre(g, c):
    for l in range(LIGNES - 1, -1, -1):
        if g[l][c] == 0:
            return l
    return None


def gagnant(g):
    for l in range(LIGNES):
        for c in range(COLONNES):
            j = g[l][c]
            if not j:
                continue
            for dl, dc in ((0, 1), (1, 0), (1, 1), (1, -1)):
                if all(0 <= l + dl * k < LIGNES and 0 <= c + dc * k < COLONNES and g[l + dl * k][c + dc * k] == j
                       for k in range(ALIGNER)):
                    return j
    return 0


def evaluer(g):
    # plus l'ordinateur (2) a de jetons au centre, mieux c'est
    centre = COLONNES // 2
    return sum((g[l][c] == 2) - (g[l][c] == 1) for l in range(LIGNES) for c in range(COLONNES)
               if abs(c - centre) <= 1)


def minimax(g, profondeur, tour, alpha, beta):
    g_ = gagnant(g)
    if g_:
        return (1000 + profondeur) if g_ == 2 else -(1000 + profondeur)
    coups = [c for c in range(COLONNES) if ligne_libre(g, c) is not None]
    if profondeur == 0 or not coups:
        return evaluer(g)
    meilleur = -10**9 if tour == 2 else 10**9
    for c in coups:
        l = ligne_libre(g, c)
        g[l][c] = tour
        score = minimax(g, profondeur - 1, 3 - tour, alpha, beta)
        g[l][c] = 0
        if tour == 2:
            meilleur, alpha = max(meilleur, score), max(alpha, score)
        else:
            meilleur, beta = min(meilleur, score), min(beta, score)
        if beta <= alpha:
            break
    return meilleur


def coup_ordi(g):
    coups = [c for c in range(COLONNES) if ligne_libre(g, c) is not None]
    random.shuffle(coups)
    coups.sort(key=lambda c: abs(c - COLONNES // 2))
    meilleur, choix = -10**9, coups[0]
    for c in coups:
        l = ligne_libre(g, c)
        g[l][c] = 2
        score = minimax(g, NIVEAU_ORDI - 1, 1, -10**9, 10**9)
        g[l][c] = 0
        if score > meilleur:
            meilleur, choix = score, c
    return choix


def nouvelle_partie():
    return {"grille": [[0] * COLONNES for _ in range(LIGNES)], "tour": 1, "fin": None}


def jouer(jeu, c):
    l = ligne_libre(jeu["grille"], c)
    if l is None:
        return False
    jeu["grille"][l][c] = jeu["tour"]
    if gagnant(jeu["grille"]):
        noms = {1: "Tu as gagné !" if CONTRE_ORDI else "Joueur 1 gagne !",
                2: "L'ordinateur gagne" if CONTRE_ORDI else "Joueur 2 gagne !"}
        jeu["fin"] = noms[jeu["tour"]]
    elif all(ligne_libre(jeu["grille"], k) is None for k in range(COLONNES)):
        jeu["fin"] = "Match nul"
    jeu["tour"] = 3 - jeu["tour"]
    return True


def dessiner(jeu, survol):
    ecran.fill(FOND)
    titre = jeu["fin"] + " (clic pour rejouer)" if jeu["fin"] else ("À toi !" if jeu["tour"] == 1 or not CONTRE_ORDI else "L'ordinateur réfléchit…")
    ecran.blit(police.render(titre, True, TEXTE), (12, 20))
    plateau = pygame.Rect(0, HAUT, COLONNES * TAILLE_CASE, LIGNES * TAILLE_CASE)
    pygame.draw.rect(ecran, melange(FOND, TEXTE, 0.12), plateau, border_radius=12)
    if survol is not None and not jeu["fin"]:
        pygame.draw.rect(ecran, melange(FOND, TEXTE, 0.2), (survol * TAILLE_CASE, HAUT, TAILLE_CASE, LIGNES * TAILLE_CASE))
    for l in range(LIGNES):
        for c in range(COLONNES):
            couleur = {0: FOND, 1: JOUEUR, 2: CIBLE}[jeu["grille"][l][c]]
            centre = (c * TAILLE_CASE + TAILLE_CASE // 2, HAUT + l * TAILLE_CASE + TAILLE_CASE // 2)
            pygame.draw.circle(ecran, couleur, centre, TAILLE_CASE * 0.38)
    pygame.display.flip()


async def main():
    jeu = nouvelle_partie()
    survol = None
    while True:
        for evenement in pygame.event.get():
            if evenement.type == pygame.QUIT:
                pygame.quit()
                return
            if evenement.type == pygame.MOUSEMOTION:
                survol = evenement.pos[0] // TAILLE_CASE
            if evenement.type == pygame.MOUSEBUTTONDOWN:
                if jeu["fin"]:
                    jeu = nouvelle_partie()
                elif jeu["tour"] == 1 or not CONTRE_ORDI:
                    jouer(jeu, min(COLONNES - 1, evenement.pos[0] // TAILLE_CASE))
                    dessiner(jeu, survol)
                    await asyncio.sleep(0.15)  # le temps d'afficher le jeton avant que l'ordi réfléchisse
        if CONTRE_ORDI and jeu["tour"] == 2 and not jeu["fin"]:
            jouer(jeu, coup_ordi(jeu["grille"]))
        dessiner(jeu, survol)
        horloge.tick(30)
        await asyncio.sleep(0)  # laisse respirer le navigateur (sans effet sur PC)


asyncio.run(main())
