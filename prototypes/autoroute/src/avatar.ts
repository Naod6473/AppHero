// Le pilote, vu dans le rétroviseur : un petit bonhomme low-poly, un par voiture.
// Sans caméra il vit sa vie : il penche la tête dans les virages, cligne des yeux, sursaute quand ça frôle,
// jette un œil au rétro. Avec la caméra, il imite le joueur (voir selfie.ts).
// Il est dessiné à part, dans sa propre petite texture au fond transparent, puis posé devant la vue arrière.
import * as THREE from "three";
import { Geo, type V3 } from "./lowpoly";
import type { CarSpec, DriverStyle } from "./cars";
import { POSE_KEYS, neutralPose, type FacePose } from "./facepose";

export type Reaction = "near" | "close" | "hair" | "lost" | "crash" | "start";

/** Le miroir du rétroviseur central : largeur et hauteur en mètres (la texture du pilote a les mêmes proportions). */
export const MIRROR_W = 0.32;
export const MIRROR_H = 0.118;
const ASPECT = MIRROR_W / MIRROR_H;
const VIEW_H = 0.256; // hauteur vue au niveau du pilote : la tête remplit presque le rétro
const CAM_D = 0.72;
const SIDE = 0.265; // où se tient le pilote dans la largeur (0 : au centre, 0.5 : au bord)
const CAM_X = -SIDE * VIEW_H * ASPECT;
/** Lacet de la tête quand le pilote regarde droit dans le rétro. */
const GLANCE = Math.atan(CAM_X / CAM_D);

// Le crâne : une boule à facettes, un peu ovale
const HR = 0.1;
const HS: V3 = [0.96, 1.06, 0.94];
const surfZ = (x: number, y: number) => HR * HS[2] * Math.sqrt(Math.max(0, 1 - (x / (HR * HS[0])) ** 2 - (y / (HR * HS[1])) ** 2));
const EYE_X = 0.039, EYE_Y = -0.004, EYE_RY = 0.4;
const EYE_Z = surfZ(EYE_X, EYE_Y) + 0.003;
const BROW_Y = 0.037;
const MOUTH_Y = -0.057;
const NECK: V3 = [0, -0.095, -0.01];
const MOUTH_N = 9;

const mix = (a: string, b: string, t: number) => "#" + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString();
const _m = new THREE.Matrix4(), _e = new THREE.Euler(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(1, 1, 1), _p = new THREE.Vector3();
const _col = new THREE.Color();

/** Pose une géométrie plate (qui regarde +z) sur la tête. */
function placed<T extends THREE.BufferGeometry>(geo: T, x: number, y: number, z: number, ry = 0, rx = 0) {
  _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, 0, "YXZ")), _s);
  geo.applyMatrix4(_m);
  return geo;
}

/** Morceau de boule à facettes : on ne garde que les triangles dont le centre passe le test. */
function shell(g: Geo, r: number, s: V3, o: V3, color: string, detail: number, keep?: (x: number, y: number, z: number) => boolean, tint?: (x: number, y: number, z: number) => string | null) {
  const ico = new THREE.IcosahedronGeometry(r, detail);
  const p = ico.attributes.position;
  const v = (i: number): V3 => [p.getX(i) * s[0] + o[0], p.getY(i) * s[1] + o[1], p.getZ(i) * s[2] + o[2]];
  for (let i = 0; i < p.count; i += 3) {
    const a = v(i), b = v(i + 1), c = v(i + 2);
    const cx = (a[0] + b[0] + c[0]) / 3, cy = (a[1] + b[1] + c[1]) / 3, cz = (a[2] + b[2] + c[2]) / 3;
    if (keep && !keep(cx, cy, cz)) continue;
    g.tri(a, b, c, tint?.(cx, cy, cz) ?? color);
  }
  ico.dispose();
}

