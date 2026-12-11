// Le trafic : voitures, citadines, vans, semi-remorques. Tout le monde roule dans le même sens que nous.
// Chaque voie a sa vitesse : pas de dépassement entre eux, et on vérifie à l'apparition qu'il reste toujours un passage.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { LANES } from "./world";

export type Kind = "car" | "mini" | "van" | "truck";

type Part = { w: number; h: number; l: number; x?: number; y: number; z: number; c: string };

const BODY_COLORS = ["#e8e2d4", "#c8414e", "#3d6fa3", "#2f8f83", "#e2a23a", "#6b5b95", "#2a2a33", "#9aa5b1", "#d4685a", "#f0d7a8"];
const DARK = "#1c1a24";
const GLASS = "#2c3148";
const SHADOW = "#141220";

function box(p: Part) {
  const g = new THREE.BoxGeometry(p.w, p.h, p.l);
  g.translate(p.x ?? 0, p.y, p.z);
  const col = new THREE.Color(p.c);
  const n = g.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) arr.set([col.r, col.g, col.b], i * 3);
  g.setAttribute("color", new THREE.BufferAttribute(arr, 3));
  return g;
}

function shadow(w: number, l: number, z = 0) {
  return box({ w: w + 0.16, h: 0.02, l: l + 0.12, y: 0.015, z, c: SHADOW });
}

function wheels(w: number, zs: number[], r = 0.34) {
  const out: THREE.BufferGeometry[] = [];
  for (const z of zs) for (const s of [-1, 1]) out.push(box({ w: 0.26, h: r * 2, l: r * 2, x: s * (w / 2 - 0.08), y: r, z, c: DARK }));
  return out;
}

/** Longueur, largeur et pièces (carrosserie, feux) d'un véhicule. Avant = -z. */
export function vehicleParts(kind: Kind, color: string) {
  const body: THREE.BufferGeometry[] = [];
  const lights: THREE.BufferGeometry[] = [];
  let L = 4.4, W = 1.8;
  const tail = "#ff3040", head = "#fff4d8";
  if (kind === "car" || kind === "mini") {
    const mini = kind === "mini";
    L = mini ? 3.7 : 4.5;
    W = mini ? 1.7 : 1.82;
    const H = mini ? 0.72 : 0.62;
    body.push(box({ w: W, h: H, l: L, y: 0.3 + H / 2, z: 0, c: color }));
    const cl = mini ? 2.3 : 2.3, cz = mini ? 0.3 : 0.25;
    body.push(box({ w: W - 0.16, h: 0.56, l: cl, y: 0.3 + H + 0.28, z: cz, c: color }));
    body.push(box({ w: W - 0.12, h: 0.42, l: cl - 0.3, y: 0.3 + H + 0.27, z: cz, c: GLASS }));
    body.push(box({ w: W - 0.3, h: 0.36, l: 0.04, y: 0.3 + H + 0.28, z: cz + cl / 2 + 0.01, c: GLASS }));
    body.push(box({ w: W + 0.02, h: 0.14, l: 0.12, y: 0.42, z: L / 2 - 0.02, c: DARK }));
    body.push(...wheels(W, [-L / 2 + 0.75, L / 2 - 0.75]));
    body.push(shadow(W, L));
    for (const s of [-1, 1]) {
      lights.push(box({ w: 0.36, h: 0.14, l: 0.06, x: s * (W / 2 - 0.25), y: 0.3 + H - 0.14, z: L / 2 + 0.01, c: tail }));
      lights.push(box({ w: 0.34, h: 0.12, l: 0.06, x: s * (W / 2 - 0.25), y: 0.3 + H - 0.16, z: -L / 2 - 0.01, c: head }));
    }
  } else if (kind === "van") {
    L = 5.3;
    W = 2.0;
    body.push(box({ w: W, h: 2.0, l: L - 0.9, y: 0.35 + 1.0, z: 0.45, c: color }));
    body.push(box({ w: W, h: 1.0, l: 0.95, y: 0.35 + 0.5, z: -L / 2 + 0.48, c: color }));
    body.push(box({ w: W - 0.1, h: 0.8, l: 0.5, y: 1.75, z: -L / 2 + 1.1, c: GLASS }));
    body.push(box({ w: 0.04, h: 1.7, l: 0.02, y: 1.3, z: L / 2 + 0.01, c: DARK }));
    body.push(...wheels(W, [-L / 2 + 0.9, L / 2 - 0.85], 0.36));
    body.push(shadow(W, L));
    for (const s of [-1, 1]) {
      lights.push(box({ w: 0.22, h: 0.4, l: 0.06, x: s * (W / 2 - 0.15), y: 0.9, z: L / 2 + 0.01, c: tail }));
      lights.push(box({ w: 0.36, h: 0.16, l: 0.06, x: s * (W / 2 - 0.3), y: 0.85, z: -L / 2 - 0.01, c: head }));
    }
  } else {
    // semi-remorque : cabine devant, longue remorque derrière
    W = 2.5;
    const cabL = 2.6, trL = 12.4;
    L = cabL + 0.4 + trL;
    const zc = -L / 2 + cabL / 2;
    const zt = L / 2 - trL / 2;
    body.push(box({ w: W - 0.1, h: 2.4, l: cabL, y: 0.5 + 1.2, z: zc, c: color }));
    body.push(box({ w: W - 0.2, h: 0.9, l: 1.6, y: 3.3, z: zc + 0.4, c: color }));
    body.push(box({ w: W - 0.05, h: 0.9, l: 0.05, y: 2.2, z: zc - cabL / 2 - 0.01, c: GLASS }));
    body.push(box({ w: W, h: 3.3, l: trL, y: 1.1 + 1.65, z: zt, c: "#ece8ee" }));
    body.push(box({ w: W + 0.02, h: 0.3, l: trL, y: 1.3, z: zt, c: color }));
    body.push(box({ w: W - 0.4, h: 0.5, l: L - 1, y: 0.75, z: 0.2, c: DARK }));
    body.push(box({ w: 0.04, h: 3.1, l: 0.02, y: 2.75, z: L / 2 + 0.01, c: "#9a96a2" }));
    body.push(...wheels(W, [zc - 0.6, zc + 1.2, L / 2 - 1.2, L / 2 - 2.4], 0.5));
    body.push(shadow(W, L));
    for (const s of [-1, 1]) {
      lights.push(box({ w: 0.3, h: 0.18, l: 0.06, x: s * (W / 2 - 0.2), y: 1.05, z: L / 2 + 0.03, c: tail }));
      lights.push(box({ w: 0.36, h: 0.2, l: 0.06, x: s * (W / 2 - 0.35), y: 0.95, z: -L / 2 - 0.01, c: head }));
    }
    // feux de gabarit orange
    for (const s of [-1, 1]) lights.push(box({ w: 0.08, h: 0.08, l: 0.1, x: s * (W / 2 + 0.02), y: 4.3, z: L / 2 - 0.2, c: "#ffae3a" }));
  }
  return { body: mergeGeometries(body), lights: mergeGeometries(lights), L, W };
}

