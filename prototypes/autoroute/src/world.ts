// Le décor : ciel, autoroute infinie, glissières, lampadaires, portiques, quatre paysages
// (ville, bord de mer, désert, montagne) et les tunnels qui font passer de l'un à l'autre.
// Le joueur reste à z = 0 : c'est le monde qui défile vers +z (pas de souci de précision sur les longues parties).
import * as THREE from "three";
import { Env } from "./env";
import { Geo, glowTexture, paintMaterial, type V3 } from "./lowpoly";

export const LANE_W = 3.6;
export const LANES = [-1.5, -0.5, 0.5, 1.5].map((k) => k * LANE_W);
export const ROAD_HALF = 2 * LANE_W; // 7.2 : bord des voies
export const BARRIER_X = 8.6;
export const FAR = 900;

export const LAYER_COCKPIT = 1;
export const LAYER_EXTERIOR = 2;

export type SceneryId = "ville" | "mer" | "desert" | "montagne";
export const SCENERIES: { id: SceneryId; name: string }[] = [
  { id: "ville", name: "Ville" },
  { id: "mer", name: "Bord de mer" },
  { id: "desert", name: "Désert" },
  { id: "montagne", name: "Montagne" },
];

const SPAN = FAR + 60; // longueur de la bande de décor qui défile
const Z_MAX = 60;
const TUN_L = 380;
const TUN_W = 9.3;
const TUN_H = 6.6;
const TUN_LIGHT = 12;
const DAY_GROUND = new THREE.Color("#6a7a58");

const rand = (a: number, b: number) => a + Math.random() * (b - a);

function lambert(color: string | THREE.Color, extra: THREE.MeshLambertMaterialParameters = {}) {
  return new THREE.MeshLambertMaterial({ color, flatShading: true, ...extra });
}

// ---------- shaders maison ----------

const SKY_VS = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww;
}`;

const SKY_FS = /* glsl */ `
uniform vec3 top; uniform vec3 horizon; uniform vec3 sunColor; uniform vec3 sunDir; uniform vec3 moonDir; uniform float night; uniform float rain;
varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir);
  float h = clamp(d.y, -0.2, 1.0);
  vec3 col = mix(horizon, top, pow(smoothstep(-0.02, 0.55, h), 0.7));
  float s = dot(d, normalize(sunDir));
  // disque du soleil, bien net, et un halo doux
  float disc = smoothstep(0.9985, 0.9992, s);
  float glow = pow(max(s, 0.0), 24.0) * 0.55 + pow(max(s, 0.0), 4.0) * 0.18;
  float vis = smoothstep(-0.12, 0.02, sunDir.y);
  col += sunColor * glow * vis * (1.0 - rain * 0.7);
  col = mix(col, sunColor * 1.15 + vec3(0.08), disc * vis * (1.0 - rain * 0.8));
  // la lune, la nuit
  float m = dot(d, normalize(moonDir));
  float mvis = smoothstep(0.4, 0.85, night) * (1.0 - rain * 0.85);
  col += vec3(0.45, 0.5, 0.75) * pow(max(m, 0.0), 90.0) * 0.3 * mvis;
  col = mix(col, vec3(0.93, 0.94, 1.0), smoothstep(0.99935, 0.9996, m) * mvis);
  // la pluie grise le ciel
  col = mix(col, vec3(dot(col, vec3(0.33))) * 0.8, rain * 0.45);
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;

const BUILD_VS = /* glsl */ `
varying vec3 vLocal; varying vec3 vNormal2; varying float vDepth; varying vec3 vTint; varying float vSeed;
void main() {
  vec3 sc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
  vLocal = position * sc;
  vNormal2 = normal;
  #ifdef USE_INSTANCING_COLOR
  vTint = instanceColor;
  #else
  vTint = vec3(0.5);
  #endif
  vSeed = fract(sin(dot(vec2(sc.x, sc.z), vec2(12.9898, 78.233))) * 43758.5453);
  vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  vDepth = -mv.z;
  gl_Position = projectionMatrix * mv;
}`;

