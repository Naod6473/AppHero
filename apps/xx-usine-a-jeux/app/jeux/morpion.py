# Morpion : aligne tes symboles avant l'ordinateur.
# Pour jouer chez toi : pip install pygame-ce   puis   python morpion.py
import asyncio
import random
import pygame

# --- Réglages ---
TAILLE = 3            # la grille fait TAILLE x TAILLE
ALIGNER = 3           # combien de symboles à aligner pour gagner
CONTRE_ORDI = True    # False : deux joueurs sur le même écran
TAILLE_CASE = 130     # en pixels
FOND = (18, 20, 32)
JOUEUR = (88, 214, 120)
CIBLE = (240, 84, 96)
TEXTE = (245, 245, 245)

pygame.init()
COTE = TAILLE * TAILLE_CASE
ecran = pygame.display.set_mode((COTE, COTE + 50))
pygame.display.set_caption("Morpion")
police = pygame.font.Font(None, 32)
horloge = pygame.time.Clock()
DIRECTIONS = [(0, 1), (1, 0), (1, 1), (1, -1)]


def gagnant(g):
    for l in range(TAILLE):
        for c in range(TAILLE):
            s = g[l][c]
            if not s:
                continue
            for dl, dc in DIRECTIONS:
                ok = True
                for k in range(1, ALIGNER):
                    ll, cc = l + dl * k, c + dc * k
                    if not (0 <= ll < TAILLE and 0 <= cc < TAILLE) or g[ll][cc] != s:
                        ok = False
                        break
                if ok:
                    return s
    return None


def cases_libres(g):
    return [(l, c) for l in range(TAILLE) for c in range(TAILLE) if not g[l][c]]


def coup_ordi(g):
    # 1. gagner si possible, 2. bloquer, 3. le centre, 4. au hasard
    for symbole in ("O", "X"):
        for l, c in cases_libres(g):
            g[l][c] = symbole
            if gagnant(g) == symbole:
                g[l][c] = None
                return l, c
            g[l][c] = None
    centre = (TAILLE // 2, TAILLE // 2)
    if centre in cases_libres(g):
        return centre
    return random.choice(cases_libres(g))


def nouvelle_partie():
    return {"grille": [[None] * TAILLE for _ in range(TAILLE)], "tour": "X", "fin": None}


def poser(jeu, l, c):
    jeu["grille"][l][c] = jeu["tour"]
    g = gagnant(jeu["grille"])
    if g:
        jeu["fin"] = f"{g} gagne !"
    elif not cases_libres(jeu["grille"]):
        jeu["fin"] = "Match nul"
    jeu["tour"] = "O" if jeu["tour"] == "X" else "X"


def dessiner(jeu):
    ecran.fill(FOND)
    titre = jeu["fin"] + " (clic pour rejouer)" if jeu["fin"] else f"Au tour de {jeu['tour']}"
    ecran.blit(police.render(titre, True, TEXTE), (12, 14))
    for i in range(1, TAILLE):
        pygame.draw.line(ecran, TEXTE, (i * TAILLE_CASE, 56), (i * TAILLE_CASE, COTE + 44), 3)
        pygame.draw.line(ecran, TEXTE, (6, 50 + i * TAILLE_CASE), (COTE - 6, 50 + i * TAILLE_CASE), 3)
    m = TAILLE_CASE // 4
    for l in range(TAILLE):
        for c in range(TAILLE):
            x, y = c * TAILLE_CASE, 50 + l * TAILLE_CASE
            if jeu["grille"][l][c] == "X":
                pygame.draw.line(ecran, JOUEUR, (x + m, y + m), (x + TAILLE_CASE - m, y + TAILLE_CASE - m), 8)
                pygame.draw.line(ecran, JOUEUR, (x + TAILLE_CASE - m, y + m), (x + m, y + TAILLE_CASE - m), 8)
            elif jeu["grille"][l][c] == "O":
                pygame.draw.circle(ecran, CIBLE, (x + TAILLE_CASE // 2, y + TAILLE_CASE // 2), TAILLE_CASE // 2 - m, 8)
    pygame.display.flip()


async def main():
    jeu = nouvelle_partie()
    attente_ordi = 0
    avant = pygame.time.get_ticks()
    while True:
        maintenant = pygame.time.get_ticks()
        ecoule, avant = (maintenant - avant) / 1000, maintenant
        for evenement in pygame.event.get():
            if evenement.type == pygame.QUIT:
                pygame.quit()
                return
            if evenement.type == pygame.MOUSEBUTTONDOWN:
                if jeu["fin"]:
                    jeu = nouvelle_partie()
                    continue
                x, y = evenement.pos
                l, c = (y - 50) // TAILLE_CASE, x // TAILLE_CASE
                humain = not CONTRE_ORDI or jeu["tour"] == "X"
                if humain and 0 <= l < TAILLE and 0 <= c < TAILLE and not jeu["grille"][l][c]:
                    poser(jeu, l, c)
                    attente_ordi = 0.4
        if CONTRE_ORDI and jeu["tour"] == "O" and not jeu["fin"]:
            attente_ordi -= ecoule
            if attente_ordi <= 0:
                poser(jeu, *coup_ordi(jeu["grille"]))
        dessiner(jeu)
        horloge.tick(60)
        await asyncio.sleep(0)


asyncio.run(main())