export type Vehicle = {
  group: THREE.Group;
  body: THREE.Mesh;
  lights: THREE.Mesh;
  active: boolean;
  lane: number;
  x: number;
  z: number;
  speed: number;
  L: number;
  W: number;
  kind: Kind;
  passed: boolean;
  whooshed: boolean;
};

export type PassEvent = { gap: number; side: number; kind: Kind; near: boolean };

const cache = new Map<string, ReturnType<typeof vehicleParts>>();
function getParts(kind: Kind, color: string) {
  const k = kind + color;
  if (!cache.has(k)) cache.set(k, vehicleParts(kind, color));
  return cache.get(k)!;
}

export const bodyMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
export const lightMat = new THREE.MeshBasicMaterial({ vertexColors: true });

export class Traffic {
  vehicles: Vehicle[] = [];
  /** km/h de chaque voie (de gauche à droite) */
  laneSpeeds = [82, 72, 62, 52].map((k) => k / 3.6);
  private spawnTimer = 0;
  private group = new THREE.Group();

  constructor(scene: THREE.Scene, count = 34) {
    scene.add(this.group);
    for (let i = 0; i < count; i++) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(undefined, bodyMat);
      const lights = new THREE.Mesh(undefined, lightMat);
      g.add(body, lights);
      g.visible = false;
      this.group.add(g);
      this.vehicles.push({ group: g, body, lights, active: false, lane: 0, x: 0, z: 0, speed: 0, L: 4, W: 1.8, kind: "car", passed: false, whooshed: false });
    }
  }

  reset() {
    for (const v of this.vehicles) {
      v.active = false;
      v.group.visible = false;
    }
    this.spawnTimer = 0;
  }

  /** Remplit la route devant nous au démarrage. */
  prefill(playerSpeed: number, difficulty: number) {
    for (let z = -70; z > -400; z -= 22) this.trySpawn(z, playerSpeed, difficulty);
  }

  private pickKind(lane: number): Kind {
    const r = Math.random();
    // les camions préfèrent la droite
    if (lane >= 2 && r < 0.32) return "truck";
    if (lane === 1 && r < 0.1) return "truck";
    if (r < 0.48) return "car";
    if (r < 0.72) return "mini";
    return "van";
  }

  /** Vérifie qu'en insérant un véhicule ici, il restera toujours au moins `free` voies ouvertes à sa hauteur jusqu'à ce qu'il nous atteigne. */
  private passable(lane: number, z: number, L: number, playerSpeed: number, free: number) {
    const others = this.vehicles.filter((v) => v.active && v.z < 10);
    const v0 = this.laneSpeeds[lane];
    const T = Math.min(25, (-z) / Math.max(1, playerSpeed - v0) + 1);
    for (let t = 0; t <= T; t += 0.2) {
      const zc = z + (playerSpeed - v0) * t;
      const blocked = new Set<number>([lane]);
      for (const o of others) {
        const zo = o.z + (playerSpeed - o.speed) * t;
        if (Math.abs(zo - zc) < (o.L + L) / 2 + 9) blocked.add(o.lane);
      }
      if (4 - blocked.size < free) return false;
    }
    return true;
  }

  private trySpawn(z: number, playerSpeed: number, difficulty: number) {
    const v = this.vehicles.find((x) => !x.active);
    if (!v) return false;
    const lanes = [0, 1, 2, 3].sort(() => Math.random() - 0.5);
    const free = difficulty > 0.55 ? 1 : 2;
    for (const lane of lanes) {
      // pas collé à un véhicule de la même voie
      const kind = this.pickKind(lane);
      const color = kind === "truck" ? ["#c8414e", "#3d6fa3", "#2f8f83", "#e2a23a", "#e8e2d4"][(Math.random() * 5) | 0] : BODY_COLORS[(Math.random() * BODY_COLORS.length) | 0];
      const parts = getParts(kind, color);
      const clash = this.vehicles.some((o) => o.active && o.lane === lane && Math.abs(o.z - z) < (o.L + parts.L) / 2 + 14);
      if (clash) continue;
      if (!this.passable(lane, z, parts.L, playerSpeed, free)) continue;
      v.active = true;
      v.lane = lane;
      v.kind = kind;
      v.L = parts.L;
      v.W = parts.W;
      v.x = LANES[lane] + (Math.random() - 0.5) * 0.5;
      v.z = z;
      v.speed = this.laneSpeeds[lane] * (kind === "truck" ? 0.97 : 1);
      v.passed = false;
      v.whooshed = false;
      v.body.geometry = parts.body;
      v.lights.geometry = parts.lights;
      v.group.visible = true;
      v.group.position.set(v.x, 0, v.z);
      return true;
    }
    return false;
  }

  /**
   * Avance le trafic. Retourne les événements de dépassement (frôlements compris).
   * playerX : centre de la voiture du joueur. Le joueur occupe z de -2.95 à +1.45.
   */
  update(dt: number, playerSpeed: number, playerX: number, difficulty: number, spawn: boolean) {
    const events: PassEvent[] = [];
    // trafic plus dense avec la difficulté : un véhicule tous les N mètres parcourus (en relatif)
    if (spawn) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        const ok = this.trySpawn(-400 - Math.random() * 30, playerSpeed, difficulty);
        const gap = 0.95 - difficulty * 0.6;
        this.spawnTimer = ok ? gap * (0.6 + Math.random() * 0.8) : 0.15;
      }
    }
    for (const v of this.vehicles) {
      if (!v.active) continue;
      const before = v.z;
      v.z += (playerSpeed - v.speed) * dt;
      v.group.position.z = v.z;
      // le centre du véhicule passe à notre hauteur : c'est un dépassement
      const pz = -0.75;
      if (!v.passed && before < pz && v.z >= pz) {
        v.passed = true;
        const gap = Math.abs(v.x - playerX) - (v.W + 1.82) / 2;
        if (gap < 3.2) events.push({ gap, side: Math.sign(v.x - playerX), kind: v.kind, near: gap < 0.95 && gap > -0.05 });
      }
      if (v.z > 60) {
        v.active = false;
        v.group.visible = false;
      }
    }
    return events;
  }

  /** Collision boîte contre boîte avec la voiture du joueur. */
  hit(playerX: number) {
    const pw = 1.82, pf = -2.95, pb = 1.45;
    for (const v of this.vehicles) {
      if (!v.active) continue;
      if (Math.abs(v.x - playerX) > (v.W + pw) / 2 - 0.08) continue;
      const vf = v.z - v.L / 2, vb = v.z + v.L / 2;
      if (vb > pf && vf < pb) return v;
    }
    return null;
  }

  /** Pour le mode démo : la voie la plus dégagée devant nous. */
  bestLane(playerX: number) {
    let best = 0, bestD = -1;
    for (let l = 0; l < 4; l++) {
      let d = 600;
      for (const v of this.vehicles) if (v.active && v.lane === l && v.z < 4 && -v.z < d) d = -v.z - v.L / 2;
      d -= Math.abs(LANES[l] - playerX) * 4;
      if (d > bestD) { bestD = d; best = l; }
    }
    return LANES[best];
  }
}