const BUILD_FS = /* glsl */ `
uniform vec3 sunColor; uniform vec3 sunDir; uniform vec3 hemiSky; uniform vec3 hemiGround; uniform float hemiInt; uniform float sunInt;
uniform vec3 fogColor; uniform float fogNear; uniform float fogFar; uniform float night; uniform float fogMul;
varying vec3 vLocal; varying vec3 vNormal2; varying float vDepth; varying vec3 vTint; varying float vSeed;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() {
  vec3 n = normalize(vNormal2);
  vec3 amb = mix(hemiGround, hemiSky, n.y * 0.5 + 0.5) * hemiInt * 0.55;
  vec3 lit = amb + sunColor * sunInt * max(dot(n, normalize(sunDir)), 0.0) * 0.7;
  vec3 col = vTint * lit;
  if (abs(n.y) < 0.5) {
    vec2 uv = abs(n.x) > 0.5 ? vec2(vLocal.z, vLocal.y) : vec2(vLocal.x, vLocal.y);
    vec2 cell = uv / vec2(2.4, 3.1);
    vec2 f = fract(cell);
    float above = step(3.0, uv.y);
    float win = step(0.22, f.x) * step(f.x, 0.78) * step(0.28, f.y) * step(f.y, 0.78) * above;
    float frac = 0.42 + vSeed * 0.25;
    float on = step(hash(floor(cell) + vSeed * 91.0), frac);
    vec3 dayWin = vTint * 0.55 + vec3(0.05, 0.08, 0.14);
    vec3 nightWin = mix(vec3(1.0, 0.82, 0.5), vec3(0.85, 0.9, 1.0), step(0.7, hash(floor(cell) * 1.7 + vSeed)));
    vec3 detail = mix(col, dayWin, win * (1.0 - night) * 0.8);
    detail = mix(detail, nightWin * 1.25, win * on * night);
    // au loin, les fenêtres se fondent en une teinte moyenne : plus de scintillement
    vec3 flatc = mix(col, dayWin, 0.28 * (1.0 - night) * 0.8 * above);
    flatc = mix(flatc, vec3(0.98, 0.85, 0.62) * 1.25, 0.28 * frac * night * above);
    col = mix(detail, flatc, smoothstep(150.0, 420.0, vDepth / fogMul) * 0.9);
  }
  float fogF = smoothstep(fogNear * fogMul, fogFar * fogMul, vDepth);
  col = mix(col, fogColor, fogF);
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;

const SEA_VS = /* glsl */ `
varying vec3 vWorld; varying float vDepth;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  vec4 mv = viewMatrix * w;
  vDepth = -mv.z;
  gl_Position = projectionMatrix * mv;
}`;

const SEA_FS = /* glsl */ `
uniform vec3 deep; uniform vec3 skyCol; uniform vec3 tint; uniform vec3 sunColor; uniform float sunVis; uniform float time; uniform float scroll;
uniform vec3 fogColor; uniform float fogNear; uniform float fogFar;
varying vec3 vWorld; varying float vDepth;
void main() {
  vec2 p = vec2(vWorld.x, vWorld.z - scroll);
  float w1 = sin(p.x * 0.11 + time * 0.7) + sin(p.y * 0.23 - time * 1.1);
  float w2 = sin((p.x + p.y) * 0.37 + time * 1.7);
  float glint = smoothstep(1.3, 1.9, w1 + w2 * 0.5);
  float swell = smoothstep(0.5, 0.95, sin(p.y * 0.07 + sin(p.x * 0.045) * 2.0 - time * 0.5));
  vec3 col = mix(deep * tint, skyCol, 0.22 + swell * 0.1);
  col += (sunColor * 0.4 + skyCol * 0.25) * glint * (0.25 + sunVis * 0.6);
  col = mix(col, fogColor, smoothstep(fogNear, fogFar * 1.6, vDepth));
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;

// ---------- utilitaires ----------

/** Une boîte posée au sol (y de 0 à 1) : pratique pour les InstancedMesh qu'on étire. */
function unitBox() {
  const g = new THREE.BoxGeometry(1, 1, 1);
  g.translate(0, 0.5, 0);
  return g;
}

function flatQuad() {
  return new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
}

/** Faisceau des phares : fort au ras du capot, il s'estompe au loin et sur les côtés. */
function beamTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const x = c.getContext("2d")!;
  const img = x.createImageData(64, 64);
  for (let j = 0; j < 64; j++)
    for (let i = 0; i < 64; i++) {
      const u = (i + 0.5) / 64 - 0.5, v = 1 - (j + 0.5) / 64; // v = 0 près, 1 loin
      const side = Math.max(0, 1 - Math.pow(Math.abs(u) * 2, 2.2));
      const two = 0.75 + 0.25 * Math.cos(u * Math.PI * 4); // deux phares
      const a = Math.pow(1 - v, 1.6) * Math.min(1, v * 12) * side * two;
      const o = (j * 64 + i) * 4;
      img.data[o] = img.data[o + 1] = img.data[o + 2] = 255;
      img.data[o + 3] = Math.round(a * 255);
    }
  x.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Texture de panneau d'autoroute. */
function signTexture(l1: string, l2: string) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 192;
  const x = c.getContext("2d")!;
  x.fillStyle = "#1f6f4a";
  x.fillRect(0, 0, 512, 192);
  x.strokeStyle = "#f4f1e6";
  x.lineWidth = 8;
  x.strokeRect(10, 10, 492, 172);
  x.fillStyle = "#f4f1e6";
  x.textAlign = "center";
  if (l2) {
    x.font = "bold 64px system-ui, sans-serif";
    x.fillText(l1, 256, 92);
    x.font = "bold 46px system-ui, sans-serif";
    x.fillText(l2, 256, 156);
  } else {
    x.font = "bold 70px system-ui, sans-serif";
    x.fillText(l1, 256, 120);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// ---------- les objets du décor (géométries low-poly, une par type) ----------

function palmGeo() {
  const g = new Geo();
  const lean = [0, 0.15, 0.4, 0.75, 1.15, 1.6];
  for (let i = 0; i < 5; i++) {
    const r0 = 0.27 - i * 0.03, r1 = 0.27 - (i + 1) * 0.03;
    g.hull([lean[i] - r0, lean[i] + r0, -r0, r0, i * 1.7], [lean[i + 1] - r1, lean[i + 1] + r1, -r1, r1, (i + 1) * 1.7], i % 2 ? "#8a6a4a" : "#7a5c40");
  }
  const tx = 1.6, ty = 8.5;
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2 + 0.3;
    const dx = Math.cos(a), dz = Math.sin(a), px = -dz, pz = dx, w = 0.6;
    const m: V3 = [tx + dx * 2.0, ty + 0.55, dz * 2.0];
    const e: V3 = [tx + dx * 3.9, ty - 1.1, dz * 3.9];
    g.quad2([tx - px * 0.2, ty, -pz * 0.2], [tx + px * 0.2, ty, pz * 0.2], [m[0] + px * w, m[1], m[2] + pz * w], [m[0] - px * w, m[1], m[2] - pz * w], k % 2 ? "#3f8f4a" : "#377f42");
    g.tri2([m[0] - px * w, m[1], m[2] - pz * w], [m[0] + px * w, m[1], m[2] + pz * w], e, "#2f7a3f");
  }
  return g.build();
}

function cactusGeo() {
  const g = new Geo(), c1 = "#4f8a55", c2 = "#437a4b";
  const col = (r: number, h: number, x: number, y: number, color: string) => {
    g.rings([{ r, y, color }, { r: r * 0.9, y: y + h, color }, { r: r * 0.45, y: y + h + r * 0.7, color }], 6, x, 0);
  };
  col(0.4, 5.0, 0, 0, c1);
  const arm = (side: number, y: number, h: number) => {
    g.box(0.9, 0.42, 0.42, side * 0.75, y, 0, c2);
    col(0.25, h, side * 1.2, y - 0.2, c2);
  };
  arm(-1, 2.2, 1.9);
  arm(1, 3.0, 1.4);
  return g.build();
}

function rockGeo(color: string) {
  const g = new Geo();
  const ico = new THREE.IcosahedronGeometry(1, 0);
  const p = ico.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const h = Math.sin(x * 12.9 + y * 78.2 + z * 37.7) * 43758.5;
    const k = 0.75 + (h - Math.floor(h)) * 0.5;
    p.setXYZ(i, x * k * 1.3, Math.max(-0.2, y * k * 0.8) + 0.2, z * k);
  }
  g.add(ico, color);
  return g.build();
}

function mesaGeo() {
  const g = new Geo();
  g.rings(
    [
      { r: 1.25, y: 0, color: "#8f4d36" },
      { r: 0.95, y: 0.32, color: "#a85a3a" },
      { r: 0.88, y: 0.7, color: "#c06c44" },
      { r: 0.82, y: 1, color: "#cf7e52" },
    ],
    9, 0, 0, 0.16, 3,
  );
  return g.build();
}

function pineGeo(snow: boolean) {
  const g = new Geo();
  g.box(0.32, 1.6, 0.32, 0, 0.8, 0, "#5a4030");
  const tiers: [number, number, number, string][] = [[2.1, 3.2, 1.2, "#2f5f44"], [1.6, 2.8, 3.0, "#356b4c"], [1.05, 2.5, 4.8, snow ? "#e6edf2" : "#3c7654"]];
  for (const [r, h, y, c] of tiers) g.rings([{ r, y, color: c }, { r: 0.02, y: y + h, color: c }], 6, 0, 0, 0, 1, false);
  return g.build();
}

function mountainGeo() {
  const g = new Geo();
  g.rings(
    [
      { r: 1, y: 0, color: "#4d5568" },
      { r: 0.62, y: 0.42, color: "#69718a" },
      { r: 0.3, y: 0.72, color: "#e9eef6" },
      { r: 0.02, y: 1, color: "#ffffff" },
    ],
    7, 0, 0, 0.2, 5, false,
  );
  return g.build();
}

function hillGeo(color: string, color2: string) {
  const g = new Geo();
  g.rings([{ r: 1, y: 0, color }, { r: 0.6, y: 0.6, color: color2 }, { r: 0.05, y: 1, color: color2 }], 7, 0, 0, 0.18, 9, false);
  return g.build();
}

function chaletGeo() {
  const g = new Geo();
  g.box(6, 3, 7, 0, 1.5, 0, "#8a5a3a");
  g.box(6.04, 0.9, 7.04, 0, 0.45, 0, "#b9b2a6");
  const e = 3.7, r = 5.4, zf = -3.9, zr = 3.9;
  g.quad([-e, 2.8, zr], [0, r, zr], [0, r, zf], [-e, 2.8, zf], "#e9eef6");
  g.quad([e, 2.8, zf], [0, r, zf], [0, r, zr], [e, 2.8, zr], "#e9eef6");
  g.tri([-3, 3, zr - 0.4], [3, 3, zr - 0.4], [0, r - 0.3, zr - 0.4], "#7a4e32");
  g.tri([3, 3, zf + 0.4], [-3, 3, zf + 0.4], [0, r - 0.3, zf + 0.4], "#7a4e32");
  for (const z of [-1.8, 1.8]) for (const s of [-1, 1]) g.box(0.06, 0.9, 1.0, s * 3.02, 1.8, z, "#ffd98a", 0, 0.9);
  return g.build();
}

function houseGeo() {
  const g = new Geo();
  g.box(7, 3.4, 8, 0, 1.7, 0, "#f2ecdf");
  g.hull([-3.9, 3.9, -4.4, 4.4, 3.4], [-1.2, 1.2, -1.6, 1.6, 5.1], "#c8623a");
  for (const z of [-2.2, 0, 2.2]) for (const s of [-1, 1]) g.box(0.06, 1.2, 0.9, s * 3.52, 1.9, z, z === 0 ? "#3d6fa3" : "#ffe6b0", 0, z === 0 ? 0 : 0.9);
  return g.build();
}

