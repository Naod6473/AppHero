# Casse-briques : garde la balle en jeu et casse toutes les briques.
# Pour jouer chez toi : pip install pygame-ce   puis   python casse_briques.py
import asyncio
import pygame

# --- Réglages ---
VITESSE_BALLE = 6     # pixels par image
LIGNES_BRIQUES = 6    # nombre de rangées de briques
LARGEUR_RAQUETTE = 100  # en pixels
VIES = 3
LARGEUR = 600         # en pixels
HAUTEUR = 480
FOND = (18, 20, 32)
JOUEUR = (88, 214, 120)
CIBLE = (240, 84, 96)
TEXTE = (245, 245, 245)

pygame.init()
ecran = pygame.display.set_mode((LARGEUR, HAUTEUR))
pygame.display.set_caption("Casse-briques")
police = pygame.font.Font(None, 30)
horloge = pygame.time.Clock()
COLONNES = 10
BRIQUE_L, BRIQUE_H = LARGEUR // COLONNES, 22


def melange(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def nouvelles_briques():
    return [pygame.Rect(c * BRIQUE_L, 60 + l * BRIQUE_H, BRIQUE_L, BRIQUE_H)
            for l in range(LIGNES_BRIQUES) for c in range(COLONNES)]


def nouvelle_partie():
    return {"briques": nouvelles_briques(), "raquette": LARGEUR / 2, "vies": VIES, "score": 0,
            "collee": True, "balle": pygame.Vector2(), "vitesse": pygame.Vector2(), "fin": None}


def lancer_balle(jeu):
    jeu["collee"] = False
    jeu["vitesse"] = pygame.Vector2(0.5, -1).normalize() * VITESSE_BALLE


def avancer(jeu):
    if jeu["collee"]:
        jeu["balle"] = pygame.Vector2(jeu["raquette"], HAUTEUR - 46)
        return
    b, v = jeu["balle"], jeu["vitesse"]
    b.x += v.x
    if b.x < 8 or b.x > LARGEUR - 8:
        v.x *= -1
        b.x = max(8, min(LARGEUR - 8, b.x))
    for brique in jeu["briques"]:
        if brique.collidepoint(b):
            v.x *= -1
            b.x += v.x
            jeu["briques"].remove(brique)
            jeu["score"] += 10
            break
    b.y += v.y
    if b.y < 8:
        v.y *= -1
        b.y = 8
    for brique in jeu["briques"]:
        if brique.collidepoint(b):
            v.y *= -1
            b.y += v.y
            jeu["briques"].remove(brique)
            jeu["score"] += 10
            break
    raquette = pygame.Rect(jeu["raquette"] - LARGEUR_RAQUETTE / 2, HAUTEUR - 36, LARGEUR_RAQUETTE, 12)
    if v.y > 0 and raquette.collidepoint(b.x, b.y + 8):
        # l'angle dépend de l'endroit où la balle touche la raquette
        decalage = (b.x - jeu["raquette"]) / (LARGEUR_RAQUETTE / 2)
        jeu["vitesse"] = pygame.Vector2(decalage, -1).normalize() * VITESSE_BALLE
    if b.y > HAUTEUR:
        jeu["vies"] -= 1
        jeu["collee"] = True
        if jeu["vies"] == 0:
            jeu["fin"] = "Perdu !"
    if not jeu["briques"]:
        jeu["fin"] = "Gagné !"


def dessiner(jeu):
    ecran.fill(FOND)
    for brique in jeu["briques"]:
        rang = (brique.y - 60) // BRIQUE_H
        couleur = melange(CIBLE, JOUEUR, rang / max(1, LIGNES_BRIQUES - 1))
        pygame.draw.rect(ecran, couleur, brique.inflate(-4, -4), border_radius=4)
    pygame.draw.rect(ecran, JOUEUR, (jeu["raquette"] - LARGEUR_RAQUETTE / 2, HAUTEUR - 36,
                                     LARGEUR_RAQUETTE, 12), border_radius=6)
    pygame.draw.circle(ecran, TEXTE, jeu["balle"], 8)
    ecran.blit(police.render(f"Score : {jeu['score']}", True, TEXTE), (12, 16))
    vies = police.render(f"Vies : {jeu['vies']}", True, TEXTE)
    ecran.blit(vies, (LARGEUR - vies.get_width() - 12, 16))
    message = None
    if jeu["fin"]:
        message = jeu["fin"] + " Espace pour rejouer"
    elif jeu["collee"]:
        message = "Espace pour lancer la balle"
    if message:
        txt = police.render(message, True, TEXTE)
        ecran.blit(txt, txt.get_rect(center=(LARGEUR // 2, HAUTEUR // 2 + 60)))
    pygame.display.flip()


async def main():
    jeu = nouvelle_partie()
    while True:
        for evenement in pygame.event.get():
            if evenement.type == pygame.QUIT:
                pygame.quit()
                return
            if evenement.type == pygame.MOUSEMOTION:
                jeu["raquette"] = evenement.pos[0]
            espace = evenement.type == pygame.KEYDOWN and evenement.key == pygame.K_SPACE
            if espace or evenement.type == pygame.MOUSEBUTTONDOWN:
                if jeu["fin"]:
                    jeu = nouvelle_partie()
                elif jeu["collee"]:
                    lancer_balle(jeu)
        touches = pygame.key.get_pressed()
        jeu["raquette"] += (touches[pygame.K_RIGHT] - touches[pygame.K_LEFT]) * 9
        jeu["raquette"] = max(LARGEUR_RAQUETTE / 2, min(LARGEUR - LARGEUR_RAQUETTE / 2, jeu["raquette"]))
        if not jeu["fin"]:
            avancer(jeu)
        dessiner(jeu)
        horloge.tick(60)
        await asyncio.sleep(0)  # laisse respirer le navigateur (sans effet sur PC)


asyncio.run(main())
