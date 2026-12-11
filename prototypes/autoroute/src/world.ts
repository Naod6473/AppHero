// Le décor : ciel, autoroute infinie, glissières, lampadaires, portiques, ville, train, pluie.
// Le joueur reste à z = 0 : c'est le monde qui défile vers +z (pas de souci de précision sur les longues parties).
import * as THREE from "three";
import { Env } from "./env";
import { glowTexture } from "./lowpoly";

export const LANE_W = 3.6;
export const LANES = [-1.5, -0.5, 0.5, 1.5].map((k) => k * LANE_W);
export const ROAD_HALF = 2 * LANE_W; // 7.2 : bord des voies
export const BARRIER_X = 8.6;
export const FAR = 900;

export const LAYER_COCKPIT = 1;
export const LAYER_EXTERIOR = 2;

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
uniform vec3 top; uniform vec3 horizon; uniform vec3 sunColor; uniform vec3 sunDir; uniform float night; uniform float rain;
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
  vSeed = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 78.233))) * 43758.5453);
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
    float win = step(0.22, f.x) * step(f.x, 0.78) * step(0.28, f.y) * step(f.y, 0.78) * step(3.0, uv.y);
    float on = step(hash(floor(cell) + vSeed * 91.0), 0.42 + vSeed * 0.25);
    vec3 dayWin = vTint * 0.55 + vec3(0.05, 0.08, 0.14);
    vec3 nightWin = mix(vec3(1.0, 0.82, 0.5), vec3(0.85, 0.9, 1.0), step(0.7, hash(floor(cell) * 1.7 + vSeed)));
    col = mix(col, dayWin, win * (1.0 - night) * 0.8);
    col = mix(col, nightWin * 1.25, win * on * night);
  }
  float fogF = smoothstep(fogNear * fogMul, fogFar * fogMul, vDepth);
  col = mix(col, fogColor, fogF);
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