function hotelGeo() {
  const g = new Geo();
  g.box(12, 24, 12, 0, 12, 0, "#f4efe6");
  for (let y = 3; y < 24; y += 3) g.box(12.5, 0.35, 12.5, 0, y, 0, "#4f9ac2");
  g.box(6, 2, 6, 0, 25, 0, "#e8e2d4");
  return g.build();
}

function boatGeo() {
  const g = new Geo();
  g.hull([-0.7, 0.7, -2.8, 2.6, 0], [-1.2, 1.2, -3.8, 3.2, 0.9], "#f2ecdf");
  g.box(0.12, 7, 0.12, 0, 4.4, -0.3, "#8a6a4a");
  g.tri2([0, 1.3, -0.2], [0, 7.6, -0.2], [0, 1.3, 2.9], "#ffffff");
  g.tri2([0, 1.3, -0.5], [0, 6.4, -0.5], [0, 1.3, -3.4], "#e8584a");
  return g.build();
}

function poleGeo() {
  const g = new Geo();
  g.box(0.22, 8, 0.22, 0, 4, 0, "#5a4636");
  g.box(2.4, 0.16, 0.16, 0, 7.4, 0, "#5a4636");
  for (const x of [-1, 0, 1]) g.box(0.035, 0.035, 40, x, 7.55, -20, "#2a2622");
  return g.build();
}

function lampGeo() {
  const g = new Geo();
  g.box(0.22, 8.6, 0.22, 0, 5.2, 0, "#5d5866");
  g.box(4.6, 0.18, 0.18, 2.2, 9.4, 0, "#5d5866");
  g.box(1.1, 0.16, 0.45, 4.3, 9.3, 0, "#ffe2a8", 0, 1);
  return g.build();
}

// ---------- une bande d'objets qui défile et se recycle ----------

/** [x, y, échelle x, échelle y, échelle z, rotation autour de y] */
type Placement = [number, number, number, number, number, number];
type StripDef = {
  geo: THREE.BufferGeometry;
  count: number;
  place: (i: number) => Placement;
  spacing?: number; // placement régulier (lampadaires, poteaux) ; sinon réparti au hasard
  z0?: number;
  inTunnel?: boolean; // reste visible dans le tunnel (marques au sol)
  colors?: THREE.Color[];
};

class Strip {
  mesh: THREE.InstancedMesh;
  z: Float32Array;
  private p: Placement[] = [];
  private span: number;

  constructor(private def: StripDef, mat: THREE.Material) {
    this.mesh = new THREE.InstancedMesh(def.geo, mat, def.count);
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.z = new Float32Array(def.count);
    this.span = def.spacing ? def.count * def.spacing : SPAN;
    for (let i = 0; i < def.count; i++) this.p.push([0, 0, 1, 1, 1, 0]);
    this.scatter();
  }

  private put(i: number) {
    this.p[i] = this.def.place(i);
    if (this.def.colors) {
      this.mesh.setColorAt(i, this.def.colors[(Math.random() * this.def.colors.length) | 0]);
      this.mesh.instanceColor!.needsUpdate = true;
    }
  }

  /** (Re)dispose tous les objets le long de la route. */
  scatter() {
    const d = this.def;
    for (let i = 0; i < d.count; i++) {
      this.z[i] = d.spacing ? (d.z0 ?? 30) - i * d.spacing : Z_MAX - ((i + Math.random()) / d.count) * this.span;
      this.put(i);
    }
  }