/** La tête, sans ce qui bouge (pupilles, paupières, sourcils, bouche). */
function headGeo(d: DriverStyle) {
  const g = new Geo();
  const skin2 = mix(d.skin, "#5a2a20", 0.2), blush = mix(d.skin, "#ff5a5a", 0.4), hat2 = mix(d.hatColor, "#101018", 0.25);
  shell(g, HR, HS, [0, 0, 0], d.skin, 2);
  if (d.hat !== "casque") for (const s of [-1, 1]) g.box(0.022, 0.046, 0.03, s * 0.096, -0.008, -0.006, skin2);
  g.box(0.018, 0.02, 0.022, 0, -0.026, surfZ(0, -0.026) + 0.002, skin2);
  for (const s of [-1, 1]) {
    g.add(placed(new THREE.CircleGeometry(1, 12).scale(0.0235, 0.0275, 1), s * EYE_X, EYE_Y, EYE_Z, s * EYE_RY), "#fffaf0");
    g.add(placed(new THREE.CircleGeometry(0.014, 8), s * 0.064, -0.04, surfZ(0.064, -0.04) + 0.003, s * 0.78, 0.2), blush);
  }
  const nape = () => shell(g, HR + 0.005, HS, [0, 0, -0.002], d.hair, 2, (x, y, z) => z < -0.012 && y > -0.05 && y < 0.07);
  if (d.hat === "bandeau") {
    // cheveux en bataille et bandeau éponge
    shell(g, HR + 0.008, HS, [0, 0.004, -0.004], d.hair, 1, (x, y, z) => y > 0.072 || (z < 0.02 && y > -0.05));
    g.box(0.05, 0.03, 0.045, -0.032, 0.1, 0.045, d.hair);
    g.box(0.055, 0.034, 0.045, 0.028, 0.103, 0.04, d.hair);
    g.box(0.04, 0.03, 0.05, 0, 0.112, 0, d.hair);
    const band = new THREE.CylinderGeometry(0.089, 0.094, 0.027, 12, 1, true);
    band.scale(0.97, 1, 0.95);
    band.translate(0, 0.066, -0.003);
    g.add(band, d.hatColor);
  } else if (d.hat === "bonnet") {
    nape();
    shell(g, HR + 0.009, HS, [0, 0.004, -0.002], d.hatColor, 2, (x, y) => y > 0.058);
    const brim = new THREE.CylinderGeometry(0.086, 0.091, 0.03, 12, 1, true);
    brim.scale(0.98, 1, 0.96);
    brim.translate(0, 0.064, -0.002);
    g.add(brim, hat2);
    shell(g, 0.027, [1, 1, 1], [0, 0.128, -0.006], d.accent, 1);
  } else if (d.hat === "casquette") {
    nape();
    shell(g, HR + 0.008, HS, [0, 0.004, -0.002], d.hatColor, 2, (x, y) => y > 0.058);
    g.box(0.094, 0.048, 0.02, 0, 0.088, 0.064, d.accent);
    g.box(0.15, 0.011, 0.085, 0, 0.06, 0.118, hat2);
  } else {
    // casque ouvert : tout sauf la fenêtre du visage
    shell(
      g, HR + 0.021, [0.97, 1.03, 0.97], [0, 0.006, -0.004], d.hatColor, 2,
      (x, y, z) => !(z > 0.04 && Math.abs(x) < 0.083 && y > -0.09 && y < 0.064),
      (x, y) => (Math.abs(x) < 0.024 && y > 0.05 ? d.accent : null), // bande de couleur sur le dessus
    );
    g.box(0.15, 0.012, 0.045, 0, 0.07, 0.104, "#2b2b35"); // petite visière
  }
  return g.build();
}

/** Le buste, le cou, la ceinture et le siège. */
function bodyGeo(d: DriverStyle, seat: string) {
  const g = new Geo();
  const neck = new THREE.CylinderGeometry(0.036, 0.04, 0.08, 8);
  neck.translate(0, -0.135, -0.008);
  g.add(neck, mix(d.skin, "#5a2a20", 0.12));
  g.hull([-0.15, 0.15, -0.09, 0.07, -0.42], [-0.125, 0.125, -0.075, 0.055, -0.168], d.top);
  g.hull([-0.125, 0.125, -0.07, 0.05, -0.168], [-0.05, 0.05, -0.05, 0.034, -0.138], d.top);
  const collar = new THREE.CylinderGeometry(0.046, 0.05, 0.018, 8);
  collar.translate(0, -0.15, -0.008);
  g.add(collar, d.hat === "casque" ? d.accent : mix(d.top, "#101018", 0.25));
  // ceinture, de l'épaule gauche du pilote à sa hanche droite
  g.quad2([0.07, -0.166, 0.058], [-0.15, -0.42, 0.074], [-0.1, -0.42, 0.074], [0.122, -0.166, 0.058], "#1d1b24");
  // siège et appuie-tête
  g.box(0.19, 0.15, 0.05, 0, 0.02, -0.165, seat);
  for (const s of [-1, 1]) g.box(0.014, 0.08, 0.014, s * 0.05, -0.08, -0.165, "#8a8894");
  g.hull([-0.2, 0.2, -0.21, -0.12, -0.44], [-0.165, 0.165, -0.2, -0.125, -0.105], seat);
  return g.build();
}

