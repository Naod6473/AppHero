# 2048 : fais glisser les tuiles, fusionne les nombres égaux.
# Pour jouer chez toi : pip install pygame-ce   puis   python 2048.py
import asyncio
import random
import pygame

# --- Réglages ---
TAILLE = 4            # la grille fait TAILLE x TAILLE
OBJECTIF = 2048       # la tuile à atteindre pour gagner
TAILLE_CASE = 100     # en pixels
FOND = (18, 20, 32)
JOUEUR = (88, 214, 120)
CIBLE = (240, 84, 96)
TEXTE = (245, 245, 245)

pygame.init()
MARGE = 12
COTE = TAILLE * TAILLE_CASE + (TAILLE + 1) * MARGE
ecran = pygame.display.set_mode((COTE, COTE + 50))
pygame.display.set_caption("2048")
police = pygame.font.Font(None, TAILLE_CASE // 2)
petite = pygame.font.Font(None, 32)
horloge = pygame.time.Clock()


def melange(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def couleur_tuile(valeur):
    # plus la tuile est grosse, plus elle passe de JOUEUR à CIBLE
    etape = min(valeur.bit_length() - 2, 10) / 10
    return melange(JOUEUR, CIBLE, etape)


def ajouter_tuile(grille):
    vides = [(l, c) for l in range(TAILLE) for c in range(TAILLE) if grille[l][c] == 0]
    if vides:
        l, c = random.choice(vides)
        grille[l][c] = 4 if random.random() < 0.1 else 2


def nouvelle_partie():
    grille = [[0] * TAILLE for _ in range(TAILLE)]
    ajouter_tuile(grille)
    ajouter_tuile(grille)
    return {"grille": grille, "score": 0, "fini": None}


def tasser_ligne(ligne):
    """Pousse une ligne vers la gauche et fusionne. Renvoie (ligne, points)."""
    nombres = [n for n in ligne if n]
    resultat, points, i = [], 0, 0
    while i < len(nombres):
        if i + 1 < len(nombres) and nombres[i] == nombres[i + 1]:
            resultat.append(nombres[i] * 2)
            points += nombres[i] * 2
            i += 2
        else:
            resultat.append(nombres[i])
            i += 1
    return resultat + [0] * (TAILLE - len(resultat)), points


def jouer(jeu, sens):
    g = jeu["grille"]
    # on tourne la grille pour toujours tasser vers la gauche
    tours = {"gauche": 0, "haut": 1, "droite": 2, "bas": 3}[sens]
    for _ in range(tours):
        g = [list(r) for r in zip(*g[::-1])]
    nouvelle, gain = [], 0
    for ligne in g:
        tassee, points = tasser_ligne(ligne)
        nouvelle.append(tassee)
        gain += points
    for _ in range((4 - tours) % 4):
        nouvelle = [list(r) for r in zip(*nouvelle[::-1])]
    if nouvelle != jeu["grille"]:
        jeu["grille"] = nouvelle
        jeu["score"] += gain
        ajouter_tuile(nouvelle)
        if any(OBJECTIF in ligne for ligne in nouvelle):
            jeu["fini"] = "Gagné !"
        elif not coup_possible(nouvelle):
            jeu["fini"] = "Bloqué !"


def coup_possible(g):
    for l in range(TAILLE):
        for c in range(TAILLE):
            if g[l][c] == 0:
                return True
            if c + 1 < TAILLE and g[l][c] == g[l][c + 1]:
                return True
            if l + 1 < TAILLE and g[l][c] == g[l + 1][c]:
                return True
    return False


def dessiner(jeu):
    ecran.fill(FOND)
    ecran.blit(petite.render(f"Score : {jeu['score']}", True, TEXTE), (MARGE, 14))
    for l in range(TAILLE):
        for c in range(TAILLE):
            x = MARGE + c * (TAILLE_CASE + MARGE)
            y = 50 + MARGE + l * (TAILLE_CASE + MARGE)
            valeur = jeu["grille"][l][c]
            couleur = couleur_tuile(valeur) if valeur else melange(FOND, TEXTE, 0.08)
            pygame.draw.rect(ecran, couleur, (x, y, TAILLE_CASE, TAILLE_CASE), border_radius=10)
            if valeur:
                txt = police.render(str(valeur), True, FOND)
                ecran.blit(txt, txt.get_rect(center=(x + TAILLE_CASE // 2, y + TAILLE_CASE // 2)))
    if jeu["fini"]:
        voile = pygame.Surface((COTE, COTE + 50), pygame.SRCALPHA)
        voile.fill((*FOND, 200))
        ecran.blit(voile, (0, 0))
        for i, ligne in enumerate([jeu["fini"], "Espace pour rejouer"]):
            txt = petite.render(ligne, True, TEXTE)
            ecran.blit(txt, txt.get_rect(center=(COTE // 2, COTE // 2 + i * 36)))
    pygame.display.flip()


async def main():
    jeu = nouvelle_partie()
    touches = {pygame.K_LEFT: "gauche", pygame.K_RIGHT: "droite",
               pygame.K_UP: "haut", pygame.K_DOWN: "bas"}
    while True:
        for evenement in pygame.event.get():
            if evenement.type == pygame.QUIT:
                pygame.quit()
                return
            if evenement.type == pygame.KEYDOWN:
                if jeu["fini"] and evenement.key == pygame.K_SPACE:
                    jeu = nouvelle_partie()
                elif not jeu["fini"] and evenement.key in touches:
                    jouer(jeu, touches[evenement.key])
        dessiner(jeu)
        horloge.tick(60)
        await asyncio.sleep(0)


asyncio.run(main())
