// Le trafic. Tout le monde roule dans notre sens, à la même vitesse : la formation est donc rigide,
// et on peut la DESSINER rangée par rangée comme une piste de slalom, avec un passage toujours garanti.
//
// Les règles de la piste :
//   · deux rangées sont toujours séparées d'au moins le temps qu'il faut pour changer d'une voie
//     (ce temps raccourcit quand la vitesse monte) ;
//   · où qu'on soit passé à la rangée précédente, il reste une issue à la suivante (même voie ou voisine) ;
//   · une voie occupée peut l'être par un petit convoi (deux ou trois véhicules qui se suivent) ;
//   · les figures s'enchaînent : épars, chicane, escalier, couloir, mur à une seule porte,
//     et la « pince » : deux véhicules qui se resserrent, entre lesquels on peut se glisser.
//
// Rendu : un InstancedMesh par modèle de véhicule (une dizaine d'appels de dessin pour tout le trafic),
// plus trois InstancedMesh partagés : ombres douces, halos des feux arrière, reflets sur route mouillée.
import * as THREE from "three";
import { Geo, paintMaterial, glowTexture } from "./lowpoly";
import { LANES } from "./world";

const GLASS = "#27304a";
const DARK = "#1b1a22";
const BUMPER = "#2e2c36";
const TAIL = "#ff2a3c";
const HEAD = "#fff1cf";
const AMBER = "#ffae3a";
const PLATE = "#e8e4d0";
const PAINT = "#ffffff"; // teinté par la couleur de l'instance
const METAL = "#c9ccd6";

const PAINTS = ["#e8e2d4", "#c8414e", "#3d6fa3", "#2f8f83", "#e2a23a", "#6b5b95", "#2a2a33", "#9aa5b1", "#d4685a", "#f0d7a8", "#4f7d5a", "#b85c8a"];
const TRUCK_PAINTS = ["#c8414e", "#3d6fa3", "#2f8f83", "#e2a23a", "#e8e2d4", "#6b5b95"];

function wheels(g: Geo, W: number, zs: number[], r = 0.33, w = 0.24) {
  for (const z of zs) for (const s of [-1, 1]) g.wheel(r, w, s * (W / 2 - w / 2 + 0.02), z);
}

function lightsRear(g: Geo, W: number, z: number, y: number, w = 0.36, h = 0.13) {
  for (const s of [-1, 1]) g.box(w, h, 0.05, s * (W / 2 - w / 2 - 0.08), y, z, TAIL, 0, 1);
}

function lightsFront(g: Geo, W: number, z: number, y: number, w = 0.34, h = 0.13) {
  for (const s of [-1, 1]) g.box(w, h, 0.05, s * (W / 2 - w / 2 - 0.1), y, z, HEAD, 0, 1);
}

function bumpers(g: Geo, W: number, L: number, y = 0.4) {
  g.box(W + 0.02, 0.16, 0.14, 0, y, -L / 2 + 0.03, BUMPER);
  g.box(W + 0.02, 0.16, 0.14, 0, y, L / 2 - 0.03, BUMPER);
  g.box(0.42, 0.11, 0.02, 0, y + 0.2, L / 2 + 0.012, PLATE);
}

export type Model = { geo: THREE.BufferGeometry; L: number; W: number; H: number; tailY: number };

export function sedan(taxi = false): Model {
  const g = new Geo(), L = 4.5, W = 1.8, h = W / 2;
  g.hull([-h + 0.06, h - 0.06, -L / 2 + 0.12, L / 2 - 0.08, 0.3], [-h, h, -L / 2, L / 2, 0.84], PAINT, 1);
  g.hull([-h + 0.07, h - 0.07, -0.85, 1.6, 0.84], [-h + 0.24, h - 0.24, -0.15, 1.05, 1.36], GLASS);
  g.box(W - 0.44, 0.05, 1.24, 0, 1.385, 0.45, PAINT, 1);
  bumpers(g, W, L);
  wheels(g, W, [-L / 2 + 0.85, L / 2 - 0.9]);
  lightsRear(g, W, L / 2 + 0.005, 0.68);
  lightsFront(g, W, -L / 2 - 0.005, 0.62);
  if (taxi) g.box(0.5, 0.15, 0.2, 0, 1.49, 0.3, AMBER, 0, 0.8);
  return { geo: g.build(), L, W, H: 1.42, tailY: 0.68 };
}

