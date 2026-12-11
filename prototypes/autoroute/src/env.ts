// Ambiance : cycle jour / nuit et météo.
// On part d'un coucher de soleil, la nuit tombe, l'aube revient, puis le jour, puis à nouveau le coucher.
import * as THREE from "three";

export const CYCLE_SECONDS = 260;

type Key = {
  t: number;
  top: string;
  horizon: string;
  fog: string;
  sun: string;
  sunElev: number; // hauteur du soleil (sinus)
  sunInt: number;
  hemiSky: string;
  hemiGround: string;
  hemiInt: number;
  night: number; // 0 = jour, 1 = pleine nuit (fenêtres, phares)
  cloud: string;
  ground: string;
  road: string;
};

const KEYS: Key[] = [
  { t: 0.0, top: "#3a2c6e", horizon: "#ff9a62", fog: "#c27a8e", sun: "#ffb27a", sunElev: 0.05, sunInt: 1.1, hemiSky: "#a891d8", hemiGround: "#5a3550", hemiInt: 1.25, night: 0.12, cloud: "#e9a08c", ground: "#4a3a52", road: "#4a4258" },
  { t: 0.16, top: "#2a2160", horizon: "#c45f7e", fog: "#7a4a78", sun: "#ff7d6a", sunElev: -0.02, sunInt: 0.6, hemiSky: "#7d6ab8", hemiGround: "#3a2742", hemiInt: 1.0, night: 0.55, cloud: "#8e5878", ground: "#33283f", road: "#3a3448" },
  { t: 0.3, top: "#0c0d2a", horizon: "#2c2660", fog: "#1e1c44", sun: "#6670c0", sunElev: -0.2, sunInt: 0.25, hemiSky: "#4a4c8c", hemiGround: "#1a1428", hemiInt: 0.75, night: 1, cloud: "#2a2850", ground: "#16142a", road: "#26243a" },
  { t: 0.6, top: "#0c0d2a", horizon: "#2c2660", fog: "#1e1c44", sun: "#6670c0", sunElev: -0.2, sunInt: 0.25, hemiSky: "#4a4c8c", hemiGround: "#1a1428", hemiInt: 0.75, night: 1, cloud: "#2a2850", ground: "#16142a", road: "#26243a" },
  { t: 0.7, top: "#4b4f96", horizon: "#f0a283", fog: "#a8869e", sun: "#ffc08a", sunElev: 0.04, sunInt: 0.9, hemiSky: "#9aa0d8", hemiGround: "#4c3a4c", hemiInt: 1.15, night: 0.35, cloud: "#f2b8a0", ground: "#43394d", road: "#4a4458" },
  { t: 0.8, top: "#3f86d4", horizon: "#c4e4f0", fog: "#a8cadc", sun: "#fff3dc", sunElev: 0.5, sunInt: 1.5, hemiSky: "#cfe6ff", hemiGround: "#6a6a5a", hemiInt: 1.4, night: 0, cloud: "#ffffff", ground: "#6a7a58", road: "#5c5a66" },
  { t: 0.9, top: "#4a7cc8", horizon: "#f0c8a0", fog: "#c8b0b0", sun: "#ffd8a8", sunElev: 0.25, sunInt: 1.3, hemiSky: "#c8c8f0", hemiGround: "#605050", hemiInt: 1.35, night: 0, cloud: "#fbe0d0", ground: "#5c5a52", road: "#55505f" },
  { t: 1.0, top: "#3a2c6e", horizon: "#ff9a62", fog: "#c27a8e", sun: "#ffb27a", sunElev: 0.05, sunInt: 1.1, hemiSky: "#a891d8", hemiGround: "#5a3550", hemiInt: 1.25, night: 0.12, cloud: "#e9a08c", ground: "#4a3a52", road: "#4a4258" },
];

const COLOR_FIELDS = ["top", "horizon", "fog", "sun", "hemiSky", "hemiGround", "cloud", "ground", "road"] as const;
const NUM_FIELDS = ["sunElev", "sunInt", "hemiInt", "night"] as const;

export class Env {
  top = new THREE.Color();
  horizon = new THREE.Color();
  fog = new THREE.Color();
  sun = new THREE.Color();
  hemiSky = new THREE.Color();
  hemiGround = new THREE.Color();
  cloud = new THREE.Color();
  ground = new THREE.Color();
  road = new THREE.Color();
  sunElev = 0;
  sunInt = 1;
  hemiInt = 1;
  night = 0;
  rain = 0;
  sunDir = new THREE.Vector3();
  time = 0;
  rainOverride: number | null = null; // pour les essais

  private keyColors = KEYS.map((k) => Object.fromEntries(COLOR_FIELDS.map((f) => [f, new THREE.Color(k[f])])) as Record<string, THREE.Color>);

  /** t = secondes depuis le début de la partie. */
  update(t: number) {
    this.time = t;
    const p = (t / CYCLE_SECONDS) % 1;
    let i = 0;
    while (i < KEYS.length - 2 && KEYS[i + 1].t <= p) i++;
    const a = KEYS[i], b = KEYS[i + 1];
    let f = (p - a.t) / (b.t - a.t);
    f = f * f * (3 - 2 * f);
    for (const c of COLOR_FIELDS) (this as any)[c].copy(this.keyColors[i][c]).lerp(this.keyColors[i + 1][c], f);
    for (const n of NUM_FIELDS) (this as any)[n] = a[n] + (b[n] - a[n]) * f;
    // Soleil droit devant, un peu à droite, comme sur l'autoroute qui file vers l'ouest.
    const elev = this.sunElev;
    this.sunDir.set(0.28, elev, -1).normalize();
    // Météo : la pluie arrive après ~45 s, repart, revient.
    const r = Math.sin((t / 150) * Math.PI * 2 - 1.3) * 1.7 - 0.55;
    this.rain = this.rainOverride ?? Math.min(1, Math.max(0, r));
  }
}