export class Avatar {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera((2 * Math.atan(VIEW_H / 2 / CAM_D) * 180) / Math.PI, ASPECT, 0.1, 3);
  readonly rt = new THREE.WebGLRenderTarget(512, Math.round(512 / ASPECT), { samples: 4, type: THREE.UnsignedByteType, colorSpace: THREE.SRGBColorSpace });
  /** Le pilote imite le joueur (caméra) au lieu de jouer tout seul. */
  tracked = false;

  private mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  private flat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  private hemi = new THREE.HemisphereLight(0xffffff, 0x6a5a4a, 1);
  private key = new THREE.DirectionalLight(0xffffff, 1);
  private glow = new THREE.DirectionalLight("#ffb070", 0);
  private body = new THREE.Group();
  private neck = new THREE.Group();
  private skull = new THREE.Group();
  private owned: THREE.Object3D[] = []; // tout ce qui dépend de la voiture choisie
  private pupils: THREE.Mesh[] = [];
  private lids: THREE.Mesh[] = [];
  private brows: THREE.Mesh[] = [];
  private mouth: THREE.Mesh;
  private mouthPos: THREE.BufferAttribute;
  private cur = neutralPose();
  private target = neutralPose();
  private t = Math.random() * 10;
  private blink = 0; // > 0 : clignement en cours (de 1 à 0)
  private nextBlink = 2;
  private nextGlance = 5;
  private nextGaze = 1;
  private gazeX = 0;
  private gazeY = 0;
  private re = { surprise: 0, joy: 0, burst: 0, sad: 0, crash: 0, glance: 0 };
  private frame = 0;

  constructor() {
    this.camera.position.set(CAM_X, 0.002, CAM_D);
    this.key.position.set(-0.5, 0.55, 1);
    this.glow.position.set(0.1, -0.8, 0.9);
    this.scene.add(this.hemi, this.key, this.glow, this.body);
    this.neck.position.set(...NECK);
    this.neck.rotation.order = "YXZ";
    this.skull.position.set(-NECK[0], -NECK[1], -NECK[2]);
    this.neck.add(this.skull);
    this.body.add(this.neck);

    // bouche : un ruban dont on déplace les sommets (intérieur sombre + dents)
    const n = (MOUTH_N - 1) * 6 * 2;
    const geo = new THREE.BufferGeometry();
    this.mouthPos = new THREE.BufferAttribute(new Float32Array(n * 3), 3);
    this.mouthPos.setUsage(THREE.DynamicDrawUsage);
    const colors = new Float32Array(n * 3);
    const dark = new THREE.Color("#4a1820"), white = new THREE.Color("#fff6ea");
    for (let i = 0; i < n; i++) (i < n / 2 ? dark : white).toArray(colors, i * 3);
    geo.setAttribute("position", this.mouthPos);
    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    this.mouth = new THREE.Mesh(geo, this.flat);
    this.mouth.position.set(0, MOUTH_Y, surfZ(0, MOUTH_Y) + 0.004);
    this.mouth.rotation.x = 0.28;
    this.mouth.frustumCulled = false;
    this.skull.add(this.mouth);
    this.drawMouth(0, 0.15, 0);
  }