export function mini(): Model {
  const g = new Geo(), L = 3.7, W = 1.68, h = W / 2;
  g.hull([-h + 0.06, h - 0.06, -L / 2 + 0.1, L / 2 - 0.06, 0.3], [-h, h, -L / 2, L / 2, 0.88], PAINT, 1);
  g.hull([-h + 0.06, h - 0.06, -0.8, 1.78, 0.88], [-h + 0.2, h - 0.2, -0.28, 1.62, 1.46], GLASS);
  g.box(W - 0.36, 0.05, 1.92, 0, 1.485, 0.67, PAINT, 1);
  bumpers(g, W, L);
  wheels(g, W, [-L / 2 + 0.72, L / 2 - 0.7], 0.3);
  lightsRear(g, W, L / 2 + 0.005, 0.72, 0.26, 0.2);
  lightsFront(g, W, -L / 2 - 0.005, 0.66, 0.28, 0.16);
  return { geo: g.build(), L, W, H: 1.5, tailY: 0.72 };
}

export function suv(): Model {
  const g = new Geo(), L = 4.7, W = 1.9, h = W / 2;
  g.hull([-h + 0.06, h - 0.06, -L / 2 + 0.12, L / 2 - 0.08, 0.42], [-h, h, -L / 2, L / 2, 1.02], PAINT, 1);
  g.hull([-h + 0.06, h - 0.06, -0.8, 2.22, 1.02], [-h + 0.2, h - 0.2, -0.3, 2.05, 1.66], GLASS);
  g.box(W - 0.36, 0.06, 2.37, 0, 1.69, 0.87, PAINT, 1);
  for (const s of [-1, 1]) g.box(0.05, 0.05, 1.9, s * (h - 0.3), 1.75, 0.9, DARK);
  bumpers(g, W, L, 0.5);
  wheels(g, W, [-L / 2 + 0.9, L / 2 - 0.9], 0.39, 0.27);
  lightsRear(g, W, L / 2 + 0.005, 0.86, 0.3, 0.22);
  lightsFront(g, W, -L / 2 - 0.005, 0.8);
  return { geo: g.build(), L, W, H: 1.75, tailY: 0.86 };
}

export function sport(): Model {
  const g = new Geo(), L = 4.35, W = 1.88, h = W / 2;
  g.hull([-h + 0.08, h - 0.08, -L / 2 + 0.2, L / 2 - 0.06, 0.22], [-h, h, -L / 2, L / 2, 0.7], PAINT, 1);
  g.hull([-h + 0.1, h - 0.1, -0.55, 1.7, 0.7], [-h + 0.3, h - 0.3, 0.25, 1.1, 1.13], GLASS);
  g.box(W - 0.6, 0.04, 0.86, 0, 1.15, 0.67, PAINT, 1);
  // aileron
  for (const s of [-1, 1]) g.box(0.06, 0.16, 0.1, s * (h - 0.3), 0.78, L / 2 - 0.2, DARK);
  g.box(W - 0.1, 0.04, 0.3, 0, 0.88, L / 2 - 0.2, PAINT, 1);
  bumpers(g, W, L, 0.32);
  wheels(g, W, [-L / 2 + 0.82, L / 2 - 0.82], 0.34, 0.28);
  g.box(W - 0.3, 0.08, 0.05, 0, 0.58, L / 2 + 0.005, TAIL, 0, 1); // bandeau de feux
  lightsFront(g, W, -L / 2 - 0.005, 0.5, 0.4, 0.09);
  return { geo: g.build(), L, W, H: 1.17, tailY: 0.58 };
}

export function van(): Model {
  const g = new Geo(), L = 5.2, W = 2.0, h = W / 2;
  g.hull([-h + 0.05, h - 0.05, -L / 2 + 0.1, L / 2 - 0.05, 0.34], [-h, h, -L / 2, L / 2, 1.12], PAINT, 1);
  g.hull([-h, h, -L / 2 + 0.5, L / 2, 1.12], [-h + 0.06, h - 0.06, -L / 2 + 1.25, L / 2, 2.3], PAINT, 1);
  // pare-brise incliné et vitres de la cabine
  g.hull([-h + 0.12, h - 0.12, -L / 2 + 0.52, -L / 2 + 0.6, 1.2], [-h + 0.16, h - 0.16, -L / 2 + 1.16, -L / 2 + 1.24, 2.12], GLASS);
  for (const s of [-1, 1]) g.box(0.03, 0.56, 0.95, s * h, 1.72, -L / 2 + 1.85, GLASS);
  g.box(0.04, 1.7, 0.02, 0, 1.4, L / 2 + 0.01, BUMPER);
  bumpers(g, W, L, 0.44);
  wheels(g, W, [-L / 2 + 0.95, L / 2 - 0.95], 0.36, 0.26);
  lightsRear(g, W, L / 2 + 0.005, 0.95, 0.2, 0.42);
  lightsFront(g, W, -L / 2 - 0.005, 0.86);
  return { geo: g.build(), L, W, H: 2.3, tailY: 0.95 };
}

