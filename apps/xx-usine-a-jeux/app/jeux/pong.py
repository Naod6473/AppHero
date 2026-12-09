# Pong : renvoie la balle, ne la laisse pas passer.
# Pour jouer chez toi : pip install pygame-ce   puis   python pong.py
import asyncio
import random
import pygame

# --- Réglages ---
VITESSE_BALLE = 6     # pixels par image au départ
NIVEAU_ORDI = 5       # de 1 (tranquille) à 10 (imbattable ou presque)
POINTS_GAGNANTS = 7   # le premier à ce score gagne
CONTRE_ORDI = True    # False : deux joueurs (Z/S à gauche, flèches à droite)
LARGEUR = 640         # en pixels
HAUTEUR = 420
FOND = (18, 20, 32)
JOUEUR = (88, 214, 120)
CIBLE = (240, 84, 96)
TEXTE = (245, 245, 245)

pygame.init()
ecran = pygame.display.set_mode((LARGEUR, HAUTEUR))
pygame.display.set_caption("Pong")
grande = pygame.font.Font(None, 72)
police = pygame.font.Font(None, 30)
horloge = pygame.time.Clock()
RAQ_L, RAQ_H = 12, 80


def engager(jeu, sens):
    jeu["balle"] = pygame.Vector2(LARGEUR / 2, HAUTEUR / 2)
    angle = random.uniform(-0.6, 0.6)
    jeu["vitesse"] = pygame.Vector2(sens, angle).normalize() * VITESSE_BALLE


def nouvelle_partie():
    jeu = {"gauche": HAUTEUR / 2, "droite": HAUTEUR / 2, "scores": [0, 0], "fin": None}
    engager(jeu, random.choice((-1, 1)))
    return jeu


def bouger_raquette(y, dy):
    return max(RAQ_H / 2, min(HAUTEUR - RAQ_H / 2, y + dy))


def rebond(jeu, y_raquette, x_bord, sens):
    b, v = jeu["balle"], jeu["vitesse"]
    if abs(b.y - y_raquette) <= RAQ_H / 2 + 6 and (b.x - x_bord) * sens >= 0 and (b.x - v.x - x_bord) * sens < 0:
        # plus on tape loin du centre, plus la balle part en biais
        decalage = (b.y - y_raquette) / (RAQ_H / 2)
        jeu["vitesse"] = pygame.Vector2(sens, decalage * 0.9).normalize() * (v.length() * 1.05)
        b.x = x_bord


def avancer(jeu, touches):
    pas = 7
    if CONTRE_ORDI:
        haut, bas = touches[pygame.K_UP] or touches[pygame.K_z], touches[pygame.K_DOWN] or touches[pygame.K_s]
        jeu["gauche"] = bouger_raquette(jeu["gauche"], (bas - haut) * pas)
        # l'ordinateur suit la balle, plus ou moins vite selon son niveau
        ecart = jeu["balle"].y - jeu["droite"]
        jeu["droite"] = bouger_raquette(jeu["droite"], max(-NIVEAU_ORDI, min(NIVEAU_ORDI, ecart)))
    else:
        jeu["gauche"] = bouger_raquette(jeu["gauche"], (touches[pygame.K_s] - touches[pygame.K_z]) * pas)
        jeu["droite"] = bouger_raquette(jeu["droite"], (touches[pygame.K_DOWN] - touches[pygame.K_UP]) * pas)
    jeu["balle"] += jeu["vitesse"]
    b = jeu["balle"]
    if b.y < 6 or b.y > HAUTEUR - 6:
        jeu["vitesse"].y *= -1
        b.y = max(6, min(HAUTEUR - 6, b.y))
    rebond(jeu, jeu["gauche"], 30 + RAQ_L, 1)
    rebond(jeu, jeu["droite"], LARGEUR - 30 - RAQ_L, -1)
    if b.x < 0 or b.x > LARGEUR:
        gagnant = 1 if b.x < 0 else 0
        jeu["scores"][gagnant] += 1
        if jeu["scores"][gagnant] >= POINTS_GAGNANTS:
            if gagnant == 0:
                jeu["fin"] = "Tu as gagné !" if CONTRE_ORDI else "La gauche gagne"
            else:
                jeu["fin"] = "L'ordinateur gagne" if CONTRE_ORDI else "La droite gagne"
        engager(jeu, -1 if gagnant == 0 else 1)


def dessiner(jeu):
    ecran.fill(FOND)
    for y in range(0, HAUTEUR, 24):
        pygame.draw.rect(ecran, TEXTE, (LARGEUR // 2 - 2, y + 6, 4, 12))
    for i, s in enumerate(jeu["scores"]):
        txt = grande.render(str(s), True, TEXTE)
        ecran.blit(txt, txt.get_rect(center=(LARGEUR // 2 + (-80 if i == 0 else 80), 50)))
    pygame.draw.rect(ecran, JOUEUR, (30, jeu["gauche"] - RAQ_H / 2, RAQ_L, RAQ_H), border_radius=5)
    pygame.draw.rect(ecran, CIBLE, (LARGEUR - 30 - RAQ_L, jeu["droite"] - RAQ_H / 2, RAQ_L, RAQ_H), border_radius=5)
    pygame.draw.circle(ecran, TEXTE, jeu["balle"], 8)
    if jeu["fin"]:
        for i, ligne in enumerate([jeu["fin"], "Espace pour rejouer"]):
            txt = police.render(ligne, True, TEXTE)
            ecran.blit(txt, txt.get_rect(center=(LARGEUR // 2, HAUTEUR // 2 + i * 34)))
    pygame.display.flip()


async def main():
    jeu = nouvelle_partie()
    while True:
        for evenement in pygame.event.get():
            if evenement.type == pygame.QUIT:
                pygame.quit()
                return
            if evenement.type == pygame.KEYDOWN and jeu["fin"] and evenement.key == pygame.K_SPACE:
                jeu = nouvelle_partie()
        if not jeu["fin"]:
            avancer(jeu, pygame.key.get_pressed())
        dessiner(jeu)
        horloge.tick(60)
        await asyncio.sleep(0)  # laisse respirer le navigateur (sans effet sur PC)


asyncio.run(main())
