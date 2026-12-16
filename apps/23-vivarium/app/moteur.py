import numpy as np

H = W = 128
mode = 'vie'
gen = 0
A = np.zeros((H, W), np.uint8)
C = np.zeros((H, W, 3), np.float32)
T = np.zeros((H, W), np.float32)
Kf = None
R = 13

def lut(stops):
    xs = [s[0] for s in stops]
    out = np.zeros((256, 3), np.float32)
    for k in range(3):
        out[:, k] = np.interp(np.arange(256) / 255, xs, [s[1][k] for s in stops])
    return out

BG = np.array([10, 16, 13], np.float32)
LUTS = {
    'vie': lut([(0, BG), (0.25, (24, 58, 34)), (0.9, (90, 170, 60)), (1, (200, 248, 70))]),
    'laby': lut([(0, BG), (0.3, (60, 38, 18)), (0.9, (200, 120, 40)), (1, (255, 196, 90))]),
    'lenia': lut([(0, BG), (0.2, (10, 60, 70)), (0.5, (30, 170, 170)), (0.8, (190, 245, 120)), (1, (255, 255, 230))]),
}

def voisins(a):
    n = np.zeros(a.shape, np.uint8)
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            if dy or dx:
                n += np.roll(np.roll(a, dy, 0), dx, 1)
    return n