  /** Avance de dz ; les objets pris dans la colline d'un tunnel (entre hill1 et hill0) sont masqués. */
  update(dz: number, hill0: number, hill1: number) {
    const a = this.mesh.instanceMatrix.array;
    const hide = !this.def.inTunnel;
    for (let i = 0; i < this.z.length; i++) {
      let z = this.z[i] + dz;
      if (z > Z_MAX) {
        z -= this.span;
        if (!this.def.spacing) this.put(i);
      }
      this.z[i] = z;
      const o = i * 16;
      const p = this.p[i];
      if (hide && z < hill0 && z > hill1) {
        a[o] = a[o + 5] = a[o + 10] = 0;
        continue;
      }
      const c = Math.cos(p[5]), s = Math.sin(p[5]);
      a[o] = c * p[2]; a[o + 1] = 0; a[o + 2] = -s * p[2]; a[o + 3] = 0;
      a[o + 4] = 0; a[o + 5] = p[3]; a[o + 6] = 0; a[o + 7] = 0;
      a[o + 8] = s * p[4]; a[o + 9] = 0; a[o + 10] = c * p[4]; a[o + 11] = 0;
      a[o + 12] = p[0]; a[o + 13] = p[1]; a[o + 14] = z; a[o + 15] = 1;
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

type Scenery = {
  id: SceneryId;
  ground: THREE.Color;
  strips: Strip[];
  fixed: THREE.Group; // toile de fond et éléments propres à ce paysage
  lamps: boolean;
  train: boolean;
};

export class World {
  scene = new THREE.Scene();
  hemi = new THREE.HemisphereLight("#fff", "#444", 1);
  sunLight = new THREE.DirectionalLight("#fff", 1);
  skyMat: THREE.ShaderMaterial;
  buildingUniforms: Record<string, THREE.IUniform>;
  seaUniforms: Record<string, THREE.IUniform>;
  roadMat = lambert("#4a4258");
  groundMat = lambert("#4a3a52");
  propMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  litMat = paintMaterial({ dim: 0.6 }); // objets avec des parties lumineuses la nuit (lampadaires, fenêtres)
  poolMat = new THREE.MeshBasicMaterial({ color: "#ffcf8a", map: glowTexture(64), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  haloMat = new THREE.MeshBasicMaterial({ color: "#ffd9a0", map: glowTexture(64), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  markMat = new THREE.MeshBasicMaterial({ color: "#0c0a12", transparent: true, opacity: 0.16, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  cloudMat = new THREE.MeshBasicMaterial({ color: "#fff", vertexColors: true, fog: false, transparent: true, opacity: 0.92, depthWrite: false });
  starMat = new THREE.PointsMaterial({ color: "#fff", size: 2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false });
  rainMat = new THREE.LineBasicMaterial({ color: "#a8c4ff", transparent: true, opacity: 0, depthWrite: false });
  headBeamMat = new THREE.MeshBasicMaterial({ color: "#ffeec8", map: beamTexture(), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  trainWinMat = new THREE.MeshBasicMaterial({ color: "#ffe6b0" });
  tunnelLightMat = new THREE.MeshBasicMaterial({ color: "#ffffff" });
  fog = new THREE.Fog("#000", 40, 520);

  /** 0 dehors, 1 au cœur d'un tunnel. */
  tun = 0;
  sceneryId: SceneryId = "ville";

  private sceneries = new Map<SceneryId, Scenery>();
  private current!: Scenery;
  private common: Strip[] = [];
  private lampStrips: Strip[] = [];
  private dashGroup = new THREE.Group();
  private postGroup = new THREE.Group();
  private gantry = new THREE.Group();
  private gantryZ = -420;
  private gantryNum = 0;
  private signMat: THREE.MeshBasicMaterial;
  private signTex: THREE.Texture[] = [];
  private train = new THREE.Group();
  private trainZ = 9999;
  private trainSpeed = 30;
  private trainTimer = 25;
  private rain: THREE.LineSegments;
  private rainPos: Float32Array;
  private stars: THREE.Points;
  private fogCol = new THREE.Color();
  private tmpCol = new THREE.Color();
  private tint = new THREE.Color();
  private tunnel = new THREE.Group();
  private tunZ = 9999; // z de l'entrée du tunnel (9999 : pas de tunnel en vue)
  private tunNext = 2200; // distance à laquelle le prochain tunnel commence
  private tunSwapped = false;
  private order: SceneryId[] = ["ville", "mer", "desert", "montagne"];
  headBeam: THREE.Mesh;

  constructor() {
    const s = this.scene;
    s.fog = this.fog;
    s.add(this.hemi, this.sunLight);
    for (const l of [this.hemi, this.sunLight]) l.layers.enableAll();

    // Ciel
    this.skyMat = new THREE.ShaderMaterial({
      vertexShader: SKY_VS,
      fragmentShader: SKY_FS,
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        top: { value: new THREE.Color() },
        horizon: { value: new THREE.Color() },
        sunColor: { value: new THREE.Color() },
        sunDir: { value: new THREE.Vector3() },
        moonDir: { value: new THREE.Vector3(-0.34, 0.27, -1).normalize() },
        night: { value: 0 },
        rain: { value: 0 },
      },
    });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(1500, 24, 16), this.skyMat);
    sky.renderOrder = -10;
    sky.frustumCulled = false;
    s.add(sky);

    // Étoiles
    const sp: number[] = [];
    for (let i = 0; i < 500; i++) {
      const v = new THREE.Vector3(rand(-1, 1), rand(0.06, 1), rand(-1, 0.3)).normalize().multiplyScalar(1400);
      sp.push(v.x, v.y, v.z);
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute("position", new THREE.Float32BufferAttribute(sp, 3));
    this.stars = new THREE.Points(sg, this.starMat);
    this.stars.renderOrder = -9;
    s.add(this.stars);

    // Nuages : des amas de galettes, plus clairs en haut qu'en bas
    s.add(this.buildClouds());

    // Sol
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(6000, 3200), this.groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, -0.06, -1300);
    s.add(ground);

    // Chaussée (bande fixe : elle est uniforme, inutile de la faire défiler)
    const road = new THREE.Mesh(new THREE.PlaneGeometry(BARRIER_X * 2 + 0.4, FAR + 60), this.roadMat);
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0, -(FAR - 60) / 2);
    s.add(road);
    const lineMat = new THREE.MeshBasicMaterial({ color: "#ece6d6", polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    for (const x of [-ROAD_HALF - 0.15, ROAD_HALF + 0.15]) {
      const l = new THREE.Mesh(new THREE.PlaneGeometry(0.18, FAR + 60), lineMat);
      l.rotation.x = -Math.PI / 2;
      l.position.set(x, 0.012, -(FAR - 60) / 2);
      s.add(l);
    }
    // Tirets entre les voies : motif périodique de 12 m, on décale le groupe modulo 12.
    const dummy = new THREE.Object3D();
    const dashGeo = new THREE.PlaneGeometry(0.16, 3.2);
    dashGeo.rotateX(-Math.PI / 2);
    const nD = Math.ceil((FAR + 60) / 12);
    const dashes = new THREE.InstancedMesh(dashGeo, lineMat, nD * 3);
    let k = 0;
    for (const x of [-LANE_W, 0, LANE_W])
      for (let i = 0; i < nD; i++) {
        dummy.position.set(x, 0.014, 40 - i * 12);
        dummy.updateMatrix();
        dashes.setMatrixAt(k++, dummy.matrix);
      }
    dashes.frustumCulled = false;
    this.dashGroup.add(dashes);
    s.add(this.dashGroup);

    // Glissières en béton des deux côtés, avec des joints sombres tous les 6 m (la sensation de vitesse au bord)
    const concrete = lambert("#b9b2b8");
    const barL = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.9, FAR + 60), concrete);
    barL.position.set(-BARRIER_X, 0.45, -(FAR - 60) / 2);
    const barR = barL.clone();
    barR.position.x = BARRIER_X;
    s.add(barL, barR);
    const nP = Math.ceil((FAR + 60) / 6);
    const postMat = lambert("#7d7480");
    const posts = new THREE.InstancedMesh(unitBox(), postMat, nP * 2);
    k = 0;
    for (let i = 0; i < nP; i++)
      for (const x of [-BARRIER_X, BARRIER_X]) {
        dummy.position.set(x, 0, 40 - i * 6);
        dummy.scale.set(0.64, 0.92, 0.12);
        dummy.updateMatrix();
        posts.setMatrixAt(k++, dummy.matrix);
      }
    posts.frustumCulled = false;
    this.postGroup.add(posts);
    s.add(this.postGroup);

    // Raccords et rustines sur la chaussée : ils défilent et donnent le rythme
    const marks = new Strip({ geo: flatQuad(), count: 34, inTunnel: true, place: (i) => (i < 12 ? [0, 0.006, 16.6, 1, 0.22, 0] : [rand(-6.5, 6.5), 0.006, rand(1.2, 2.6), 1, rand(4, 14), 0]) }, this.markMat);
    this.common.push(marks);
    s.add(marks.mesh);

    // Lampadaires (tous les 48 m, à gauche) : mât, flaque de lumière, halo
    const lampDefs: [THREE.BufferGeometry, THREE.Material, Placement][] = [
      [lampGeo(), this.litMat, [-BARRIER_X, 0, 1, 1, 1, 0]],
      [flatQuad(), this.poolMat, [-BARRIER_X + 4.6, 0.02, 12, 1, 15, 0]],
      [new THREE.PlaneGeometry(1, 1), this.haloMat, [-BARRIER_X + 4.3, 9.25, 4.2, 4.2, 1, 0]],
    ];
    for (const [geo, mat, p] of lampDefs) {
      const st = new Strip({ geo, count: Math.ceil(SPAN / 48), spacing: 48, z0: 30, place: () => p }, mat);
      this.lampStrips.push(st);
      s.add(st.mesh);
    }

    // Portique avec panneaux
    const gMat = lambert("#6d6775");
    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.4, 7.2, 0.4), gMat);
    legL.position.set(-BARRIER_X - 0.3, 3.6, 0);
    const legR = legL.clone();
    legR.position.x = BARRIER_X + 0.3;
    const beam = new THREE.Mesh(new THREE.BoxGeometry(BARRIER_X * 2 + 1, 0.5, 0.5), gMat);
    beam.position.set(0, 6.9, 0);
    for (const n of [3, 7, 12, 18, 24]) this.signTex.push(signTexture(`SORTIE ${n}`, "↗  800 m"));
    this.signMat = new THREE.MeshBasicMaterial({ map: this.signTex[0] });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 2.0), this.signMat);
    sign.position.set(LANES[3] - 0.4, 5.9, 0.3);
    const sign2 = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 1.7), new THREE.MeshBasicMaterial({ map: signTexture("CENTRE ↑", "") }));
    sign2.position.set(LANES[1], 5.95, 0.3);
    this.gantry.add(legL, legR, beam, sign, sign2);
    s.add(this.gantry);

    // Les quatre paysages
    this.buildingUniforms = {
      sunColor: { value: new THREE.Color() },
      sunDir: { value: new THREE.Vector3() },
      hemiSky: { value: new THREE.Color() },
      hemiGround: { value: new THREE.Color() },
      hemiInt: { value: 1 },
      sunInt: { value: 1 },
      fogColor: { value: new THREE.Color() },
      fogNear: { value: 40 },
      fogFar: { value: 520 },
      night: { value: 0 },
    };
    this.seaUniforms = {
      deep: { value: new THREE.Color("#1d6d94") },
      skyCol: { value: new THREE.Color() },
      tint: { value: new THREE.Color() },
      sunColor: { value: new THREE.Color() },
      sunVis: { value: 1 },
      time: { value: 0 },
      scroll: { value: 0 },
      fogColor: this.buildingUniforms.fogColor,
      fogNear: this.buildingUniforms.fogNear,
      fogFar: this.buildingUniforms.fogFar,
    };
    this.buildCity();
    this.buildSea();
    this.buildDesert();
    this.buildMountain();
    this.buildTunnel();

    // Phares du joueur : une nappe de lumière devant la voiture (la nuit), qui s'évase et s'estompe
    const beamGeo = new THREE.PlaneGeometry(1, 1, 6, 8);
    const bp = beamGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < bp.count; i++) {
      const u = bp.getX(i), v = bp.getY(i) + 0.5; // v : 0 au ras du capot, 1 au loin
      bp.setXYZ(i, u * (2.4 + v * 9), 0, -2.2 - v * 40);
    }
    this.headBeam = new THREE.Mesh(beamGeo, this.headBeamMat);
    this.headBeam.position.y = 0.02;
    this.headBeam.frustumCulled = false;
    s.add(this.headBeam);

    // Pluie : des traits qui tombent autour de la caméra
    const NR = 700;
    this.rainPos = new Float32Array(NR * 6);
    for (let i = 0; i < NR; i++) this.resetDrop(i, true);
    const rg = new THREE.BufferGeometry();
    rg.setAttribute("position", new THREE.BufferAttribute(this.rainPos, 3));
    this.rain = new THREE.LineSegments(rg, this.rainMat);
    this.rain.frustumCulled = false;
    s.add(this.rain);

    this.setScenery("ville");
  }

  // ---------- construction ----------

  private buildClouds() {
    const pos: number[] = [], col: number[] = [];
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3(), c = new THREE.Vector3();
    const disc = new THREE.CircleGeometry(1, 9).toNonIndexed();
    const dp = disc.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < 40; i++) {
      c.set(rand(-1000, 1000), rand(130, 430), -rand(900, 1300));
      const w = rand(50, 130), h = rand(11, 24);
      const yaw = Math.atan2(-c.x, -c.z);
      const blobs = 2 + ((Math.random() * 3) | 0);
      for (let b = 0; b < blobs; b++) {
        const ox = (b - (blobs - 1) / 2) * w * 0.55 + rand(-8, 8), oy = rand(-h * 0.25, h * 0.35);
        sc.set(w * rand(0.45, 0.8), h * rand(0.7, 1.15), 1);
        e.set(0, yaw, 0);
        q.setFromEuler(e);
        v.set(c.x + Math.cos(yaw) * ox, c.y + oy, c.z - Math.sin(yaw) * ox + b * 0.5);
        m.compose(v, q, sc);
        for (let k = 0; k < dp.count; k++) {
          const ly = dp.getY(k);
          v.set(dp.getX(k), ly, 0).applyMatrix4(m);
          pos.push(v.x, v.y, v.z);
          const shade = 0.8 + 0.2 * Math.max(-1, Math.min(1, ly * 1.4));
          col.push(shade, shade, shade);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    const mesh = new THREE.Mesh(g, this.cloudMat);
    mesh.renderOrder = -8;
    mesh.frustumCulled = false;
    return mesh;
  }

  private addScenery(id: SceneryId, ground: string, lamps: boolean, train: boolean) {
    const sc: Scenery = { id, ground: new THREE.Color(ground), strips: [], fixed: new THREE.Group(), lamps, train };
    this.sceneries.set(id, sc);
    this.scene.add(sc.fixed);
    return sc;
  }

  private strip(sc: Scenery, def: StripDef, mat: THREE.Material = this.propMat) {
    const st = new Strip(def, mat);
    sc.strips.push(st);
    this.scene.add(st.mesh);
    return st;
  }

  /** Ville : immeubles aux fenêtres allumées, mur antibruit, voie ferrée et son train, tour à antenne. */
  private buildCity() {
    const sc = this.addScenery("ville", "#6a7a58", true, true);
    const mkBMat = (fogMul: number) =>
      new THREE.ShaderMaterial({ vertexShader: BUILD_VS, fragmentShader: BUILD_FS, uniforms: { ...this.buildingUniforms, fogMul: { value: fogMul } } });
    const tints = ["#8a7f9c", "#6f6a8a", "#a3929a", "#5f6f86", "#9a8a7a", "#7c8aa0", "#b0a4b8", "#585070"].map((c) => new THREE.Color(c));
    const near = mkBMat(1);
    for (const side of [-1, 1])
      this.strip(sc, {
        geo: unitBox(), count: 70, colors: tints,
        place: () => {
          const x = side * rand(side > 0 ? 36 : 42, 170); // à gauche il y a la voie ferrée
          const far = Math.abs(x) > 80;
          return [x, 0, rand(10, 26), far ? rand(25, 90) : rand(8, 32), rand(12, 28), 0];
        },
      }, near);
    // Ligne d'horizon : grande ville au bout de l'autoroute
    const dummy = new THREE.Object3D();
    const sky2 = new THREE.InstancedMesh(unitBox(), mkBMat(2.6), 90);
    for (let i = 0; i < 90; i++) {
      const x = rand(-520, 520);
      dummy.position.set(x, 0, -rand(820, 1080));
      dummy.scale.set(rand(18, 46), Math.abs(x) < 220 ? rand(50, 210) : rand(30, 110), rand(18, 40));
      dummy.updateMatrix();
      sky2.setMatrixAt(i, dummy.matrix);
      sky2.setColorAt(i, tints[(Math.random() * tints.length) | 0]);
    }
    sky2.frustumCulled = false;
    // Une tour à antenne, pour la silhouette
    const tower = new THREE.Group();
    const tMat = lambert("#6a6080");
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(3, 6, 260, 6), tMat);
    shaft.position.y = 130;
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(14, 10, 16, 8), tMat);
    pod.position.y = 215;
    const needle = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 1.6, 90, 4), tMat);
    needle.position.y = 300;
    const blink = new THREE.Mesh(new THREE.SphereGeometry(2.5, 6, 4), new THREE.MeshBasicMaterial({ color: "#ff4a4a", fog: false }));
    blink.position.y = 346;
    tower.add(shaft, pod, needle, blink);
    tower.position.set(150, 0, -980);
    // Mur antibruit turquoise à droite, avec ses joints
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 2.4, FAR + 60), lambert("#3f8f8a"));
    wall.position.set(BARRIER_X + 0.9, 1.2, -(FAR - 60) / 2);
    const wallCap = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.25, FAR + 60), lambert("#2f6e6c"));
    wallCap.position.set(BARRIER_X + 0.9, 2.45, -(FAR - 60) / 2);
    const nP = Math.ceil((FAR + 60) / 6);
    const wposts = new THREE.InstancedMesh(unitBox(), lambert("#2f6e6c"), nP);
    for (let i = 0; i < nP; i++) {
      dummy.position.set(BARRIER_X + 0.9, 0, 40 - i * 6);
      dummy.scale.set(0.44, 2.42, 0.12);
      dummy.updateMatrix();
      wposts.setMatrixAt(i, dummy.matrix);
    }
    wposts.frustumCulled = false;
    this.postGroup.add(wposts);
    wposts.userData.scenery = "ville";
    // Voie ferrée et train, à gauche
    const rail = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.3, FAR + 60), lambert("#5a5060"));
    rail.position.set(-17, 0.15, -(FAR - 60) / 2);
    const body = lambert("#e8e6ee");
    const stripe = lambert("#c23a4a");
    for (let i = 0; i < 6; i++) {
      const car = new THREE.Group();
      const b1 = new THREE.Mesh(new THREE.BoxGeometry(3, 3.4, 22), body);
      b1.position.y = 2.2;
      const st = new THREE.Mesh(new THREE.BoxGeometry(3.04, 0.35, 22), stripe);
      st.position.y = 1.3;
      const win = new THREE.Mesh(new THREE.BoxGeometry(3.06, 0.8, 20), this.trainWinMat);
      win.position.y = 2.8;
      car.add(b1, st, win);
      if (i === 0) {
        const nose = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 1.7, 5, 4, 1), body);
        nose.rotation.x = -Math.PI / 2;
        nose.rotation.y = Math.PI / 4;
        nose.scale.set(1, 1, 0.85);
        nose.position.set(0, 2.1, -13.4);
        car.add(nose);
      }
      car.position.z = i * 22.6;
      this.train.add(car);
    }
    this.train.position.set(-17, 0, 9999);
    sc.fixed.add(sky2, tower, wall, wallCap, rail, this.train);
  }

  /** Bord de mer : la mer à gauche, palmiers, maisons blanches, hôtels, voiliers, un phare sur sa pointe. */
  private buildSea() {
    const sc = this.addScenery("mer", "#d9c08a", true, false);
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(3400, 2600), new THREE.ShaderMaterial({ vertexShader: SEA_VS, fragmentShader: SEA_FS, uniforms: this.seaUniforms }));
    sea.rotation.x = -Math.PI / 2;
    sea.position.set(-(30 + 1700), -0.03, -1180);
    sea.frustumCulled = false;
    this.strip(sc, { geo: palmGeo(), count: 46, place: (i) => { const s = rand(0.85, 1.35); return [i % 3 === 0 ? -rand(12, 27) : rand(12, 60), 0, s, s, s, rand(0, 6.28)]; } });
    this.strip(sc, { geo: houseGeo(), count: 22, place: () => { const s = rand(0.9, 1.3); return [rand(24, 120), 0, s, s, s, Math.random() < 0.5 ? 0 : Math.PI / 2]; } }, this.litMat);
    this.strip(sc, { geo: hotelGeo(), count: 9, place: () => [rand(90, 240), 0, rand(0.9, 1.5), rand(0.6, 1.4), rand(0.9, 1.5), 0] });
    this.strip(sc, { geo: boatGeo(), count: 12, place: () => { const s = rand(1.2, 2.4); return [-rand(60, 420), -0.1, s, s, s, rand(-0.6, 0.6)]; } });
    this.strip(sc, { geo: hillGeo("#c9b27c", "#9fb37a"), count: 14, place: () => [rand(140, 420), -1, rand(40, 90), rand(8, 26), rand(40, 90), rand(0, 6.28)] });
    // Au loin : une pointe rocheuse avec son phare, et des îles
    const g = new Geo();
    g.rings([{ r: 150, y: -2, color: "#8a8272" }, { r: 95, y: 26, color: "#7f9a6a" }, { r: 60, y: 34, color: "#7f9a6a" }], 8, -520, -960, 0.2, 2);
    g.rings([{ r: 6, y: 34, color: "#f2ecdf" }, { r: 5, y: 50, color: "#d4483a" }, { r: 4.2, y: 62, color: "#f2ecdf" }, { r: 3.6, y: 76, color: "#2a2a33" }, { r: 4.4, y: 80, color: "#d4483a" }, { r: 0.3, y: 86, color: "#d4483a" }], 8, -520, -960);
    g.rings([{ r: 190, y: -2, color: "#7d8a84" }, { r: 90, y: 30, color: "#8aa07c" }], 7, -980, -1050, 0.25, 4);
    g.rings([{ r: 120, y: -2, color: "#7d8a84" }, { r: 50, y: 18, color: "#8aa07c" }], 6, -260, -1090, 0.25, 6);
    g.rings([{ r: 260, y: -2, color: "#b9a67a" }, { r: 150, y: 46, color: "#9fb37a" }, { r: 60, y: 60, color: "#9fb37a" }], 8, 560, -1000, 0.2, 7);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(3, 6, 4), new THREE.MeshBasicMaterial({ color: "#fff3c8", fog: false }));
    lamp.position.set(-520, 78, -960);
    sc.fixed.add(sea, new THREE.Mesh(g.build(), this.propMat), lamp);
  }

  /** Désert : cactus, rochers, poteaux télégraphiques, et de grandes mesas rouges à l'horizon. */
  private buildDesert() {
    const sc = this.addScenery("desert", "#c9955f", false, false);
    this.strip(sc, { geo: cactusGeo(), count: 60, place: (i) => { const s = rand(0.7, 1.5); return [(i % 2 ? 1 : -1) * rand(13, 110), 0, s, s, s, rand(0, 6.28)]; } });
    this.strip(sc, { geo: rockGeo("#b8825a"), count: 50, place: (i) => { const s = rand(0.6, 3.2); return [(i % 2 ? 1 : -1) * rand(12, 150), 0, s * rand(0.8, 1.6), s, s * rand(0.8, 1.6), rand(0, 6.28)]; } });
    this.strip(sc, { geo: mesaGeo(), count: 10, place: (i) => { const s = rand(30, 70); return [(i % 2 ? 1 : -1) * rand(150, 420), -1, s, rand(18, 44), s, rand(0, 6.28)]; } });
    this.strip(sc, { geo: poleGeo(), count: Math.ceil(SPAN / 40), spacing: 40, z0: 20, place: () => [BARRIER_X + 4.5, 0, 1, 1, 1, 0] });
    const g = new Geo();
    for (let i = 0; i < 16; i++) {
      const x = (i % 2 ? 1 : -1) * rand(110, 950), z = -rand(780, 1150), r = rand(60, 170), h = rand(60, 170);
      g.rings([{ r: r * 1.3, y: -2, color: "#8f4d36" }, { r: r, y: h * 0.35, color: "#a85a3a" }, { r: r * 0.92, y: h * 0.75, color: "#c06c44" }, { r: r * 0.86, y: h, color: "#cf7e52" }], 9, x, z, 0.16, i + 2);
    }
    sc.fixed.add(new THREE.Mesh(g.build(), this.propMat));
  }

  /** Montagne : sapins, chalets, rochers, et des sommets enneigés tout autour. */
  private buildMountain() {
    const sc = this.addScenery("montagne", "#6d8560", false, false);
    for (const snow of [false, true])
      this.strip(sc, { geo: pineGeo(snow), count: snow ? 60 : 110, place: (i) => { const s = rand(0.8, 1.9); return [(i % 2 ? 1 : -1) * rand(12, 130), 0, s, s * rand(0.9, 1.25), s, rand(0, 6.28)]; } });
    this.strip(sc, { geo: rockGeo("#8a8a92"), count: 36, place: (i) => { const s = rand(0.8, 4.5); return [(i % 2 ? 1 : -1) * rand(12, 120), 0, s * rand(0.8, 1.5), s, s * rand(0.8, 1.5), rand(0, 6.28)]; } });
    this.strip(sc, { geo: chaletGeo(), count: 10, place: (i) => { const s = rand(0.9, 1.3); return [(i % 2 ? 1 : -1) * rand(22, 90), 0, s, s, s, Math.random() < 0.5 ? 0 : Math.PI / 2]; } }, this.litMat);
    this.strip(sc, { geo: hillGeo("#58704f", "#6d8560"), count: 16, place: (i) => [(i % 2 ? 1 : -1) * rand(150, 420), -1, rand(60, 130), rand(30, 80), rand(60, 130), rand(0, 6.28)] });
    const g = mountainGeo();
    const peaks = new THREE.InstancedMesh(g, this.propMat, 22);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 22; i++) {
      const x = (i % 2 ? 1 : -1) * rand(i < 6 ? 90 : 200, 1100);
      const r = rand(180, 420);
      dummy.position.set(x, -4, -rand(800, 1200));
      dummy.scale.set(r, rand(180, 430), r);
      dummy.rotation.y = rand(0, 6.28);
      dummy.updateMatrix();
      peaks.setMatrixAt(i, dummy.matrix);
    }
    peaks.frustumCulled = false;
    sc.fixed.add(peaks);
  }

  /** Le tunnel : une colline percée, des parois à panneaux, des rampes de néons au plafond. */
  private buildTunnel() {
    const g = new Geo();
    const L = TUN_L, W = TUN_W, H = TUN_H, HW = 460, HW2 = 330, F = 11, HT = 56, S = 120;
    const wall = "#a9a398", slope = "#6f7a5c", slope2 = "#647052", top = "#5c6850", frame = "#d2cdc2";
    for (const end of [0, 1]) {
      // mur de soutènement (côté entrée puis côté sortie), avec son ouverture
      const z = end ? -L : 0;
      const q = (a: V3, b: V3, c: V3, d: V3, color: string) => (end ? g.quad(a, d, c, b, color) : g.quad(a, b, c, d, color));
      q([-HW, -1, z], [-W, -1, z], [-W, F, z], [-HW, F, z], wall);
      q([W, -1, z], [HW, -1, z], [HW, F, z], [W, F, z], wall);
      q([-W, H, z], [W, H, z], [W, F, z], [-W, F, z], wall);
      // la pente de la colline, en trois pans pour accrocher la lumière différemment
      const zs = end ? -L + S : -S;
      const xs = [-HW, -HW * 0.3, HW * 0.36, HW], xt = [-HW2, -HW2 * 0.3, HW2 * 0.36, HW2];
      for (let i = 0; i < 3; i++) q([xs[i], F, z], [xs[i + 1], F, z], [xt[i + 1], HT + (i === 1 ? 8 : 0), zs], [xt[i], HT + (i === 0 ? 5 : i === 2 ? -6 : 8), zs], i === 1 ? slope : slope2);
      // encadrement en béton
      const zf = end ? z - 0.5 : z + 0.5;
      for (const s of [-1, 1]) g.box(1.3, H + 1.5, 1.2, s * (W + 0.65), (H + 1.5) / 2, zf, frame);
      g.box(2 * W + 2.6, 1.5, 1.2, 0, H + 0.75, zf, frame);
      g.box(2 * W + 2.6, 0.3, 1.3, 0, H + 1.65, zf, "#e8823a");
    }
    // dessus et flancs de la colline
    g.quad([-HW2, HT + 6, -S], [HW2, HT + 6, -S], [HW2, HT + 6, -L + S], [-HW2, HT + 6, -L + S], top);
    for (const s of [-1, 1]) {
      const a: V3 = [s * HW, -1, 0], b: V3 = [s * HW, F, 0], c: V3 = [s * HW2, HT, -S], d: V3 = [s * HW2, HT, -L + S], e: V3 = [s * HW, F, -L], f: V3 = [s * HW, -1, -L];
      for (const [p, q2, r] of [[a, b, c], [a, c, d], [a, d, e], [a, e, f]] as [V3, V3, V3][]) s > 0 ? g.tri(p, r, q2, slope2) : g.tri(p, q2, r, slope2);
    }
    // des bosses sur la crête, pour une silhouette de colline et pas de mur
    for (let i = 0; i < 16; i++) {
      const x = -HW2 * 0.95 + (i % 8) * ((HW2 * 1.9) / 7) + rand(-20, 20);
      const z = i < 8 ? -S - rand(0, 40) : -L + S + rand(0, 40);
      const r = rand(45, 85), h = rand(14, 40);
      g.rings([{ r, y: HT - 12, color: i % 2 ? slope : slope2 }, { r: r * 0.55, y: HT + h * 0.7, color: top }, { r: r * 0.08, y: HT + h, color: top }], 7, x, z, 0.2, i + 3, false);
    }
    // intérieur : parois en panneaux de 8 m (deux teintes qui alternent), bandeau orange, plafond sombre
    for (let i = 0, z0 = 1; z0 > -L - 1; i++, z0 -= 8) {
      const z1 = Math.max(-L - 1, z0 - 8);
      const bands: [number, number, string][] = [[0, 1.1, "#4d4954"], [1.1, 1.4, "#e8823a"], [1.4, 3.8, i % 2 ? "#d3ccbe" : "#b9b2a4"], [3.8, H, i % 2 ? "#8a847a" : "#7b756c"]];
      for (const [y0, y1, color] of bands) {
        g.quad([-W, y0, z0], [-W, y0, z1], [-W, y1, z1], [-W, y1, z0], color);
        g.quad([W, y0, z1], [W, y0, z0], [W, y1, z0], [W, y1, z1], color);
      }
      g.quad([-W, H, z0], [-W, H, z1], [W, H, z1], [W, H, z0], i % 2 ? "#8f8a96" : "#7c7884");
      // une poutre en travers tous les 16 m : elle donne la vitesse et le relief du plafond
      if (i % 2 === 0 && z0 < 0) g.box(2 * W, 0.34, 0.5, 0, H - 0.17, z0, "#6f6a76");
    }
    this.tunnel.add(new THREE.Mesh(g.build(), this.propMat));
    // néons du plafond, veilleuses le long des parois, flaques de lumière sur la chaussée
    const n = Math.floor(L / TUN_LIGHT), nG = Math.floor(L / 24);
    const lights = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), this.tunnelLightMat, n * 2 + nG * 2);
    const pools = new THREE.InstancedMesh(flatQuad(), new THREE.MeshBasicMaterial({ color: "#ffcf8a", map: glowTexture(64), transparent: true, opacity: 0.2, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), n);
    const dummy = new THREE.Object3D();
    const warm = new THREE.Color("#ffe0a8"), cool = new THREE.Color("#bfe8ff");
    let k = 0;
    for (let i = 0; i < n; i++) {
      const z = -6 - i * TUN_LIGHT;
      for (const s of [-1, 1]) {
        dummy.position.set(s * 3.6, H - 0.08, z);
        dummy.scale.set(0.5, 0.12, 3.4);
        dummy.updateMatrix();
        lights.setColorAt(k, warm);
        lights.setMatrixAt(k++, dummy.matrix);
      }
      dummy.position.set(0, 0.03, z);
      dummy.scale.set(15, 1, 10);
      dummy.updateMatrix();
      pools.setMatrixAt(i, dummy.matrix);
    }
    for (let i = 0; i < nG; i++)
      for (const s of [-1, 1]) {
        dummy.position.set(s * (W - 0.06), 1.9, -12 - i * 24);
        dummy.scale.set(0.1, 0.22, 0.7);
        dummy.updateMatrix();
        lights.setColorAt(k, cool);
        lights.setMatrixAt(k++, dummy.matrix);
      }
    this.tunnel.add(lights, pools);
    this.tunnel.visible = false;
    this.tunnel.traverse((o) => (o.frustumCulled = false));
    this.scene.add(this.tunnel);
  }

  // ---------- paysages ----------

  /** Change de paysage (au départ, ou au milieu d'un tunnel). */
  setScenery(id: SceneryId) {
    this.sceneryId = id;
    this.current = this.sceneries.get(id)!;
    for (const sc of this.sceneries.values()) {
      const on = sc === this.current;
      sc.fixed.visible = on;
      for (const st of sc.strips) {
        st.mesh.visible = on;
        if (on) st.scatter();
      }
    }
    for (const c of this.postGroup.children) if (c.userData.scenery) c.visible = c.userData.scenery === id;
    for (const st of this.lampStrips) st.mesh.visible = this.current.lamps;
    this.trainZ = 9999;
    this.trainTimer = rand(8, 25);
  }

  /** Nouvelle partie : on repart du paysage choisi, premier tunnel dans un peu plus de deux kilomètres. */
  reset(start: SceneryId) {
    this.tunZ = 9999;
    this.tunnel.visible = false;
    this.tunNext = 2200;
    this.tun = 0;
    this.setScenery(start);
  }

  /** Pour les essais : fait arriver le prochain tunnel dans `metres`. */
  tunnelIn(dist: number, metres: number) {
    if (this.tunZ > 9000) this.tunNext = dist + metres;
  }

  private resetDrop(i: number, any: boolean) {
    const x = rand(-22, 22), z = rand(-70, 6), y = any ? rand(0, 16) : rand(12, 18);
    this.rainPos.set([x, y, z, x - 0.05, y + 0.9, z - 0.25], i * 6);
  }

  /** Lumière qui passe au-dessus de nous (0..1) : lampadaires dehors, néons dans le tunnel. Éclaire l'habitacle. */
  lampPulse(playerX: number) {
    if (this.tun > 0.5) {
      const ph = (((this.tunZ - 4) % TUN_LIGHT) + TUN_LIGHT) % TUN_LIGHT;
      return 0.62 + 0.3 * Math.cos((ph / TUN_LIGHT) * Math.PI * 2); // variation douce : pas d'effet stroboscope
    }
    if (!this.current.lamps) return 0;
    let best = 99;
    for (const z of this.lampStrips[0].z) if (Math.abs(z + 2) < best) best = Math.abs(z + 2);
    const dx = (playerX + BARRIER_X - 4.3) / 7;
    return Math.exp(-(best * best) / 60) / (1 + dx * dx);
  }

  /** dz = distance parcourue par le joueur pendant la frame. */
  update(dt: number, dz: number, dist: number, playerX: number, env: Env, playerSpeed: number, tunnels = true) {
    // Tunnel : il arrive de l'horizon, on y entre, on change de paysage au milieu, il repart derrière nous
    if (this.tunZ > 9000) {
      if (tunnels && dist > this.tunNext - (FAR + 150)) {
        this.tunZ = -(FAR + 150);
        this.tunSwapped = false;
        this.tunnel.visible = true;
      }
    } else {
      this.tunZ += dz;
      if (!this.tunSwapped && this.tunZ > 70) {
        this.tunSwapped = true;
        this.setScenery(this.order[(this.order.indexOf(this.sceneryId) + 1) % this.order.length]);
      }
      if (this.tunZ - TUN_L > 640) {
        this.tunZ = 9999;
        this.tunnel.visible = false;
        this.tunNext = dist + rand(2600, 3300);
      }
    }
    const tz = this.tunZ;
    this.tunnel.position.z = tz;
    const inside = tz < 9000 ? Math.max(0, Math.min(1, (tz + 4) / 26)) * Math.max(0, Math.min(1, (TUN_L - tz) / 110)) : 0;
    this.tun = inside;
    const hill0 = tz < 9000 ? tz + 14 : -1e9, hill1 = tz < 9000 ? tz - TUN_L - 14 : -1e9;
    const rain = env.rain * (1 - inside);

    // Couleurs
    const u = this.skyMat.uniforms;
    u.top.value.copy(env.top);
    u.horizon.value.copy(env.horizon);
    u.sunColor.value.copy(env.sun);
    u.sunDir.value.copy(env.sunDir);
    u.night.value = env.night;
    u.rain.value = env.rain;
    const fogCol = this.fogCol.copy(env.fog).lerp(this.tmpCol.set("#6a6a7a").multiplyScalar(0.5 + 0.5 * (1 - env.night)), env.rain * 0.4);
    fogCol.lerp(this.tmpCol.set("#17120e"), inside);
    this.fog.color.copy(fogCol);
    this.fog.near = 30 - env.rain * 15;
    this.fog.far = 560 - env.night * 80 - env.rain * 200 * (1 - inside);
    this.hemi.color.copy(env.hemiSky).lerp(this.tmpCol.set("#ffb878"), inside);
    this.hemi.groundColor.copy(env.hemiGround).lerp(this.tmpCol.set("#3a2c24"), inside);
    this.hemi.intensity = env.hemiInt * (1 - env.rain * 0.25) * (1 - inside) + 1.05 * inside;
    this.sunLight.color.copy(env.sun);
    this.sunLight.intensity = env.sunInt * Math.max(0, Math.min(1, env.sunElev * 6 + 0.6)) * (1 - env.rain * 0.6) * (1 - inside);
    this.sunLight.position.copy(env.sunDir).multiplyScalar(100);
    const bu = this.buildingUniforms;
    bu.sunColor.value.copy(env.sun);
    bu.sunDir.value.copy(env.sunDir);
    bu.hemiSky.value.copy(env.hemiSky);
    bu.hemiGround.value.copy(env.hemiGround);
    bu.hemiInt.value = env.hemiInt * (1 - env.rain * 0.25);
    bu.sunInt.value = env.sunInt * Math.max(0, Math.min(1, env.sunElev * 6 + 0.6)) * (1 - env.rain * 0.6);
    bu.fogColor.value.copy(fogCol);
    bu.fogNear.value = this.fog.near;
    bu.fogFar.value = this.fog.far;
    bu.night.value = env.night;
    // teinte de l'heure : le sol de chaque paysage a sa couleur de plein jour, qu'on fait virer comme le ciel
    const t = this.tint.copy(env.ground);
    t.r /= DAY_GROUND.r; t.g /= DAY_GROUND.g; t.b /= DAY_GROUND.b;
    this.groundMat.color.copy(this.current.ground).multiply(t);
    this.roadMat.color.copy(env.road).multiplyScalar(1 - rain * 0.3).lerp(this.tmpCol.set("#57525c"), inside);
    const su = this.seaUniforms;
    su.skyCol.value.copy(env.horizon).lerp(env.top, 0.35);
    su.tint.value.copy(t);
    su.sunColor.value.copy(env.sun);
    su.sunVis.value = Math.max(0, Math.min(1, env.sunElev * 6 + 0.5)) * (1 - env.rain * 0.7);
    su.time.value = env.time;
    su.scroll.value = dist;
    this.cloudMat.color.copy(env.cloud).lerp(this.tmpCol.set("#888"), env.rain * 0.5);
    this.starMat.opacity = Math.max(0, env.night - 0.4) * 1.6 * (1 - env.rain);
    const lit = Math.max(env.night, inside * 0.9);
    this.litMat.glowUniform.value = 0.3 + lit * 1.5;
    this.poolMat.opacity = env.night * 0.13;
    this.haloMat.opacity = env.night * 0.55 + env.rain * 0.12;
    this.headBeamMat.opacity = lit * 0.2;
    this.trainWinMat.color.setRGB(0.55, 0.55, 0.6).lerp(this.tmpCol.setRGB(1.2, 1.0, 0.7), env.night);
    this.headBeam.position.x = playerX;

    // Défilement périodique
    this.dashGroup.position.z = dist % 12;
    this.postGroup.position.z = dist % 6;
    for (const st of this.common) st.update(dz, hill0, hill1);
    if (this.current.lamps) for (const st of this.lampStrips) st.update(dz, hill0, hill1);
    for (const st of this.current.strips) st.update(dz, hill0, hill1);

    // Portique
    this.gantryZ += dz;
    if (this.gantryZ > 40) {
      this.gantryZ = -rand(560, 700);
      this.gantryNum = (this.gantryNum + 1) % this.signTex.length;
      this.signMat.map = this.signTex[this.gantryNum];
    }
    this.gantry.position.z = this.gantryZ;
    this.gantry.visible = !(this.gantryZ < hill0 + 30 && this.gantryZ > hill1 - 30);

    // Train : de temps en temps, roule un peu moins vite que nous (en ville seulement)
    if (this.current.train) {
      if (this.trainZ > 200) {
        this.trainTimer -= dt;
        if (this.trainTimer <= 0 && tz > 9000) {
          this.trainTimer = rand(40, 75);
          this.trainSpeed = playerSpeed * rand(0.55, 0.75);
          this.trainZ = -FAR * 0.55;
        }
      } else {
        this.trainZ += dz - this.trainSpeed * dt;
      }
      this.train.position.z = this.trainZ;
      this.train.visible = this.trainZ < 200;
    }

    // Pluie
    this.rainMat.opacity = rain * 0.55;
    this.rain.visible = rain > 0.01;
    if (this.rain.visible) {
      const p = this.rainPos;
      const fall = 26 * dt;
      for (let i = 0; i < p.length / 6; i++) {
        const o = i * 6;
        p[o + 1] -= fall; p[o + 4] -= fall;
        p[o + 2] += dz; p[o + 5] += dz;
        if (p[o + 1] < 0 || p[o + 2] > 8) this.resetDrop(i, false);
      }
      this.rain.position.x = playerX;
      (this.rain.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }
  }
}