export function pickup(): Model {
  const g = new Geo(), L = 5.3, W = 1.95, h = W / 2;
  g.hull([-h + 0.06, h - 0.06, -L / 2 + 0.12, L / 2 - 0.06, 0.44], [-h, h, -L / 2, L / 2, 1.06], PAINT, 1);
  g.hull([-h + 0.06, h - 0.06, -1.05, 0.5, 1.06], [-h + 0.2, h - 0.2, -0.5, 0.42, 1.74], GLASS);
  g.box(W - 0.36, 0.06, 1.0, 0, 1.77, -0.04, PAINT, 1);
  // benne
  for (const s of [-1, 1]) g.box(0.08, 0.34, 2.1, s * (h - 0.04), 1.23, 1.56, PAINT, 1);
  g.box(W, 0.34, 0.08, 0, 1.23, L / 2 - 0.04, PAINT, 1);
  g.box(W - 0.3, 0.3, 1.2, 0, 1.21, 1.4, "#8a6a4a"); // chargement
  bumpers(g, W, L, 0.52);
  wheels(g, W, [-L / 2 + 0.95, L / 2 - 1.0], 0.4, 0.28);
  lightsRear(g, W, L / 2 + 0.005, 0.9, 0.16, 0.32);
  lightsFront(g, W, -L / 2 - 0.005, 0.86);
  return { geo: g.build(), L, W, H: 1.8, tailY: 0.9 };
}

function bus(): Model {
  const g = new Geo(), L = 11.6, W = 2.5, h = W / 2;
  g.box(W, 1.1, L, 0, 0.9, 0, PAINT, 1);
  g.box(W - 0.04, 0.9, L - 0.04, 0, 1.9, 0, GLASS);
  g.box(W, 0.62, L, 0, 2.66, 0, PAINT, 1);
  for (let z = -L / 2 + 0.9; z < L / 2 - 0.3; z += 1.5) for (const s of [-1, 1]) g.box(0.03, 0.9, 0.14, s * h, 1.9, z, PAINT, 1);
  g.box(W - 0.5, 0.5, 0.04, 0, 1.0, L / 2 + 0.01, BUMPER);
  g.box(W + 0.02, 0.2, 0.2, 0, 0.42, -L / 2 + 0.05, BUMPER);
  g.box(W + 0.02, 0.2, 0.2, 0, 0.42, L / 2 - 0.05, BUMPER);
  g.box(0.9, 0.16, 0.04, 0, 2.6, L / 2 + 0.01, AMBER, 0, 0.6); // girouette
  wheels(g, W, [-L / 2 + 2.2, L / 2 - 2.6, L / 2 - 1.5], 0.5, 0.3);
  lightsRear(g, W, L / 2 + 0.005, 0.95, 0.24, 0.5);
  lightsFront(g, W, -L / 2 - 0.005, 0.75, 0.4, 0.16);
  return { geo: g.build(), L, W, H: 3.0, tailY: 0.95 };
}

function cab(g: Geo, W: number, zc: number, cabL: number) {
  const h = (W - 0.1) / 2, zf = zc - cabL / 2, zr = zc + cabL / 2;
  g.hull([-h, h, zf + 0.04, zr, 0.55], [-h, h, zf, zr, 1.7], PAINT, 1);
  g.hull([-h, h, zf, zr, 1.7], [-h + 0.05, h - 0.05, zf + 0.42, zr, 3.0], PAINT, 1);
  g.hull([-h + 0.1, h - 0.1, zf - 0.02, zf + 0.06, 1.8], [-h + 0.14, h - 0.14, zf + 0.34, zf + 0.42, 2.82], GLASS);
  for (const s of [-1, 1]) g.box(0.03, 0.6, 0.8, s * (h + 0.005), 2.3, zf + 1.1, GLASS);
  // déflecteur
  g.hull([-h + 0.1, h - 0.1, zf + 0.6, zr, 3.0], [-h + 0.2, h - 0.2, zr - 0.5, zr, 3.75], PAINT, 1);
  g.box(W, 0.3, 0.2, 0, 0.6, zf + 0.02, BUMPER);
  for (const s of [-1, 1]) g.box(0.36, 0.2, 0.05, s * (h - 0.3), 0.95, zf - 0.005, HEAD, 0, 1);
  // cheminées chromées
  for (const s of [-1, 1]) g.box(0.1, 1.9, 0.1, s * (h + 0.02), 2.4, zr + 0.12, METAL);
}

