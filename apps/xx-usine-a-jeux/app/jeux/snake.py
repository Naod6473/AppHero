# Snake : mange les pommes, ne te mords pas la queue.
# Pour jouer chez toi : pip install pygame-ce   puis   python snake.py
import asyncio
import random
import pygame

# --- Réglages ---
VITESSE = 8           # cases parcourues par seconde
CASES = 20            # la grille fait CASES x CASES
TAILLE_CASE = 24      # en pixels
MURS = False          # True : toucher un bord fait perdre
FOND = (18, 20, 32)
JOUEUR = (88, 214, 120)
CIBLE = (240, 84, 96)
TEXTE = (245, 245, 245)

pygame.init()
COTE = CASES * TAILLE_CASE
ecran = pygame.display.set_mode((COTE, COTE))
pygame.display.set_caption("Snake")
police = pygame.font.Font(None, 30)
horloge = pygame.time.Clock()
DIRECTIONS = {
    pygame.K_UP: (0, -1), pygame.K_DOWN: (0, 1),
    pygame.K_LEFT: (-1, 0), pygame.K_RIGHT: (1, 0),
}


def nouvelle_pomme(serpent):
    libres = [(x, y) for x in range(CASES) for y in range(CASES) if (x, y) not in serpent]
    return random.choice(libres)


def nouvelle_partie():
    milieu = CASES // 2
    serpent = [(milieu, milieu), (milieu - 1, milieu), (milieu - 2, milieu)]
    return {"serpent": serpent, "direction": (1, 0), "suivante": (1, 0),
            "pomme": nouvelle_pomme(serpent), "score": 0, "perdu": False, "temps": 0.0}


def avancer(jeu):
    jeu["direction"] = jeu["suivante"]
    tete_x, tete_y = jeu["serpent"][0]
    dx, dy = jeu["direction"]
    tete = (tete_x + dx, tete_y + dy)
    if MURS:
        if not (0 <= tete[0] < CASES and 0 <= tete[1] < CASES):
            jeu["perdu"] = True
            return
    else:
        tete = (tete[0] % CASES, tete[1] % CASES)
    if tete in jeu["serpent"][:-1]:
        jeu["perdu"] = True
        return
    jeu["serpent"].insert(0, tete)
    if tete == jeu["pomme"]:
        jeu["score"] += 1
        jeu["pomme"] = nouvelle_pomme(jeu["serpent"])
    else:
        jeu["serpent"].pop()


def dessiner(jeu):
    ecran.fill(FOND)
    px, py = jeu["pomme"]
    pygame.draw.ellipse(ecran, CIBLE, (px * TAILLE_CASE + 3, py * TAILLE_CASE + 3,
                                       TAILLE_CASE - 6, TAILLE_CASE - 6))
    for x, y in jeu["serpent"]:
        pygame.draw.rect(ecran, JOUEUR, (x * TAILLE_CASE + 1, y * TAILLE_CASE + 1,
                                         TAILLE_CASE - 2, TAILLE_CASE - 2), border_radius=6)
    ecran.blit(police.render(f"Score : {jeu['score']}", True, TEXTE), (10, 8))
    if jeu["perdu"]:
        message = police.render("Perdu ! Espace pour rejouer", True, TEXTE)
        ecran.blit(message, message.get_rect(center=(COTE // 2, COTE // 2)))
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
            if evenement.type == pygame.KEYDOWN:
                if jeu["perdu"] and evenement.key == pygame.K_SPACE:
                    jeu = nouvelle_partie()
                elif evenement.key in DIRECTIONS:
                    dx, dy = DIRECTIONS[evenement.key]
                    # interdit de faire demi-tour sur soi-même
                    if (dx, dy) != (-jeu["direction"][0], -jeu["direction"][1]):
                        jeu["suivante"] = (dx, dy)
        if not jeu["perdu"]:
            jeu["temps"] += ecoule
            while jeu["temps"] >= 1 / VITESSE and not jeu["perdu"]:
                jeu["temps"] -= 1 / VITESSE
                avancer(jeu)
        dessiner(jeu)
        horloge.tick(60)
        await asyncio.sleep(0)  # laisse respirer le navigateur (sans effet sur PC)


asyncio.run(main())