  /** Habille le pilote de la voiture choisie. */
  setCar(spec: CarSpec) {
    const d = spec.driver;
    for (const o of this.owned) {
      o.removeFromParent();
      (o as THREE.Mesh).geometry?.dispose();
    }
    this.owned.length = 0;
    this.pupils.length = this.lids.length = this.brows.length = 0;
    const add = (parent: THREE.Object3D, geo: THREE.BufferGeometry) => {
      const m = new THREE.Mesh(geo, this.mat);
      parent.add(m);
      this.owned.push(m);
      return m;
    };
    add(this.body, bodyGeo(d, mix(spec.dash, "#101018", 0.15)));
    add(this.skull, headGeo(d));
    const lidColor = mix(d.skin, "#5a2a20", 0.14), browColor = mix(d.hair, "#101018", 0.3);
    for (const s of [1, -1]) {
      // s = 1 : l'œil gauche du pilote (à droite dans l'image)
      const eye = new THREE.Group();
      eye.position.set(s * EYE_X, EYE_Y, EYE_Z);
      eye.rotation.y = s * EYE_RY;
      this.skull.add(eye);
      const pg = new Geo();
      pg.add(placed(new THREE.CircleGeometry(0.0125, 10), 0, 0, 0.001), "#241c2a");
      pg.add(placed(new THREE.CircleGeometry(0.0042, 6), 0.0045, 0.005, 0.0016), "#ffffff");
      this.pupils.push(add(eye, pg.build()));
      const lg = new Geo();
      lg.add(placed(new THREE.PlaneGeometry(0.056, 0.058), 0, -0.029, 0.0024), lidColor);
      const lid = add(eye, lg.build());
      lid.position.y = 0.0295;
      this.lids.push(lid);
      const bg = new THREE.Group();
      bg.position.set(s * 0.04, BROW_Y, surfZ(0.04, BROW_Y) + 0.004);
      bg.rotation.y = s * EYE_RY;
      this.skull.add(bg);
      const brow = add(bg, new Geo().box(0.044, 0.011, 0.006, 0, 0, 0, browColor).build());
      this.brows.push(brow);
      this.owned.push(eye, bg);
    }
  }

  /** Le pilote réagit à ce qui se passe sur la route (quand il joue tout seul). */
  react(kind: Reaction) {
    const r = this.re;
    if (kind === "near") r.surprise = Math.max(r.surprise, 0.4);
    else if (kind === "close") r.surprise = Math.max(r.surprise, 0.75);
    else if (kind === "hair") {
      r.surprise = 1;
      r.burst = 1;
      r.glance = 1.5;
    } else if (kind === "lost") r.sad = 1;
    else if (kind === "crash") r.crash = 1;
    else {
      r.crash = r.sad = r.surprise = 0;
      r.burst = 0.7;
      r.glance = 1.3;
    }
  }

  /** Lumière reçue par le pilote : celle du dehors, plus la lueur du tableau de bord la nuit. */
  light(hemi: THREE.HemisphereLight, sun: THREE.DirectionalLight, night: number, cabin: number) {
    this.hemi.color.copy(hemi.color);
    this.hemi.groundColor.copy(hemi.groundColor);
    this.hemi.intensity = hemi.intensity * 0.85;
    this.key.color.copy(sun.color);
    this.key.intensity = 0.3 + sun.intensity * 0.55;
    this.glow.intensity = night * (0.5 + cabin * 1.1);
  }

