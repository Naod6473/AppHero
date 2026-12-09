# Pendu : devine le mot avant que le bonhomme soit pendu.
# Pour jouer chez toi : pip install pygame-ce   puis   python pendu.py
import asyncio
import random
import pygame

# --- Réglages ---
ERREURS_MAX = 7       # erreurs permises
LONGUEUR_MIN = 5      # longueur minimale des mots tirés
MOTS = """ARCADE BALEINE CASTOR DRAGON ECUREUIL FROMAGE GIRAFE HIBOU IGLOO JONGLEUR KAYAK
LAMPADAIRE MOUSTACHE NUAGE ORANGE PINGOUIN QUILLE RENARD SAPIN TORTUE VOLCAN WAGON YAOURT ZEBRE
ABRICOT BOUSSOLE CROISSANT DINOSAURE ESCARGOT FUSEE GRENOUILLE HAMSTER ILE JARDIN KANGOUROU
LICORNE MANEGE NAVIRE OURAGAN PIRATE RADIS SOUSMARIN TROMPETTE VAMPIRE PYTHON CLAVIER ECRAN
SOURIS PROGRAMME BOUCLE VARIABLE FONCTION TABLEAU PIXEL MANETTE CHATEAU CHOCOLAT PARAPLUIE
""".split()
LARGEUR = 640         # en pixels
HAUTEUR = 480
FOND = (18, 20, 32)
JOUEUR = (88, 214, 120)
CIBLE = (240, 84, 96)
TEXTE = (245, 245, 245)

pygame.init()
ecran = pygame.display.set_mode((LARGEUR, HAUTEUR))
pygame.display.set_caption("Pendu")
grande = pygame.font.Font(None, 56)
police = pygame.font.Font(None, 30)
horloge = pygame.time.Clock()
ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
TOUCHE = (LARGEUR - 40) // 13


def melange(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def nouvelle_partie():
    choix = [m for m in MOTS if len(m) >= LONGUEUR_MIN] or MOTS
    return {"mot": random.choice(choix), "essais": set(), "fin": None}


def erreurs(jeu):
    return len([l for l in jeu["essais"] if l not in jeu["mot"]])


def proposer(jeu, lettre):
    if jeu["fin"] or lettre in jeu["essais"]:
        return
    jeu["essais"].add(lettre)
    if all(l in jeu["essais"] for l in jeu["mot"]):
        jeu["fin"] = "Gagné !"
    elif erreurs(jeu) >= ERREURS_MAX:
        jeu["fin"] = "Pendu ! C'était " + jeu["mot"]


def rect_touche(i):
    return pygame.Rect(20 + (i % 13) * TOUCHE, HAUTEUR - 110 + (i // 13) * 50, TOUCHE - 6, 42)


def dessiner(jeu):
    ecran.fill(FOND)
    # la potence et le bonhomme, dessinés au prorata des erreurs
    etapes = [((60, 290), (220, 290)), ((100, 290), (100, 50)), ((100, 50), (230, 50)), ((230, 50), (230, 90)),
              "tete", ((230, 140), (230, 210)), ((230, 160), (195, 185)), ((230, 160), (265, 185)),
              ((230, 210), (200, 255)), ((230, 210), (260, 255))]
    a_dessiner = round(erreurs(jeu) * len(etapes) / ERREURS_MAX)
    for i, etape in enumerate(etapes[:a_dessiner]):
        couleur = TEXTE if i < 4 else CIBLE
        if etape == "tete":
            pygame.draw.circle(ecran, couleur, (230, 115), 25, 5)
        else:
            pygame.draw.line(ecran, couleur, etape[0], etape[1], 5)
    affiche = " ".join(l if l in jeu["essais"] or jeu["fin"] else "_" for l in jeu["mot"])
    txt = grande.render(affiche, True, JOUEUR)
    ecran.blit(txt, txt.get_rect(midleft=(300, 140)) if txt.get_width() < LARGEUR - 310 else txt.get_rect(center=(LARGEUR // 2, 320)))
    info = jeu["fin"] + "  (Espace pour rejouer)" if jeu["fin"] else f"Erreurs : {erreurs(jeu)} / {ERREURS_MAX}"
    ecran.blit(police.render(info, True, TEXTE), (300, 210))
    for i, lettre in enumerate(ALPHABET):
        r = rect_touche(i)
        if lettre in jeu["essais"]:
            fond = JOUEUR if lettre in jeu["mot"] else melange(FOND, TEXTE, 0.08)
        else:
            fond = melange(FOND, TEXTE, 0.22)
        pygame.draw.rect(ecran, fond, r, border_radius=6)
        t = police.render(lettre, True, FOND if lettre in jeu["essais"] and lettre in jeu["mot"] else TEXTE)
        ecran.blit(t, t.get_rect(center=r.center))
    pygame.display.flip()


async def main():
    jeu = nouvelle_partie()
    while True:
        for evenement in pygame.event.get():
            if evenement.type == pygame.QUIT:
                pygame.quit()
                return
            if evenement.type == pygame.KEYDOWN:
                if jeu["fin"] and evenement.key == pygame.K_SPACE:
                    jeu = nouvelle_partie()
                elif evenement.unicode and evenement.unicode.upper() in ALPHABET:
                    proposer(jeu, evenement.unicode.upper())
            if evenement.type == pygame.MOUSEBUTTONDOWN:
                if jeu["fin"]:
                    jeu = nouvelle_partie()
                    continue
                for i, lettre in enumerate(ALPHABET):
                    if rect_touche(i).collidepoint(evenement.pos):
                        proposer(jeu, lettre)
        dessiner(jeu)
        horloge.tick(30)
        await asyncio.sleep(0)  # laisse respirer le navigateur (sans effet sur PC)


asyncio.run(main())