function truck(): Model {
  const g = new Geo(), W = 2.5, cabL = 2.5, trL = 12.4, L = cabL + 0.45 + trL;
  const zc = -L / 2 + cabL / 2, zt = L / 2 - trL / 2;
  cab(g, W, zc, cabL);
  g.box(W, 2.85, trL, 0, 1.15 + 2.85 / 2, zt, "#ece8ee");
  g.box(W + 0.02, 0.42, trL, 0, 1.36, zt, PAINT, 1);
  g.box(W - 0.5, 0.45, L - 1.2, 0, 0.82, 0.3, DARK);
  g.box(0.04, 2.7, 0.02, 0, 2.6, L / 2 + 0.01, "#9a96a2");
  g.box(W - 0.2, 0.1, 0.1, 0, 0.55, L / 2 - 0.05, BUMPER);
  wheels(g, W, [zc - 0.35, zc + 1.35, zc + 2.4, L / 2 - 1.1, L / 2 - 2.25, L / 2 - 3.4], 0.5, 0.3);
  lightsRear(g, W, L / 2 + 0.02, 1.0, 0.3, 0.18);
  for (const s of [-1, 1]) g.box(0.09, 0.09, 0.06, s * (W / 2 - 0.1), 3.9, L / 2 + 0.01, AMBER, 0, 1);
  return { geo: g.build(), L, W, H: 4.0, tailY: 1.0 };
}

function tanker(): Model {
  const g = new Geo(), W = 2.5, cabL = 2.5, trL = 11.6, L = cabL + 0.45 + trL;
  const zc = -L / 2 + cabL / 2, zt = L / 2 - trL / 2;
  cab(g, W, zc, cabL);
  g.tank(1.2, trL, 0, 2.45, zt, METAL);
  for (const z of [zt - trL / 2 + 0.5, zt, zt + trL / 2 - 0.5]) g.tank(1.24, 0.22, 0, 2.45, z, PAINT, 1);
  g.box(W - 0.5, 0.45, L - 1.2, 0, 0.92, 0.3, DARK);
  g.box(W - 0.1, 0.12, 0.12, 0, 0.6, L / 2 - 0.06, BUMPER);
  wheels(g, W, [zc - 0.35, zc + 1.35, zc + 2.4, L / 2 - 1.1, L / 2 - 2.25, L / 2 - 3.4], 0.5, 0.3);
  lightsRear(g, W, L / 2 + 0.02, 1.0, 0.3, 0.18);
  return { geo: g.build(), L, W, H: 3.7, tailY: 1.0 };
}

type Kind = Model & { id: string; heavy: boolean; cap: number; weight: number; colors: string[]; mesh: THREE.InstancedMesh; free: number[]; slots: Vehicle[] };

export type Vehicle = {
  kind: number;
  slot: number;
  gid: number;
  active: boolean;
  lane: number;
  x: number;
  z: number;
  L: number;
  W: number;
  passed: boolean;
};

export type PassEvent = { gap: number; side: number; heavy: boolean };

type Row = { zRear: number; zFront: number; path: number };
type Plan = { path: number; blocked: Set<number>; t: number; pinch: boolean };

const SPAWN = 520;
const CLEAR = 6.2; // longueur de notre voiture + marge, ajoutée à chaque intervalle
const _col = new THREE.Color();

/** Temps mini (s) entre deux rangées : de quoi changer d'une voie, de plus en plus juste. */
export const tChange = (d: number) => 1.15 - 0.4 * Math.min(1, d);
const inRoad = (l: number) => l >= 0 && l <= 3;
const pick = <T>(a: T[]) => a[(Math.random() * a.length) | 0];