  update(dt: number, g: { steer: number; speed: number; shake: number; mult: number; alive: boolean }, face: FacePose | null) {
    this.t += dt;
    const t = this.t, r = this.re, P = this.target;
    r.surprise = Math.max(0, r.surprise - dt * 2);
    r.sad = Math.max(0, r.sad - dt * 1.1);
    r.burst = Math.max(0, r.burst - dt * 0.8);
    r.glance = Math.max(0, r.glance - dt);
    const joy = g.alive ? Math.max(Math.min(1, Math.max(0, (g.mult - 3) / 6)), r.burst) : 0;
    r.joy += (joy - r.joy) * Math.min(1, dt * 5);
    this.tracked = !!face;
    if (face) {
      Object.assign(P, face);
      P.yaw += GLANCE; // face à sa caméra, le joueur regarde droit dans le rétro
      P.roll -= g.steer * 0.05;
    } else {
      // clignements, coups d'œil au rétro, regard qui se promène
      this.nextBlink -= dt;
      if (this.nextBlink <= 0) {
        this.blink = 1;
        this.nextBlink = Math.random() < 0.18 ? 0.3 : 2.2 + Math.random() * 3.2;
      }
      this.blink = Math.max(0, this.blink - dt * 7);
      this.nextGlance -= dt;
      if (this.nextGlance <= 0) {
        r.glance = Math.max(r.glance, 0.9 + Math.random() * 0.6);
        this.nextGlance = 6 + Math.random() * 9;
      }
      this.nextGaze -= dt;
      if (this.nextGaze <= 0) {
        this.gazeX = (Math.random() - 0.5) * 0.9;
        this.gazeY = (Math.random() - 0.5) * 0.4;
        this.nextGaze = 0.8 + Math.random() * 2.2;
      }
      let look = Math.min(1, r.glance * 3.5);
      look = look * look * (3 - 2 * look);
      const dizzy = r.crash * Math.sin(t * 3.1);
      P.yaw = GLANCE * look + g.steer * 0.2 * (1 - look) + Math.sin(t * 0.63) * 0.035;
      P.pitch = Math.sin(t * 0.81 + 1) * 0.025 + r.crash * 0.3 - r.surprise * 0.09;
      P.roll = -g.steer * 0.17 + Math.sin(t * 0.47 + 2) * 0.02 + dizzy * 0.12;
      P.x = -g.steer * 0.3;
      P.y = 0;
      const shut = Math.max(Math.sin(Math.min(1, this.blink) * Math.PI), r.crash, r.joy > 0.9 ? 0.35 : 0);
      P.blinkL = P.blinkR = shut;
      P.browL = P.browR = r.surprise * 0.95 + r.joy * 0.25 - r.sad * 0.85 - r.crash * 0.7;
      P.jaw = Math.max(r.surprise * 0.8, r.crash * 0.65, (r.joy - 0.7) * 1.6);
      P.smile = 0.15 + r.joy * 0.85 - r.sad * 0.8 - r.crash * 0.7 - r.surprise * 0.3;
      P.pucker = Math.max(0, (r.surprise - 0.55) * 2);
      P.lookX = (1 - look) * (g.steer * 0.5 + this.gazeX);
      P.lookY = (1 - look) * this.gazeY;
    }
    // on suit la pose en douceur (les paupières plus vite que le reste)
    const c = this.cur;
    const k = 1 - Math.exp(-dt * (face ? 20 : 13)), kb = 1 - Math.exp(-dt * 34);
    for (const key of POSE_KEYS) c[key] += (P[key] - c[key]) * (key === "blinkL" || key === "blinkR" ? kb : k);

    const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
    const bob = (Math.sin(t * 23) + Math.sin(t * 31.7)) * (0.0006 + g.speed * 0.0012) + g.shake * Math.sin(t * 47) * 0.012;
    this.neck.rotation.set(clamp(c.pitch, -0.6, 0.6), clamp(c.yaw, -0.85, 0.85), clamp(c.roll, -0.6, 0.6));
    this.neck.position.set(NECK[0] + clamp(c.x, -1, 1) * 0.03, NECK[1] + clamp(c.y, -1, 1) * 0.014 + bob, NECK[2]);
    this.body.rotation.z = -g.steer * 0.045;
    this.body.position.y = bob * 0.6;
    const blinks = [c.blinkL, c.blinkR], browsV = [c.browL, c.browR];
    for (let i = 0; i < 2; i++) {
      const s = i === 0 ? 1 : -1;
      this.pupils[i].position.set(clamp(c.lookX, -1, 1) * 0.008, clamp(c.lookY, -1, 1) * 0.007, 0);
      this.lids[i].scale.y = 0.05 + clamp(blinks[i], 0, 1) * 0.95;
      const b = clamp(browsV[i], -1, 1);
      this.brows[i].position.y = b * 0.012;
      this.brows[i].rotation.z = s * -b * (b < 0 ? 0.5 : 0.16);
    }
    this.drawMouth(clamp(c.jaw, 0, 1), clamp(c.smile, -1, 1), clamp(c.pucker, 0, 1));
  }

