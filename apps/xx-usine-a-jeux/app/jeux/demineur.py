# Démineur : découvre toutes les cases sans faire sauter de mine.
# Pour jouer chez toi : pip install pygame-ce   puis   python demineur.py
import asyncio
import random
import pygame

# --- Réglages ---
COLONNES = 12
LIGNES = 12
MINES = 20            # nombre de mines cachées
TAILLE_CASE = 34      # en pixels
FOND = (18, 20, 32)
JOUEUR = (88, 214, 120)
CIBLE = (240, 84, 96)
TEXTE = (245, 245, 245)

pygame.init()
HAUT = 50
ecran = pygame.display.set_mode((COLONNES * TAILLE_CASE, LIGNES * TAILLE_CASE + HAUT))
pygame.display.set_caption("Démineur")
police = pygame.font.Font(None, 28)
chiffres = pygame.font.Font(None, TAILLE_CASE)
horloge = pygame.time.Clock()


def melange(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def voisins(x, y):
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            nx, ny = x + dx, y + dy
            if (dx or dy) and 0 <= nx < COLONNES and 0 <= ny < LIGNES:
                yield nx, ny


def nouvelle_partie():
    return {"mines": None, "ouvertes": set(), "drapeaux": set(), "fin": None, "mode_drapeau": False}


def poser_mines(jeu, x, y):
    # le premier clic n'est jamais une mine, ni ses voisins
    interdites = {(x, y), *voisins(x, y)}
    cases = [(cx, cy) for cx in range(COLONNES) for cy in range(LIGNES) if (cx, cy) not in interdites]
    jeu["mines"] = set(random.sample(cases, min(MINES, len(cases))))


def autour(jeu, x, y):
    return sum((v in jeu["mines"]) for v in voisins(x, y))


def ouvrir(jeu, x, y):
    if jeu["mines"] is None:
        poser_mines(jeu, x, y)
    if (x, y) in jeu["drapeaux"]:
        return
    if (x, y) in jeu["mines"]:
        jeu["fin"] = "Boum ! Clic pour rejouer"
        return
    a_voir = [(x, y)]
    while a_voir:  # on ouvre en cascade les zones sans mine autour
        cx, cy = a_voir.pop()
        if (cx, cy) in jeu["ouvertes"]:
            continue
        jeu["ouvertes"].add((cx, cy))
        jeu["drapeaux"].discard((cx, cy))
        if autour(jeu, cx, cy) == 0:
            a_voir.extend(voisins(cx, cy))
    if len(jeu["ouvertes"]) == COLONNES * LIGNES - len(jeu["mines"]):
        jeu["fin"] = "Gagné ! Clic pour rejouer"


def dessiner(jeu):
    ecran.fill(FOND)
    reste = MINES - len(jeu["drapeaux"])
    mode = "drapeau" if jeu["mode_drapeau"] else "pioche"
    titre = jeu["fin"] or f"Mines : {reste}   Outil : {mode} (Espace)"
    ecran.blit(police.render(titre, True, TEXTE), (10, 16))
    for x in range(COLONNES):
        for y in range(LIGNES):
            r = pygame.Rect(x * TAILLE_CASE + 1, HAUT + y * TAILLE_CASE + 1, TAILLE_CASE - 2, TAILLE_CASE - 2)
            centre = r.center
            if (x, y) in jeu["ouvertes"]:
                pygame.draw.rect(ecran, melange(FOND, TEXTE, 0.08), r, border_radius=4)
                n = autour(jeu, x, y)
                if n:
                    txt = chiffres.render(str(n), True, melange(JOUEUR, CIBLE, (n - 1) / 4))
                    ecran.blit(txt, txt.get_rect(center=centre))
            else:
                pygame.draw.rect(ecran, melange(FOND, TEXTE, 0.25), r, border_radius=4)
                if (x, y) in jeu["drapeaux"]:
                    pygame.draw.polygon(ecran, CIBLE, [(centre[0] - 6, centre[1] - 9), (centre[0] + 8, centre[1] - 4), (centre[0] - 6, centre[1] + 1)])
                    pygame.draw.line(ecran, TEXTE, (centre[0] - 6, centre[1] - 9), (centre[0] - 6, centre[1] + 9), 2)
            if jeu["fin"] and jeu["mines"] and (x, y) in jeu["mines"]:
                pygame.draw.circle(ecran, CIBLE, centre, TAILLE_CASE // 4)
    pygame.display.flip()


async def main():
    jeu = nouvelle_partie()
    while True:
        for evenement in pygame.event.get():
            if evenement.type == pygame.QUIT:
                pygame.quit()
                return
            if evenement.type == pygame.KEYDOWN and evenement.key == pygame.K_SPACE:
                jeu["mode_drapeau"] = not jeu["mode_drapeau"]
            if evenement.type == pygame.MOUSEBUTTONDOWN:
                if jeu["fin"]:
                    jeu = nouvelle_partie()
                    continue
                x, y = evenement.pos[0] // TAILLE_CASE, (evenement.pos[1] - HAUT) // TAILLE_CASE
                if not (0 <= x < COLONNES and 0 <= y < LIGNES) or (x, y) in jeu["ouvertes"]:
                    continue
                # clic droit, ou outil drapeau : on pose / retire un drapeau
                if evenement.button == 3 or jeu["mode_drapeau"]:
                    jeu["drapeaux"] ^= {(x, y)}
                else:
                    ouvrir(jeu, x, y)
        dessiner(jeu)
        horloge.tick(30)
        await asyncio.sleep(0)  # laisse respirer le navigateur (sans effet sur PC)


asyncio.run(main())