def noyau(r):
    y, x = np.ogrid[-H // 2:H // 2, -W // 2:W // 2]
    d = np.sqrt(x * x + y * y) / r
    k = np.where(d < 1, np.exp(4 - 1 / np.maximum(d * (1 - d), 1e-6)), 0)
    k /= k.sum()
    return np.fft.fft2(np.fft.ifftshift(k))

def reset(n, m):
    global H, W, mode, A, C, T, Kf, gen
    H = W = int(n); mode = m; gen = 0
    A = np.zeros((H, W), np.float32 if m == 'lenia' else np.uint8)
    C = np.zeros((H, W, 3), np.float32)
    T = np.zeros((H, W), np.float32)
    Kf = noyau(R) if m == 'lenia' else None
    if m == 'infection':
        inf_reset()

def step(k=1):
    global A, C, gen
    for _ in range(int(k)):
        gen += 1
        if mode == 'infection':
            inf_step()
            continue
        if mode == 'lenia':
            U = np.real(np.fft.ifft2(np.fft.fft2(A) * Kf))
            G = 2 * np.exp(-((U - 0.15) ** 2) / (2 * 0.015 ** 2)) - 1
            A = np.clip(A + 0.1 * G, 0, 1).astype(np.float32)
            continue
        n = voisins(A)
        if mode == 'laby':
            new = (n == 3) | ((A == 1) & (n >= 1) & (n <= 5))
        else:
            new = (n == 3) | ((A == 1) & ((n == 2) | (n == 3)))
        if mode == 'couleurs':
            nes = new & (A == 0)
            if nes.any():
                s = np.zeros_like(C)
                ca = C * A[..., None]
                for dy in (-1, 0, 1):
                    for dx in (-1, 0, 1):
                        if dy or dx:
                            s += np.roll(np.roll(ca, dy, 0), dx, 1)
                m = s / np.maximum(n, 1)[..., None]
                # le melange, plus une pointe de mutation pour que les couleurs ne virent pas au gris
                mu = m[nes]
                mu = mu.mean(1, keepdims=True) + (mu - mu.mean(1, keepdims=True)) * 1.15
                C[nes] = np.clip(mu + np.random.normal(0, 10, mu.shape), 0, 255)
        A = new.astype(np.uint8)

def frame():
    global T
    if mode == 'infection':
        rgb = inf_frame()
    elif mode == 'lenia':
        rgb = LUTS['lenia'][(A * 255).astype(np.uint8)]
    else:
        T = np.maximum(T * 0.8, A)
        if mode == 'couleurs':
            rgb = BG + (C - BG) * (T ** 1.6)[..., None]
        else:
            rgb = LUTS[mode][(T * 255).astype(np.uint8)]
    out = np.empty((H, W, 4), np.uint8)
    out[..., :3] = rgb
    out[..., 3] = 255
    return out

def paint(xs, ys, vs, r=0, g=0, b=0):
    xs = np.asarray(list(xs), int) % W
    ys = np.asarray(list(ys), int) % H
    vs = np.asarray(list(vs), np.float32)
    if mode == 'infection':
        on = vs > 0
        P[ys[on], xs[on]] = int(r)
        AGE[ys[on], xs[on]] = 0
        off = ~on
        P[ys[off], xs[off]] = 0
        T[ys[off], xs[off]] = 1
        return
    if mode == 'lenia':
        A[ys, xs] = np.maximum(A[ys, xs], vs) if vs.max() > 0 else 0
    else:
        on = vs > 0
        A[ys, xs] = on
        C[ys[on], xs[on]] = (r, g, b)
        T[ys[on], xs[on]] = 1

def hasard(pal):
    global A, C
    rng = np.random.default_rng()
    if mode == 'infection':
        inf_hasard()
        return
    if mode == 'lenia':
        A[:] = 0
        return
    d = 0.5 if mode == 'laby' else 0.28
    A = (rng.random((H, W)) < d).astype(np.uint8)
    if mode == 'laby':
        m = np.zeros((H, W), bool)
        c = H // 2; w = H // 8
        m[c - w:c + w, c - w:c + w] = True
        A = (A & m).astype(np.uint8)
    pal = np.asarray(list(pal), np.float32).reshape(-1, 3)
    C = pal[rng.integers(0, len(pal), (H, W))]

def population():
    if mode == 'infection':
        return float((P > 0).sum())
    return float(A.sum())

# ---------- Infection : un tissu vivant rongé par des parasites en labyrinthe ----------
P = np.zeros((H, W), np.int8)       # souche du parasite (0 = aucun, 1 Ver, 2 Lierre, 3 Corail)
AGE = np.zeros((H, W), np.float32)  # âge de chaque cellule parasite
TEX = None
IMM = 0.02                          # force de défense du tissu
SPORES = 0.01                       # réveil de spores dormantes
tick = 0
SURVIE = {1: (1, 2, 3, 4, 5), 2: (1, 2, 3, 4), 3: (2, 3, 4, 5, 6, 7, 8)}
FAIM = {1: 0.016, 2: 0.02, 3: 0.012}
COUL = np.array([[0, 0, 0], [184, 240, 58], [185, 140, 255], [255, 179, 71]], np.float32)

def texture():
    rng = np.random.default_rng(7)
    t = rng.random((H, W)).astype(np.float32)
    for _ in range(3):
        t = (t + np.roll(t, 1, 0) + np.roll(t, -1, 0) + np.roll(t, 1, 1) + np.roll(t, -1, 1)) / 5
    t = (t - t.min()) / (t.max() - t.min() + 1e-6)
    return 0.72 + 0.4 * t

def inf_reset():
    global P, AGE, TEX, T
    P = np.zeros((H, W), np.int8)
    AGE = np.zeros((H, W), np.float32)
    T = np.ones((H, W), np.float32)
    TEX = texture()

def set_imm(v):
    global IMM
    IMM = float(v)

def inf_step():
    global P, AGE, T
    rng = np.random.default_rng()
    cnt = [None] + [voisins((P == s).astype(np.uint8)) for s in (1, 2, 3)]
    tot = cnt[1] + cnt[2] + cnt[3]
    vide = P == 0
    new = np.zeros_like(P)
    for s in (1, 2, 3):
        own = cnt[s]; ennemis = tot - own
        survit = (P == s) & np.isin(own, SURVIE[s]) & (ennemis < 3)
        nait = vide & (own == 3) & (ennemis < 3) & (T > 0.2) & (new == 0)
        new[survit | nait] = s
    # le parasite mange le tissu ; sans nourriture, il meurt et laisse une nécrose
    for s in (1, 2, 3):
        T[new == s] -= FAIM[s]
    new[(new > 0) & (T <= 0.02)] = 0
    # le tissu sain se défend : plus il y a de chair saine autour, plus le parasite risque d'être tué
    sain = voisins(((new == 0) & (T > 0.7)).astype(np.uint8))
    tue = (new > 0) & (rng.random((H, W)) < IMM * sain / 8)
    new[tue] = 0
    # cicatrisation lente là où il n'y a plus de parasite
    calme = (new == 0) & (tot == 0)
    T[calme] += 0.004
    np.clip(T, 0, 1, out=T)
    AGE = np.where((new == P) & (new > 0), AGE + 1, 0).astype(np.float32)
    P = new
    # des spores dormantes se réveillent parfois dans la chair saine : la maladie revient
    if rng.random() < SPORES * H * W / 16384:
        y, x = rng.integers(0, H - 8, 2)
        if T[y:y + 8, x:x + 8].min() > 0.8:
            bloc = rng.random((6, 6)) < 0.6
            P[y:y + 6, x:x + 6][bloc] = rng.integers(1, 4)

CHAIR = lut([(0, (14, 6, 6)), (0.25, (40, 12, 14)), (0.6, (88, 26, 36)), (1, (130, 40, 56))])

def flou(x):
    for _ in range(2):
        x = (x + np.roll(x, 1, 0) + np.roll(x, -1, 0) + np.roll(x, 1, 1) + np.roll(x, -1, 1)) / 5
    return x

def inf_frame():
    global tick
    tick += 1
    rgb = CHAIR[(T * 255).astype(np.uint8)] * TEX[..., None]
    m = P > 0
    pouls = 0.55 + 0.45 * (0.5 + 0.5 * np.sin(tick * 0.22 - AGE * 0.45))
    pouls = pouls + 0.5 * np.exp(-AGE / 3)          # les pointes qui avancent brillent plus
    c = COUL[P] * (pouls * m)[..., None]
    halo = np.stack([flou(c[..., k]) for k in range(3)], -1)
    rgb = np.where(m[..., None], c, rgb + 0.9 * halo)
    return np.clip(rgb, 0, 255)

def inf_stats():
    n = float(H * W)
    return [float((P > 0).sum()) / n * 100, float((T < 0.25).sum()) / n * 100] + [float((P == s).sum()) / n * 100 for s in (1, 2, 3)]

def inf_hasard():
    inf_reset()
    rng = np.random.default_rng()
    for s in (1, 2, 3):
        y, x = rng.integers(H // 6, H - H // 6, 2)
        bloc = rng.random((8, 8)) < (0.85 if s == 3 else 0.5)
        ys, xs = np.nonzero(bloc)
        P[(ys + y) % H, (xs + x) % W] = s