  private drawMouth(open: number, smile: number, pucker: number) {
    const a = this.mouthPos.array as Float32Array;
    const N = MOUTH_N, half = (N - 1) * 18;
    const w = 0.031 * (1 + 0.3 * Math.max(0, smile)) * (1 - 0.5 * pucker);
    const th = 0.0031 + 0.0012 * pucker;
    const up = 0.004 * open + 0.008 * pucker * open;
    const down = 0.036 * open * (1 - 0.3 * Math.max(0, smile)) + 0.006 * pucker;
    const curve = 0.017 * smile;
    const teeth = Math.max(0, Math.min(1, (open - 0.22) * 4)) * (1 - pucker);
    const xs: number[] = [], top: number[] = [], bot: number[] = [];
    for (let i = 0; i < N; i++) {
      const u = (i / (N - 1)) * 2 - 1, e = 1 - u * u;
      const mid = curve * (u * u - 0.35);
      xs.push(u * w);
      top.push(mid + th * (0.35 + 0.65 * e) + up * e);
      bot.push(mid - th * (0.35 + 0.65 * e) - down * e);
    }
    let o = 0;
    const quad = (x0: number, x1: number, t0: number, t1: number, b0: number, b1: number, z: number) => {
      a[o++] = x0; a[o++] = t0; a[o++] = z; a[o++] = x0; a[o++] = b0; a[o++] = z; a[o++] = x1; a[o++] = b1; a[o++] = z;
      a[o++] = x0; a[o++] = t0; a[o++] = z; a[o++] = x1; a[o++] = b1; a[o++] = z; a[o++] = x1; a[o++] = t1; a[o++] = z;
    };
    for (let i = 0; i < N - 1; i++) quad(xs[i], xs[i + 1], top[i], top[i + 1], bot[i], bot[i + 1], 0);
    for (let i = 0; i < N - 1; i++) {
      // les dents : une bande blanche sous la lèvre du haut, seulement au milieu de la bouche
      const k0 = Math.abs((i / (N - 1)) * 2 - 1) < 0.8 ? teeth : 0, k1 = Math.abs(((i + 1) / (N - 1)) * 2 - 1) < 0.8 ? teeth : 0;
      const h0 = Math.min(0.009, (top[i] - bot[i]) * 0.42) * k0, h1 = Math.min(0.009, (top[i + 1] - bot[i + 1]) * 0.42) * k1;
      quad(xs[i], xs[i + 1], top[i] - 0.0008 * k0, top[i + 1] - 0.0008 * k1, top[i] - 0.0008 * k0 - h0, top[i + 1] - 0.0008 * k1 - h1, 0.0006);
    }
    if (o !== half * 2) throw new Error("bouche");
    this.mouthPos.needsUpdate = true;
  }

  /** Dessine le pilote dans sa texture (une image sur deux suffit). */
  render(renderer: THREE.WebGLRenderer, force = false) {
    if (!force && this.frame++ % 2) return;
    const prev = renderer.getRenderTarget();
    renderer.getClearColor(_col);
    const alpha = renderer.getClearAlpha();
    renderer.setRenderTarget(this.rt);
    renderer.setClearColor(0x000000, 0);
    renderer.render(this.scene, this.camera);
    renderer.setClearColor(_col, alpha);
    renderer.setRenderTarget(prev);
  }

  /** Copie la texture du pilote dans un petit canevas de la page (aperçu de l'écran titre), retournée comme dans un miroir. */
  preview(renderer: THREE.WebGLRenderer, canvas: HTMLCanvasElement) {
    const w = this.rt.width, h = this.rt.height;
    if (!this.pixels) this.pixels = new Uint8Array(w * h * 4);
    renderer.readRenderTargetPixels(this.rt, 0, 0, w, h, this.pixels);
    const cw = w >> 1, ch = h >> 1;
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }
    const ctx = canvas.getContext("2d")!;
    const img = ctx.createImageData(cw, ch);
    const src = this.pixels, dst = img.data;
    for (let y = 0; y < ch; y++)
      for (let x = 0; x < cw; x++) {
        const si = ((h - 1 - y * 2) * w + (w - 1 - x * 2)) * 4, di = (y * cw + x) * 4;
        const al = src[si + 3];
        if (al === 0) continue;
        const k = 255 / al; // la texture est prémultipliée
        dst[di] = src[si] * k;
        dst[di + 1] = src[si + 1] * k;
        dst[di + 2] = src[si + 2] * k;
        dst[di + 3] = al;
      }
    ctx.putImageData(img, 0, 0);
  }
  private pixels: Uint8Array | null = null;
}