export class Traffic {
  kinds: Kind[] = [];
  vehicles: Vehicle[] = [];
  rows: Row[] = [];
  material = paintMaterial();
  events: PassEvent[] = [];
  private shadows: THREE.InstancedMesh;
  private glows: THREE.InstancedMesh;
  private reflects: THREE.InstancedMesh;
  private glowMat: THREE.MeshBasicMaterial;
  private reflectMat: THREE.MeshBasicMaterial;
  private genZ = -80;
  private path = 2;
  private prevFree = [true, true, true, true];
  private seg = "scatter";
  private segLeft = 0;
  private segDir = 1;
  private segA = 0;
  private segB = 1;

  constructor(scene: THREE.Scene) {
    const defs: [string, Model, boolean, number, number, string[]][] = [
      ["berline", sedan(), false, 16, 1.0, PAINTS],
      ["citadine", mini(), false, 14, 0.9, PAINTS],
      ["suv", suv(), false, 12, 0.7, PAINTS],
      ["sport", sport(), false, 8, 0.3, ["#c8414e", "#e2a23a", "#2a2a33", "#e8e2d4", "#3d6fa3"]],
      ["fourgon", van(), false, 10, 0.55, ["#e8e2d4", "#e8e2d4", "#3d6fa3", "#e2a23a", "#9aa5b1"]],
      ["pick-up", pickup(), false, 8, 0.4, PAINTS],
      ["taxi", sedan(true), false, 6, 0.22, ["#f2c230"]],
      ["bus", bus(), true, 5, 0.5, ["#e8e2d4", "#2f8f83", "#c8414e", "#e2a23a"]],
      ["camion", truck(), true, 9, 1.0, TRUCK_PAINTS],
      ["citerne", tanker(), true, 5, 0.45, TRUCK_PAINTS],
    ];
    let gid = 0;
    for (const [id, m, heavy, cap, weight, colors] of defs) {
      const mesh = new THREE.InstancedMesh(m.geo, this.material, cap);
      mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      const k: Kind = { ...m, id, heavy, cap, weight, colors, mesh, free: [], slots: [] };
      const ki = this.kinds.length;
      for (let i = 0; i < cap; i++) {
        mesh.setColorAt(i, _col.set("#fff"));
        k.free.push(i);
        const v: Vehicle = { kind: ki, slot: i, gid: gid++, active: false, lane: 0, x: 0, z: 0, L: m.L, W: m.W, passed: false };
        k.slots.push(v);
        this.vehicles.push(v);
      }
      mesh.instanceMatrix.array.fill(0);
      this.kinds.push(k);
      scene.add(mesh);
    }
    const total = gid;
    const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.shadows = new THREE.InstancedMesh(flat, new THREE.MeshBasicMaterial({ map: glowTexture(64, 0.25), color: "#05040a", transparent: true, opacity: 0.6, depthWrite: false }), total);
    this.glowMat = new THREE.MeshBasicMaterial({ map: glowTexture(64), color: "#ff2030", transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    this.glows = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), this.glowMat, total);
    const streak = document.createElement("canvas");
    streak.width = 8;
    streak.height = 64;
    const sx = streak.getContext("2d")!;
    const sg = sx.createLinearGradient(0, 0, 0, 64);
    sg.addColorStop(0, "rgba(255,255,255,0.9)");
    sg.addColorStop(1, "rgba(255,255,255,0)");
    sx.fillStyle = sg;
    sx.fillRect(0, 0, 8, 64);
    const st = new THREE.CanvasTexture(streak);
    st.colorSpace = THREE.SRGBColorSpace;
    this.reflectMat = new THREE.MeshBasicMaterial({ map: st, color: "#ff2030", transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    this.reflects = new THREE.InstancedMesh(flat, this.reflectMat, total);
    for (const m of [this.shadows, this.glows, this.reflects]) {
      m.frustumCulled = false;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.instanceMatrix.array.fill(0);
      scene.add(m);
    }
    this.shadows.renderOrder = 1;
    this.reflects.renderOrder = 2;
    this.glows.renderOrder = 3;
  }

  /** Couleurs et intensités selon l'heure et la météo. */
  setLook(night: number, rain: number) {
    this.material.glowUniform.value = 0.75 + night * 1.6;
    this.glowMat.opacity = night * 0.5 + rain * 0.12;
    this.glows.visible = this.glowMat.opacity > 0.02;
    this.reflectMat.opacity = Math.min(0.5, rain * 0.42 + night * 0.07);
    this.reflects.visible = this.reflectMat.opacity > 0.02;
  }

  reset(lane = 2, firstGap = 75) {
    for (const v of this.vehicles) if (v.active) this.release(v);
    this.rows.length = 0;
    this.events.length = 0;
    this.genZ = -firstGap;
    this.path = lane;
    this.prevFree = [true, true, true, true];
    this.segLeft = 0;
    this.seg = "scatter";
  }

  private release(v: Vehicle) {
    v.active = false;
    const k = this.kinds[v.kind];
    k.free.push(v.slot);
    k.mesh.instanceMatrix.array.fill(0, v.slot * 16, v.slot * 16 + 16);
    k.mesh.instanceMatrix.needsUpdate = true;
    for (const m of [this.shadows, this.glows, this.reflects]) {
      m.instanceMatrix.array.fill(0, v.gid * 16, v.gid * 16 + 16);
      m.instanceMatrix.needsUpdate = true;
    }
  }

  /** Faux sur l'écran titre : la caméra y vole au-dessus des voies, un camion passant dessous boucherait l'image. */
  heavies = true;

  private pickKind(lane: number, allowHeavy: boolean): number {
    const heavyP = allowHeavy && this.heavies ? [0.05, 0.12, 0.3, 0.38][lane] : 0;
    const heavy = Math.random() < heavyP;
    let total = 0;
    for (const k of this.kinds) if (k.heavy === heavy && k.free.length) total += k.weight;
    if (total === 0) {
      for (let i = 0; i < this.kinds.length; i++) if (this.kinds[i].free.length) return i;
      return -1;
    }
    let r = Math.random() * total;
    for (let i = 0; i < this.kinds.length; i++) {
      const k = this.kinds[i];
      if (k.heavy !== heavy || !k.free.length) continue;
      r -= k.weight;
      if (r <= 0) return i;
    }
    return -1;
  }

  private spawn(ki: number, lane: number, zc: number, dx: number | null = null) {
    const k = this.kinds[ki];
    const slot = k.free.pop()!;
    const v = k.slots[slot];
    v.active = true;
    v.lane = lane;
    v.x = LANES[lane] + (dx ?? (Math.random() - 0.5) * (k.heavy ? 0.24 : 0.56));
    v.z = zc;
    v.passed = false;
    k.mesh.setColorAt(slot, _col.set(k.colors[(Math.random() * k.colors.length) | 0]));
    k.mesh.instanceColor!.needsUpdate = true;
    // matrices : identité + translation (mise à jour à chaque frame), échelles fixées ici
    const a = k.mesh.instanceMatrix.array, o = slot * 16;
    a.fill(0, o, o + 16);
    a[o] = a[o + 5] = a[o + 10] = a[o + 15] = 1;
    a[o + 12] = v.x;
    a[o + 14] = zc;
    const g = v.gid * 16;
    const s = this.shadows.instanceMatrix.array;
    s.fill(0, g, g + 16);
    s[g] = k.W + 1.0;
    s[g + 5] = 1;
    s[g + 10] = k.L + 1.3;
    s[g + 15] = 1;
    s[g + 12] = v.x;
    s[g + 13] = 0.03;
    const gl = this.glows.instanceMatrix.array;
    gl.fill(0, g, g + 16);
    gl[g] = k.W * 1.9;
    gl[g + 5] = 1.5;
    gl[g + 10] = 1;
    gl[g + 15] = 1;
    gl[g + 12] = v.x;
    gl[g + 13] = k.tailY;
    const rf = this.reflects.instanceMatrix.array;
    rf.fill(0, g, g + 16);
    rf[g] = k.W * 0.95;
    rf[g + 5] = 1;
    rf[g + 10] = 9;
    rf[g + 15] = 1;
    rf[g + 12] = v.x;
    rf[g + 13] = 0.035;
    return v;
  }

  // ---------- la piste de slalom ----------

  private pickSegment(d: number) {
    const p = this.path;
    const mid = p === 1 || p === 2;
    const w: [string, number][] = [
      ["scatter", 1.0 - 0.5 * d],
      ["zigzag", 0.45 + 0.45 * d],
      ["stairs", 0.25 + 0.3 * d],
      ["corridor", 0.3 + 0.25 * d],
      ["gate", mid && this.seg !== "gate" ? 0.14 + 0.3 * d : 0],
      ["wall", this.seg === "wall" ? 0 : 0.05 + 0.35 * d],
      ["breather", this.seg === "breather" ? 0 : 0.1],
    ];
    let total = 0;
    for (const [, x] of w) total += x;
    let r = Math.random() * total;
    let name = "scatter";
    for (const [n, x] of w) {
      r -= x;
      if (r <= 0) { name = n; break; }
    }
    this.seg = name;
    this.segDir = p === 0 ? 1 : p === 3 ? -1 : Math.random() < 0.5 ? 1 : -1;
    this.segA = p;
    this.segB = p + this.segDir;
    this.segLeft = name === "zigzag" ? 3 + ((Math.random() * 5) | 0)
      : name === "stairs" ? 2 + ((Math.random() * 2) | 0)
      : name === "corridor" ? 2 + ((Math.random() * 3) | 0)
      : name === "scatter" ? 3 + ((Math.random() * 4) | 0)
      : name === "wall" ? 1 + (Math.random() < 0.3 * d ? 1 : 0)
      : 1;
  }

  /** Décide la prochaine rangée : voie du passage garanti, voies occupées, temps d'approche. */
  private planRow(d: number): Plan {
    if (this.segLeft <= 0) this.pickSegment(d);
    this.segLeft--;
    const p0 = this.path;
    let p = p0, t = 0, pinch = false;
    const blocked = new Set<number>();
    const more = (n: number) => {
      for (let i = 0; i < n; i++) {
        const o = [0, 1, 2, 3].filter((l) => l !== p && !blocked.has(l));
        if (!o.length) return;
        blocked.add(pick(o));
      }
    };
    switch (this.seg) {
      case "zigzag": // chicane : le passage alterne entre deux voies voisines
        p = p0 === this.segA ? this.segB : this.segA;
        blocked.add(p0);
        if (Math.random() < 0.3 + 0.5 * d) more(1);
        break;
      case "stairs": { // escalier : on traverse la route voie après voie
        if (!inRoad(p0 + this.segDir)) this.segDir = -this.segDir;
        p = p0 + this.segDir;
        blocked.add(p0);
        const back = p0 - this.segDir;
        if (inRoad(back) && Math.random() < 0.6) blocked.add(back);
        break;
      }
      case "corridor": // couloir : des véhicules des deux côtés
        for (const l of [p0 - 1, p0 + 1]) if (inRoad(l)) blocked.add(l);
        if (Math.random() < 0.2 + 0.3 * d) more(1);
        break;
      case "gate": // la pince : les deux voisins se resserrent, on peut se glisser entre eux
        if (inRoad(p0 - 1) && inRoad(p0 + 1)) {
          blocked.add(p0 - 1);
          blocked.add(p0 + 1);
          pinch = true;
        } else more(2);
        break;
      case "wall": // mur : une seule porte
        if (Math.random() < 0.6) {
          const np = p0 + (Math.random() < 0.5 ? -1 : 1);
          if (inRoad(np)) p = np;
        }
        for (const l of [0, 1, 2, 3]) if (l !== p) blocked.add(l);
        t = tChange(d) * 1.4;
        break;
      case "breather":
        more(1);
        t = 1.4 + Math.random() * 0.5;
        break;
      default: { // épars
        if (Math.random() < 0.45) {
          const np = p0 + (Math.random() < 0.5 ? -1 : 1);
          if (inRoad(np)) {
            p = np;
            if (Math.random() < 0.7) blocked.add(p0);
          }
        }
        const r = Math.random();
        const n = r < 0.25 - 0.2 * d ? 1 : r < 0.85 - 0.35 * d ? 2 : 3;
        more(n - blocked.size);
      }
    }
    if (t === 0) t = tChange(d) * (1 + Math.random() * 0.35);
    return { path: p, blocked, t, pinch };
  }

  private addRow(d: number, vRelDesign: number) {
    const plan = this.planRow(d);
    // Équité : toute voie libre à la rangée précédente garde une issue (elle-même ou une voisine).
    for (let f = 0; f < 4; f++) {
      if (!this.prevFree[f]) continue;
      let ok = false;
      for (let g = 0; g < 4; g++) if (!plan.blocked.has(g) && Math.abs(g - f) <= 1) ok = true;
      if (!ok) plan.blocked.delete(f);
    }
    const prevFront = this.genZ;
    const zRear = prevFront - (vRelDesign * plan.t + CLEAR);
    let zFront = zRear;
    let heavies = 0;
    const free = [true, true, true, true];
    for (const lane of plan.blocked) {
      // Une voie déjà occupée à la rangée précédente peut l'être aussi entre les deux : personne n'a à y passer.
      if (!this.prevFree[lane] && !plan.pinch && Math.random() < 0.55) {
        const ki = this.pickKind(lane, false);
        const room = prevFront - zRear - 12;
        if (ki >= 0 && room > this.kinds[ki].L) this.spawn(ki, lane, prevFront - 6 - this.kinds[ki].L / 2 - Math.random() * (room - this.kinds[ki].L));
      }
      // un véhicule, parfois suivi d'un ou deux autres (convoi)
      const n = plan.pinch ? 1 : Math.random() < 0.3 + 0.2 * d ? (Math.random() < 0.3 ? 3 : 2) : 1;
      let z = zRear - (plan.pinch ? 0 : Math.random() * 5);
      for (let i = 0; i < n; i++) {
        const ki = this.pickKind(lane, !plan.pinch && heavies < 2);
        if (ki < 0) break;
        const k = this.kinds[ki];
        if (k.heavy) heavies++;
        const dx = plan.pinch ? (lane < plan.path ? 1 : -1) * (3.6 - 0.56 - (k.W + 1.82) / 2) : null;
        this.spawn(ki, lane, z - k.L / 2, dx);
        z -= k.L;
        zFront = Math.min(zFront, z);
        z -= 5 + Math.random() * 7;
        free[lane] = false;
      }
    }
    this.genZ = zFront;
    this.rows.push({ zRear, zFront, path: plan.path });
    this.prevFree = free;
    this.path = plan.path;
  }

  /** Remplit la route jusqu'à l'horizon. */
  fill(d: number, vRelDesign: number) {
    let guard = 0;
    while (this.genZ > -SPAWN && guard++ < 200) this.addRow(d, vRelDesign);
  }

  /**
   * Avance le trafic de vRel·dt et remplit `events` avec les dépassements.
   * playerX = centre de notre voiture, pw = sa largeur. Notre centre est à z = -0.75.
   */
  update(dt: number, vRel: number, playerX: number, pw: number, d: number, vRelDesign: number, spawn: boolean) {
    const dz = vRel * dt;
    this.events.length = 0;
    this.genZ += dz;
    for (const r of this.rows) { r.zRear += dz; r.zFront += dz; }
    while (this.rows.length && this.rows[0].zFront > 40) this.rows.shift();
    if (spawn) this.fill(d, vRelDesign);
    let any = false;
    const sh = this.shadows.instanceMatrix.array, gl = this.glows.instanceMatrix.array, rf = this.reflects.instanceMatrix.array;
    for (const v of this.vehicles) {
      if (!v.active) continue;
      any = true;
      const before = v.z;
      v.z += dz;
      if (v.z > 110) { this.release(v); continue; }
      const k = this.kinds[v.kind];
      k.mesh.instanceMatrix.array[v.slot * 16 + 14] = v.z;
      k.mesh.instanceMatrix.needsUpdate = true;
      const g = v.gid * 16;
      sh[g + 14] = v.z;
      gl[g + 14] = v.z + v.L / 2 + 0.08;
      rf[g + 14] = v.z + v.L / 2 + 4.6;
      if (!v.passed && before < -0.75 && v.z >= -0.75) {
        v.passed = true;
        const gap = Math.abs(v.x - playerX) - (v.W + pw) / 2;
        if (gap < 3.4) this.events.push({ gap, side: Math.sign(v.x - playerX) || 1, heavy: k.heavy });
      }
    }
    if (any) {
      this.shadows.instanceMatrix.needsUpdate = true;
      this.glows.instanceMatrix.needsUpdate = true;
      this.reflects.instanceMatrix.needsUpdate = true;
    }
    return this.events;
  }

  /** Collision boîte contre boîte. Notre voiture occupe z de `front` à `back`. */
  hit(playerX: number, pw: number, front = -2.95, back = 1.45) {
    for (const v of this.vehicles) {
      if (!v.active) continue;
      if (Math.abs(v.x - playerX) > (v.W + pw) / 2 - 0.07) continue;
      if (v.z + v.L / 2 > front && v.z - v.L / 2 < back) return v;
    }
    return null;
  }

  /** Pour la démo de l'écran titre : la voie du passage garanti de la prochaine rangée. */
  pathAhead(fallbackX: number) {
    for (const r of this.rows) if (r.zFront < 3) return LANES[r.path];
    return fallbackX;
  }
}