/** Écrit une matrice « échelle + translation » directement dans le tableau d'un InstancedMesh. */
function setST(a: ArrayLike<number> & { [i: number]: number }, o: number, sx: number, sy: number, sz: number, x: number, y: number, z: number) {
  a[o] = sx; a[o + 1] = 0; a[o + 2] = 0; a[o + 3] = 0;
  a[o + 4] = 0; a[o + 5] = sy; a[o + 6] = 0; a[o + 7] = 0;
  a[o + 8] = 0; a[o + 9] = 0; a[o + 10] = sz; a[o + 11] = 0;
  a[o + 12] = x; a[o + 13] = y; a[o + 14] = z; a[o + 15] = 1;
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
function signTexture(num: number) {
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
  x.font = "bold 64px system-ui, sans-serif";
  x.textAlign = "center";
  x.fillText(`SORTIE ${num}`, 256, 92);
  x.font = "bold 46px system-ui, sans-serif";
  x.fillText("↗  800 m", 256, 156);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export class World {
  scene = new THREE.Scene();
  hemi = new THREE.HemisphereLight("#fff", "#444", 1);
  sunLight = new THREE.DirectionalLight("#fff", 1);
  skyMat: THREE.ShaderMaterial;
  buildingUniforms: Record<string, THREE.IUniform>;
  roadMat = lambert("#4a4258");
  groundMat = lambert("#4a3a52");
  lampHeadMat = new THREE.MeshBasicMaterial({ color: "#ffe2a8" });
  poolMat = new THREE.MeshBasicMaterial({ color: "#ffcf8a", map: glowTexture(64), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  cloudMat = new THREE.MeshBasicMaterial({ color: "#fff", fog: false, transparent: true, opacity: 0.9, depthWrite: false });
  starMat = new THREE.PointsMaterial({ color: "#fff", size: 2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false });
  rainMat = new THREE.LineBasicMaterial({ color: "#a8c4ff", transparent: true, opacity: 0, depthWrite: false });
  headBeamMat = new THREE.MeshBasicMaterial({ color: "#ffeec8", map: beamTexture(), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  trainWinMat = new THREE.MeshBasicMaterial({ color: "#ffe6b0" });
  fog = new THREE.Fog("#000", 40, 520);

  private dashGroup = new THREE.Group();
  private postGroup = new THREE.Group();
  private lamps: { poles: THREE.InstancedMesh; arms: THREE.InstancedMesh; heads: THREE.InstancedMesh; pools: THREE.InstancedMesh; z: number[] };
  private gantry = new THREE.Group();
  private gantryZ = -420;
  private gantryNum = 0;
  private signMat: THREE.MeshBasicMaterial;
  private buildings: { mesh: THREE.InstancedMesh; z: number[]; x: number[]; s: THREE.Vector3[]; side: number }[] = [];
  private train = new THREE.Group();
  private trainZ = 9999;
  private trainSpeed = 30;
  private trainTimer = 25;
  private rain: THREE.LineSegments;
  private rainPos: Float32Array;
  private stars: THREE.Points;
  private dummy = new THREE.Object3D();
  private fogCol = new THREE.Color();
  private tmpCol = new THREE.Color();
  private signTex: THREE.Texture[] = [];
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

    // Nuages : des galettes plates au loin
    const cloudGeo = new THREE.CircleGeometry(1, 9);
    const clouds = new THREE.InstancedMesh(cloudGeo, this.cloudMat, 46);
    for (let i = 0; i < 46; i++) {
      const cx = rand(-900, 900), cy = rand(140, 420), cz = -rand(900, 1300);
      this.dummy.position.set(cx, cy, cz);
      this.dummy.scale.set(rand(40, 140), rand(10, 26), 1);
      this.dummy.rotation.set(0, 0, 0);
      this.dummy.lookAt(0, cy * 0.6, 0);
      this.dummy.updateMatrix();
      clouds.setMatrixAt(i, this.dummy.matrix);
    }
    clouds.renderOrder = -8;
    s.add(clouds);

    // Sol
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(4000, 3000), this.groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, -0.06, -1200);
    s.add(ground);

    // Chaussée (bande fixe : elle est uniforme, inutile de la faire défiler)
    const road = new THREE.Mesh(new THREE.PlaneGeometry(BARRIER_X * 2 + 0.4, FAR + 60), this.roadMat);
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0, -(FAR - 60) / 2);
    s.add(road);
    const lineMat = new THREE.MeshBasicMaterial({ color: "#ece6d6" });
    for (const x of [-ROAD_HALF - 0.15, ROAD_HALF + 0.15]) {
      const l = new THREE.Mesh(new THREE.PlaneGeometry(0.18, FAR + 60), lineMat);
      l.rotation.x = -Math.PI / 2;
      l.position.set(x, 0.012, -(FAR - 60) / 2);
      s.add(l);
    }
    // Tirets entre les voies : motif périodique de 12 m, on décale le groupe modulo 12.
    const dashGeo = new THREE.PlaneGeometry(0.16, 3.2);
    dashGeo.rotateX(-Math.PI / 2);
    const nD = Math.ceil((FAR + 60) / 12);
    const dashes = new THREE.InstancedMesh(dashGeo, lineMat, nD * 3);
    let k = 0;
    for (const x of [-LANE_W, 0, LANE_W])
      for (let i = 0; i < nD; i++) {
        this.dummy.position.set(x, 0.014, 40 - i * 12);
        this.dummy.rotation.set(0, 0, 0);
        this.dummy.scale.set(1, 1, 1);
        this.dummy.updateMatrix();
        dashes.setMatrixAt(k++, this.dummy.matrix);
      }
    this.dashGroup.add(dashes);
    s.add(this.dashGroup);

    // Glissières en béton à gauche, mur antibruit turquoise à droite
    const concrete = lambert("#b9b2b8");
    const barL = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.9, FAR + 60), concrete);
    barL.position.set(-BARRIER_X, 0.45, -(FAR - 60) / 2);
    const barR = barL.clone();
    barR.position.x = BARRIER_X;
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 2.4, FAR + 60), lambert("#3f8f8a"));
    wall.position.set(BARRIER_X + 0.9, 1.2, -(FAR - 60) / 2);
    const wallCap = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.25, FAR + 60), lambert("#2f6e6c"));
    wallCap.position.set(BARRIER_X + 0.9, 2.45, -(FAR - 60) / 2);
    s.add(barL, barR, wall, wallCap);
    // Joints sombres tous les 6 m : c'est eux qui donnent la sensation de vitesse au bord
    const postGeo = unitBox();
    const nP = Math.ceil((FAR + 60) / 6);
    const posts = new THREE.InstancedMesh(postGeo, lambert("#7d7480"), nP * 3);
    k = 0;
    for (let i = 0; i < nP; i++) {
      const z = 40 - i * 6;
      for (const [x, h, w] of [[-BARRIER_X, 0.92, 0.64], [BARRIER_X, 0.92, 0.64], [BARRIER_X + 0.9, 2.42, 0.44]]) {
        this.dummy.position.set(x, 0, z);
        this.dummy.scale.set(w, h, 0.12);
        this.dummy.updateMatrix();
        posts.setMatrixAt(k++, this.dummy.matrix);
      }
    }
    this.postGroup.add(posts);
    s.add(this.postGroup);

    // Lampadaires sur la glissière de gauche, tous les 48 m
    const NL = Math.ceil(FAR / 48);
    const lp = {
      poles: new THREE.InstancedMesh(unitBox(), lambert("#5d5866"), NL),
      arms: new THREE.InstancedMesh(unitBox(), lambert("#5d5866"), NL),
      heads: new THREE.InstancedMesh(new THREE.BoxGeometry(1.1, 0.16, 0.45), this.lampHeadMat, NL),
      pools: new THREE.InstancedMesh(new THREE.CircleGeometry(1, 14).rotateX(-Math.PI / 2), this.poolMat, NL),
      z: [] as number[],
    };
    for (let i = 0; i < NL; i++) lp.z.push(30 - i * 48);
    s.add(lp.poles, lp.arms, lp.heads, lp.pools);
    this.lamps = lp;

    // Portique avec panneau
    const gMat = lambert("#6d6775");
    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.4, 7.2, 0.4), gMat);
    legL.position.set(-BARRIER_X - 0.3, 3.6, 0);
    const legR = legL.clone();
    legR.position.x = BARRIER_X + 0.3;
    const beam = new THREE.Mesh(new THREE.BoxGeometry(BARRIER_X * 2 + 1, 0.5, 0.5), gMat);
    beam.position.set(0, 6.9, 0);
    for (const n of [3, 7, 12, 18, 24]) this.signTex.push(signTexture(n));
    this.signMat = new THREE.MeshBasicMaterial({ map: this.signTex[0] });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 2.0), this.signMat);
    sign.position.set(LANES[3] - 0.4, 5.9, 0.3);
    const sign2 = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 1.7), new THREE.MeshBasicMaterial({ map: (() => {
      const c = document.createElement("canvas");
      c.width = 512; c.height = 192;
      const x = c.getContext("2d")!;
      x.fillStyle = "#1f6f4a"; x.fillRect(0, 0, 512, 192);
      x.strokeStyle = "#f4f1e6"; x.lineWidth = 8; x.strokeRect(10, 10, 492, 172);
      x.fillStyle = "#f4f1e6"; x.font = "bold 70px system-ui, sans-serif"; x.textAlign = "center";
      x.fillText("CENTRE ↑", 256, 120);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
    })() }));
    sign2.position.set(LANES[1], 5.95, 0.3);
    this.gantry.add(legL, legR, beam, sign, sign2);
    s.add(this.gantry);

    // Immeubles : deux bandes qui défilent, plus une ligne d'horizon fixe au loin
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
    const mkBMat = (fogMul: number) =>
      new THREE.ShaderMaterial({ vertexShader: BUILD_VS, fragmentShader: BUILD_FS, uniforms: { ...this.buildingUniforms, fogMul: { value: fogMul } } });
    const near = mkBMat(1);
    const tints = ["#8a7f9c", "#6f6a8a", "#a3929a", "#5f6f86", "#9a8a7a", "#7c8aa0", "#b0a4b8", "#585070"].map((c) => new THREE.Color(c));
    for (const side of [-1, 1]) {
      const n = 70;
      const mesh = new THREE.InstancedMesh(unitBox(), near, n);
      const b = { mesh, z: [] as number[], x: [] as number[], s: [] as THREE.Vector3[], side };
      for (let i = 0; i < n; i++) {
        b.z.push(40 - (i / n) * (FAR + 60) + rand(-6, 6));
        b.x.push(0);
        b.s.push(new THREE.Vector3());
        this.respawnBuilding(b, i);
        mesh.setColorAt(i, tints[(Math.random() * tints.length) | 0]);
      }
      mesh.frustumCulled = false;
      this.buildings.push(b);
      s.add(mesh);
    }
    // Ligne d'horizon : grande ville au bout de l'autoroute
    const far = mkBMat(2.6);
    const NS = 90;
    const sky2 = new THREE.InstancedMesh(unitBox(), far, NS);
    for (let i = 0; i < NS; i++) {
      const x = rand(-520, 520);
      const tall = Math.abs(x) < 220 ? rand(50, 210) : rand(30, 110);
      this.dummy.position.set(x, 0, -rand(820, 1080));
      this.dummy.scale.set(rand(18, 46), tall, rand(18, 40));
      this.dummy.rotation.set(0, 0, 0);
      this.dummy.updateMatrix();
      sky2.setMatrixAt(i, this.dummy.matrix);
      sky2.setColorAt(i, tints[(Math.random() * tints.length) | 0]);
    }
    s.add(sky2);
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
    s.add(tower);

    // Train sur la voie ferrée, à gauche
    const rail = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.3, FAR + 60), lambert("#5a5060"));
    rail.position.set(-17, 0.15, -(FAR - 60) / 2);
    s.add(rail);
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
    s.add(this.train);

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
  }

  private resetDrop(i: number, any: boolean) {
    const x = rand(-22, 22), z = rand(-70, 6), y = any ? rand(0, 16) : rand(12, 18);
    const p = this.rainPos;
    p.set([x, y, z, x - 0.05, y + 0.9, z - 0.25], i * 6);
  }

  private respawnBuilding(b: { mesh: THREE.InstancedMesh; z: number[]; x: number[]; s: THREE.Vector3[]; side: number }, i: number) {
    const minX = b.side > 0 ? 36 : 42; // à gauche il y a la voie ferrée
    b.x[i] = b.side * rand(minX, 170);
    const far = Math.abs(b.x[i]) > 80;
    b.s[i].set(rand(10, 26), far ? rand(25, 90) : rand(8, 32), rand(12, 28));
  }

  /** Lumière d'un lampadaire qui passe au-dessus de nous (0..1), pour éclairer l'habitacle la nuit. */
  lampPulse(playerX: number) {
    let best = 99;
    for (const z of this.lamps.z) if (Math.abs(z + 2) < best) best = Math.abs(z + 2);
    const dx = (playerX + BARRIER_X - 4.3) / 7;
    return Math.exp(-(best * best) / 60) / (1 + dx * dx);
  }

  /** dz = distance parcourue par le joueur pendant la frame. */
  update(dt: number, dz: number, dist: number, playerX: number, env: Env, playerSpeed: number) {
    // Couleurs
    const u = this.skyMat.uniforms;
    u.top.value.copy(env.top);
    u.horizon.value.copy(env.horizon);
    u.sunColor.value.copy(env.sun);
    u.sunDir.value.copy(env.sunDir);
    u.night.value = env.night;
    u.rain.value = env.rain;
    const fogCol = this.fogCol.copy(env.fog).lerp(this.tmpCol.set("#6a6a7a").multiplyScalar(0.5 + 0.5 * (1 - env.night)), env.rain * 0.4);
    this.fog.color.copy(fogCol);
    this.fog.near = 30 - env.rain * 15;
    this.fog.far = 560 - env.night * 80 - env.rain * 200;
    this.hemi.color.copy(env.hemiSky);
    this.hemi.groundColor.copy(env.hemiGround);
    this.hemi.intensity = env.hemiInt * (1 - env.rain * 0.25);
    this.sunLight.color.copy(env.sun);
    this.sunLight.intensity = env.sunInt * Math.max(0, Math.min(1, env.sunElev * 6 + 0.6)) * (1 - env.rain * 0.6);
    this.sunLight.position.copy(env.sunDir).multiplyScalar(100);
    const bu = this.buildingUniforms;
    bu.sunColor.value.copy(env.sun);
    bu.sunDir.value.copy(env.sunDir);
    bu.hemiSky.value.copy(env.hemiSky);
    bu.hemiGround.value.copy(env.hemiGround);
    bu.hemiInt.value = this.hemi.intensity;
    bu.sunInt.value = this.sunLight.intensity;
    bu.fogColor.value.copy(fogCol);
    bu.fogNear.value = this.fog.near;
    bu.fogFar.value = this.fog.far;
    bu.night.value = env.night;
    this.roadMat.color.copy(env.road).multiplyScalar(1 - env.rain * 0.3);
    this.groundMat.color.copy(env.ground);
    this.cloudMat.color.copy(env.cloud).lerp(this.tmpCol.set("#888"), env.rain * 0.5);
    this.starMat.opacity = Math.max(0, env.night - 0.4) * 1.6 * (1 - env.rain);
    this.lampHeadMat.color.setRGB(1, 0.85, 0.6).multiplyScalar(0.55 + env.night * 0.8);
    this.poolMat.opacity = env.night * 0.13;
    this.headBeamMat.opacity = env.night * 0.2;
    this.trainWinMat.color.setRGB(0.55, 0.55, 0.6).lerp(this.tmpCol.setRGB(1.2, 1.0, 0.7), env.night);
    this.headBeam.position.x = playerX;

    // Défilement périodique
    this.dashGroup.position.z = dist % 12;
    this.postGroup.position.z = dist % 6;

    // Lampadaires
    const L = this.lamps;
    const pa = L.poles.instanceMatrix.array, aa = L.arms.instanceMatrix.array, ha = L.heads.instanceMatrix.array, oa = L.pools.instanceMatrix.array;
    for (let i = 0; i < L.z.length; i++) {
      L.z[i] += dz;
      if (L.z[i] > 40) L.z[i] -= L.z.length * 48;
      const z = L.z[i], o = i * 16;
      setST(pa, o, 0.22, 8.6, 0.22, -BARRIER_X, 0.9, z);
      setST(aa, o, 4.6, 0.18, 0.18, -BARRIER_X + 2.2, 9.3, z);
      setST(ha, o, 1, 1, 1, -BARRIER_X + 4.3, 9.3, z);
      setST(oa, o, 5.5, 1, 7, -BARRIER_X + 4.6, 0.02, z);
    }
    for (const m of [L.poles, L.arms, L.heads, L.pools]) m.instanceMatrix.needsUpdate = true;

    // Portique
    this.gantryZ += dz;
    if (this.gantryZ > 40) {
      this.gantryZ = -rand(560, 700);
      this.gantryNum = (this.gantryNum + 1) % this.signTex.length;
      this.signMat.map = this.signTex[this.gantryNum];
    }
    this.gantry.position.z = this.gantryZ;

    // Immeubles
    for (const b of this.buildings) {
      const arr = b.mesh.instanceMatrix.array;
      for (let i = 0; i < b.z.length; i++) {
        b.z[i] += dz;
        if (b.z[i] > 60) {
          b.z[i] -= FAR + 60;
          this.respawnBuilding(b, i);
        }
        const sc = b.s[i];
        setST(arr, i * 16, sc.x, sc.y, sc.z, b.x[i], 0, b.z[i]);
      }
      b.mesh.instanceMatrix.needsUpdate = true;
    }

    // Train : de temps en temps, roule un peu moins vite que nous
    if (this.trainZ > 200) {
      this.trainTimer -= dt;
      if (this.trainTimer <= 0) {
        this.trainTimer = rand(40, 75);
        this.trainSpeed = playerSpeed * rand(0.55, 0.75);
        this.trainZ = -FAR * 0.55;
      }
    } else {
      this.trainZ += dz - this.trainSpeed * dt;
    }
    this.train.position.z = this.trainZ;
    this.train.visible = this.trainZ < 200;

    // Pluie
    this.rainMat.opacity = env.rain * 0.55;
    this.rain.visible = env.rain > 0.01;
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
